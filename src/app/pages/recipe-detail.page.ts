import { categoryIcons, categoryLabels } from '../domain/recipes/categories';
import { Component, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Ingredient, Recipe, formatQuantity, scaleAmount } from '../domain/recipes/recipe.model';
import { RecipeService } from '../data-access/recipes/recipe.service';
import { ShoppingListService } from '../features/shopping/shopping-list.service';
import { AuthService } from '../core/auth/auth.service';
import { MatTabsModule } from '@angular/material/tabs';
import { RecipeCoverComponent } from '../features/recipes/recipe-cover.component';
import { FavoriteService } from '../data-access/favorites/favorite.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressBarModule } from '@angular/material/progress-bar';

@Component({
  standalone: true,
  imports: [RecipeCoverComponent, MatTabsModule, RouterLink, MatButtonModule, MatCardModule, MatCheckboxModule, MatChipsModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressBarModule],
  templateUrl: './recipe-detail.page.html',
  styleUrl: './recipe-detail.page.scss',
})
export class RecipeDetailPage implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly recipes = inject(RecipeService);
  private readonly shoppingList = inject(ShoppingListService);
  private readonly favorites = inject(FavoriteService);
  private readonly snack = inject(MatSnackBar);
  readonly favorite = signal(false);
  readonly favoriteBusy = signal(true);

  async toggleFavorite(id: string): Promise<void> {
    const uid = this.auth.currentUser()?.uid;
    if (!uid || this.favoriteBusy()) return;
    this.favoriteBusy.set(true);
    try {
      if (this.favorite()) await this.favorites.remove(uid, id);
      else await this.favorites.add(uid, id);
      this.favorite.update(value => !value);
    } catch { this.snack.open('Промяната не е записана.', 'Затвори'); }
    finally { this.favoriteBusy.set(false); }
  }

  private async loadFavorite(id: string): Promise<void> {
    await this.auth.waitUntilReady();
    const uid = this.auth.currentUser()?.uid;
    if (!uid || !this.auth.isAuthorized()) return;
    try {
      this.favorite.set((await this.favorites.list(uid)).includes(id));
      this.favoriteBusy.set(false);
    } catch { this.snack.open('Любимите не могат да се заредят.', 'Затвори'); }
  }
  readonly auth = inject(AuthService);
  private wakeLock: WakeLockSentinel | null = null;
  private readonly cookingDialog = viewChild<ElementRef<HTMLDialogElement>>('cookingDialog');

  readonly recipe = signal<Recipe | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly servings = signal(1);
  readonly checkedIngredients = signal(new Set<string>());
  readonly completedSteps = signal(new Set<string>());
  readonly cookingMode = signal(false);
  readonly stepIndex = signal(0);
  readonly copyMessage = signal('');
  readonly wakeLockAvailable = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  readonly returnParams = this.route.snapshot.queryParams;
  readonly returnPath = this.returnParams['scope'] === 'mine' ? '/mine' : this.returnParams['scope'] === 'favorites' ? '/favorites' : '/';
  readonly categoryLabels = categoryLabels;
  readonly categoryIcons = categoryIcons;

  ngOnInit(): void {
    void this.loadRecipe();
  }

  ngOnDestroy(): void {
    this.closeCookingMode();
  }

  setServings(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (Number.isFinite(value) && value > 0) this.servings.set(Math.min(100, Math.round(value)));
  }

  ingredientQuantity(ingredient: Ingredient, recipe: Recipe): string {
    if (ingredient.amount === null) {
      const text = ingredient.quantityText?.trim() ?? '';
      return /^не е посочено[.!]?$/iu.test(text) ? '' : text;
    }
    const amount = ingredient.scalable && recipe.baseServings !== undefined
      ? scaleAmount(ingredient.amount, recipe.baseServings, this.servings())
      : ingredient.amount;
    return formatQuantity(amount, ingredient.unit);
  }

  toggleIngredient(id: string): void {
    this.checkedIngredients.update((current) => toggleSetValue(current, id));
  }

  toggleStep(id: string): void {
    this.completedSteps.update((current) => toggleSetValue(current, id));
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
    this.copyMessage.set('Избраните съставки са добавени към списъка.');
  }

  async toggleCookingMode(): Promise<void> {
    if (this.cookingMode()) {
      this.closeCookingMode();
      return;
    }
    const dialog = this.cookingDialog()?.nativeElement;
    if (!this.recipe()?.instructions.length || !dialog) return;
    this.stepIndex.set(0);
    this.cookingMode.set(true);
    dialog.showModal();
    // Request fullscreen during the click gesture; the dialog also fills the viewport without it.
    if (dialog.requestFullscreen) {
      void dialog.requestFullscreen().catch(() => { /* Keep the viewport-sized dialog. */ });
    }
    await this.requestWakeLock();
    if (!this.cookingMode()) await this.releaseWakeLock();
  }

  closeCookingMode(): void {
    this.cookingMode.set(false);
    const dialog = this.cookingDialog()?.nativeElement;
    if (dialog?.open) dialog.close();
    if (dialog && document.fullscreenElement === dialog) {
      void document.exitFullscreen().catch(() => { /* The browser may already have exited. */ });
    }
    void this.releaseWakeLock();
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
        void this.loadFavorite(id);
      }
    } catch (error: unknown) {
      this.error.set(error instanceof Error ? error.message : 'Рецептата не може да се зареди.');
    } finally {
      this.loading.set(false);
    }
  }

  private async requestWakeLock(): Promise<void> {
    if (!('wakeLock' in navigator)) return;
    try {
      this.wakeLock = await navigator.wakeLock.request('screen');
    } catch {
      this.wakeLock = null;
    }
  }

  private async releaseWakeLock(): Promise<void> {
    if (this.wakeLock) await this.wakeLock.release();
    this.wakeLock = null;
  }
}

function toggleSetValue(current: Set<string>, value: string): Set<string> {
  const next = new Set(current);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}
