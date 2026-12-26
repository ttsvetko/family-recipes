import { FavoriteHeartComponent } from '../shared/recipes/favorite-heart.component';
import { StepProgress } from '../features/cooking/step-progress';
import { categoryIcons, categoryLabels } from '../domain/recipes/categories';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Ingredient, Recipe, formatQuantity, scaleAmount } from '../domain/recipes/recipe.model';
import { RecipeService } from '../data-access/recipes/recipe.service';
import { ShoppingListService } from '../features/shopping/shopping-list.service';
import { RecipePermissionsService } from '../core/auth/recipe-permissions.service';
import { AuthService } from '../core/auth/auth.service';
import { MatTabsModule } from '@angular/material/tabs';
import { RecipeCoverComponent } from '../shared/recipes/recipe-cover/recipe-cover.component';
import { FavoriteState } from '../data-access/favorites/favorite-state';

import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

@Component({
  standalone: true,
  imports: [FavoriteHeartComponent, RecipeCoverComponent, MatTabsModule, RouterLink, MatButtonModule, MatCardModule, MatCheckboxModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressBarModule],
  templateUrl: './recipe-detail.page.html',
  styleUrl: './recipe-detail.page.scss',
})
export class RecipeDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly recipes = inject(RecipeService);
  private readonly shoppingList = inject(ShoppingListService);
  readonly permissions = inject(RecipePermissionsService);
  readonly auth = inject(AuthService);
  readonly favorites = inject(FavoriteState);
  readonly recipe = signal<Recipe | null>(null);
  readonly selectedAuthor = signal('');
  readonly choosingAuthor = signal(false);
  readonly authorBusy = signal(false);
  readonly authorError = signal('');
  readonly candidates = computed(() => {
    const profiles = this.auth.profiles();
    return profiles.filter(p => p.uid !== this.recipe()?.authorUid).map(p => ({
      uid: p.uid,
      label: profiles.some(other => other.uid !== p.uid && other.name === p.name)
        ? `${p.name} (${p.email})` : p.name,
    }));
  });

  async chooseAuthor(): Promise<void> {
    if (!this.permissions.isAdmin() || this.authorBusy()) return;
    this.authorBusy.set(true);
    this.authorError.set('');
    try {
      await this.auth.refreshProfiles();
      this.selectedAuthor.set('');
      this.choosingAuthor.set(true);
    } catch {
      this.authorError.set('Списъкът с автори не се зареди. Опитайте отново.');
    } finally {
      this.authorBusy.set(false);
    }
  }

  async changeAuthor(uid: string): Promise<void> {
    const recipe = this.recipe();
    if (!recipe || !this.permissions.isAdmin() || this.authorBusy() ||
        !this.candidates().some(candidate => candidate.uid === uid)) return;
    this.authorBusy.set(true);
    this.authorError.set('');
    try {
      await this.recipes.transferAuthor(recipe.id, uid);
      this.recipe.set({ ...recipe, authorUid: uid });
      this.choosingAuthor.set(false);
    } catch {
      this.authorError.set('Авторът не беше сменен. Проверете достъпа на избрания потребител.');
    } finally {
      this.authorBusy.set(false);
    }
  }

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly servings = signal(1);
  readonly presets = [
    {factor: 0.5, label: '½×'}, {factor: 1, label: '1×'},
    {factor: 2, label: '2×'}, {factor: 3, label: '3×'},
  ];
  readonly checkedIngredients = signal(new Set<string>());
  private readonly progress = new StepProgress(this.route.snapshot.paramMap.get('id')!);
  readonly completedSteps = this.progress.completed;
  readonly copyMessage = signal('');
  readonly returnParams = this.route.snapshot.queryParams;
  readonly returnPath = this.returnParams['scope'] === 'mine' ? '/mine' : this.returnParams['scope'] === 'favorites' ? '/favorites' : '/';
  readonly categoryLabels = categoryLabels;
  readonly categoryIcons = categoryIcons;

  ngOnInit(): void {
    void this.loadRecipe();
  }

  setServings(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.validity.valid && input.valueAsNumber > 0) this.servings.set(input.valueAsNumber);
    input.value = String(this.servings());
  }

  ingredientQuantity(ingredient: Ingredient, recipe: Recipe): string {
    if (ingredient.amount === null) {
      const text = ingredient.quantityText?.trim() ?? '';
      return /^не е посочено[.!]?$/iu.test(text) ? '' : text;
    }
    const amount = ingredient.scalable
      ? scaleAmount(ingredient.amount, recipe.baseServings ?? 1, this.servings())
      : ingredient.amount;
    return formatQuantity(amount, ingredient.unit);
  }

  toggleIngredient(id: string): void {
    this.checkedIngredients.update((current) => toggleSetValue(current, id));
  }

  toggleStep(id: string): void {
    this.progress.toggle(id);
  }

  async copyIngredients(recipe: Recipe): Promise<void> {
    const lines = recipe.ingredients.map((ingredient) => `• ${this.ingredientQuantity(ingredient, recipe)} ${ingredient.name}`);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      this.copyMessage.set('Съставките са копирани.');
    } catch {
      this.copyMessage.set('Копирането не е налично в този браузър.');
    }
  }

  addSelectedIngredients(recipe: Recipe): void {
    const selected = recipe.ingredients.filter((ingredient) => this.checkedIngredients().has(ingredient.id));
    if (selected.length === 0) {
      this.copyMessage.set('Изберете поне една съставка.');
      return;
    }
    this.shoppingList.add(recipe.id, recipe.title, selected.map((ingredient) => ({
      name: ingredient.name,
      amount: this.ingredientQuantity(ingredient, recipe),
    })));
    this.copyMessage.set(this.shoppingList.warning() || 'Избраните съставки са добавени към списъка.');
  }

  private async loadRecipe(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set('Липсва идентификатор на рецептата.');
      this.loading.set(false);
      return;
    }
    try {
      const recipe = await this.recipes.getById(id);
      if (!recipe) this.error.set('Рецептата не е намерена или Firebase не е конфигуриран.');
      else {
        this.recipe.set(recipe);
        if (recipe.baseServings !== undefined) this.servings.set(recipe.baseServings);

      }
    } catch (error: unknown) {
      this.error.set(error instanceof Error ? error.message : 'Рецептата не може да се зареди.');
    } finally {
      this.loading.set(false);
    }
  }


}

function toggleSetValue(current: Set<string>, value: string): Set<string> {
  const next = new Set(current);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}
