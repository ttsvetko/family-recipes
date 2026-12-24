import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Ingredient, Recipe, formatQuantity, scaleAmount } from '../features/recipes/recipe.model';
import { RecipeService } from '../features/recipes/recipe.service';
import { ShoppingListService } from '../features/shopping/shopping-list.service';
import { AuthService } from '../core/auth/auth.service';
import { ImageService } from '../features/recipes/image.service';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatToolbarModule } from '@angular/material/toolbar';

@Component({
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatCardModule, MatCheckboxModule, MatChipsModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressBarModule, MatToolbarModule],
  template: `
    <main class="page recipe-detail">
      <mat-toolbar class="detail-toolbar">
        <mat-toolbar-row>
          <a mat-button routerLink="/"><strong>Рецепти</strong></a>
          <div class="toolbar-actions">
            <a mat-button routerLink="/" [queryParams]="returnParams" aria-label="Към каталога"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">arrow_back</mat-icon><span class="toolbar-label">Към каталога</span></a>
            @if (recipe(); as item) {
              @if (auth.isAuthorized()) { <a mat-flat-button color="primary" [routerLink]="['/recipes', item.id, 'edit']" aria-label="Редактирай рецептата"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">edit</mat-icon><span class="toolbar-label">Редактирай</span></a> }
            }
          </div>
        </mat-toolbar-row>
      </mat-toolbar>
      @if (loading()) { <mat-card class="state-card"><mat-card-content><p role="status">Зареждане на рецептата…</p><mat-progress-bar mode="indeterminate"></mat-progress-bar></mat-card-content></mat-card> }
      @else if (error()) { <mat-card class="state-card" role="alert"><mat-card-content>{{ error() }}</mat-card-content></mat-card> }
      @else if (recipe(); as item) {
        <article class="recipe-article">
          <mat-card class="recipe-hero" appearance="filled">
            @if (imageUrl(); as url) { <img mat-card-image [src]="url" [alt]="item.imageAlt || item.title" decoding="async" /> }
            <mat-card-content>
              <h1 mat-card-title><strong>{{ item.title }}</strong></h1>
              @if (item.description) { <p><small>{{ item.description }}</small></p> }
              <mat-chip-set aria-label="Категория, време и порции">
                <mat-chip>
                  <mat-icon matChipLeadingIcon fontSet="material-symbols-outlined" aria-hidden="true">{{ categoryIcons[item.category] }}</mat-icon>
                  <a matChipAction [routerLink]="['/']" [queryParams]="{ category: item.category }" [attr.aria-label]="'Покажи рецепти от категория ' + categoryLabels[item.category]">{{ categoryLabels[item.category] }}</a>
                </mat-chip>
                @if (item.prepMinutes || item.cookMinutes) { <mat-chip><mat-icon matChipLeadingIcon fontSet="material-symbols-outlined" aria-hidden="true">schedule</mat-icon>{{ (item.prepMinutes ?? 0) + (item.cookMinutes ?? 0) }} мин.</mat-chip> }
                <mat-chip><mat-icon matChipLeadingIcon fontSet="material-symbols-outlined" aria-hidden="true">restaurant</mat-icon>{{ item.baseServings }} порции</mat-chip>
              </mat-chip-set>
            </mat-card-content>
          </mat-card>

          <div class="recipe-sections">
            <mat-card aria-labelledby="ingredients-heading" appearance="outlined">
              <mat-card-header><h2 mat-card-title id="ingredients-heading"><strong>Съставки</strong></h2></mat-card-header>
              <mat-card-content>
                <mat-form-field class="servings mt-6" appearance="outline"><mat-label>Порции</mat-label><input matInput type="number" min="1" max="100" [value]="servings()" (change)="setServings($event)" /></mat-form-field>
                <ul class="ingredients-list">
                  @for (ingredient of item.ingredients; track ingredient.id) {
                    <li><mat-checkbox [checked]="checkedIngredients().has(ingredient.id)" (change)="toggleIngredient(ingredient.id)"><strong>{{ ingredientQuantity(ingredient, item) }}</strong> {{ ingredient.name }} @if (ingredient.preparation) { <span>({{ ingredient.preparation }})</span> }</mat-checkbox></li>
                  }
                </ul>
              </mat-card-content>
              <mat-card-actions>
                <button mat-button type="button" (click)="copyIngredients(item)"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">content_copy</mat-icon>Копирай</button>
                <button mat-flat-button color="primary" type="button" (click)="addSelectedIngredients(item)"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">add_shopping_cart</mat-icon>Добави избраните</button>
              </mat-card-actions>
              @if (copyMessage()) { <mat-card-content><p role="status">{{ copyMessage() }}</p></mat-card-content> }
            </mat-card>

            <mat-card aria-labelledby="instructions-heading" appearance="outlined">
              <mat-card-header><mat-card-title-group><h2 mat-card-title id="instructions-heading"><strong>Начин на приготвяне</strong></h2><button mat-stroked-button type="button" (click)="toggleCookingMode()"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">{{ cookingMode() ? 'close_fullscreen' : 'fullscreen' }}</mat-icon>{{ cookingMode() ? 'Изход' : 'Режим готвене' }}</button></mat-card-title-group></mat-card-header>
              <mat-card-content>
                @if (cookingMode()) {
                  @if (currentStep(); as step) {
                    <p>Стъпка {{ stepIndex() + 1 }} от {{ item.instructions.length }}</p>
                    <mat-progress-bar mode="determinate" [value]="(stepIndex() + 1) / item.instructions.length * 100"></mat-progress-bar>
                    <p class="cooking-instruction">{{ step.instruction }}</p>
                    <mat-checkbox [checked]="completedSteps().has(step.id)" (change)="toggleStep(step.id)">Готово</mat-checkbox>
                    <div class="step-navigation">
                      <button mat-button type="button" [disabled]="stepIndex() === 0" (click)="stepIndex.update((value) => value - 1)"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">arrow_back</mat-icon>Предишна</button>
                      <button mat-flat-button color="primary" type="button" [disabled]="stepIndex() >= item.instructions.length - 1" (click)="stepIndex.update((value) => value + 1)">Следваща<mat-icon fontSet="material-symbols-outlined" aria-hidden="true">arrow_forward</mat-icon></button>
                    </div>
                  } @else { <p>Добавете стъпки към рецептата, за да използвате този режим.</p> }
                  @if (!wakeLockAvailable()) { <p>Този браузър не поддържа поддържане на екрана включен.</p> }
                } @else {
                  <ol class="steps-list">
                    @for (step of item.instructions; track step.id) {
                      <li><mat-checkbox [checked]="completedSteps().has(step.id)" (change)="toggleStep(step.id)">{{ step.instruction }}</mat-checkbox></li>
                    }
                  </ol>
                }
              </mat-card-content>
            </mat-card>
            @if (item.notes) {
              <mat-card appearance="outlined"><mat-card-header><h2 mat-card-title><strong>Бележки</strong></h2></mat-card-header><mat-card-content><p>{{ item.notes }}</p></mat-card-content></mat-card>
            }
          </div>
        </article>
      }
    </main>
  `,
  styles: [
    `
      .detail-toolbar { margin-bottom: 1rem; padding-inline: 0; background: transparent; }
      .detail-toolbar a { display: inline-flex; align-items: center; gap: .35rem; }
      .toolbar-actions { display: flex; align-items: center; gap: .5rem; margin-left: auto; }
      .recipe-hero img { max-height: 32rem; object-fit: cover; }
      .recipe-hero h1 { margin: 1.25rem 0 .5rem; }
      .recipe-hero p { margin-bottom: 0; }
      .recipe-sections mat-card-header { align-items: center; gap: 1rem; }
      .recipe-sections mat-card-title-group { align-items: center; gap: 1rem; }
      .recipe-sections mat-card-header h2 { margin: 0; }
      .recipe-sections mat-card-content { padding-top: 1rem; }
      .servings { width: 8rem; }
      .ingredients-list, .steps-list { margin: 0; padding: 0; list-style: none; }
      .ingredients-list li, .steps-list li { padding-block: .35rem; }
      .ingredients-list li + li, .steps-list li + li { border-top: 1px solid var(--mat-sys-outline-variant); }
      .ingredients-list span { color: var(--mat-sys-on-surface-variant); }
      .step-navigation { display: flex; justify-content: space-between; gap: .75rem; margin-top: 1.5rem; }
      .step-navigation button, .recipe-sections mat-card-header button { display: inline-flex; align-items: center; gap: .35rem; }
      .cooking-instruction { min-height: 7rem; font-size: clamp(1.4rem, 4vw, 2rem); line-height: 1.45; }
      .state-card { margin-top: 1rem; }
      @media (max-width: 760px) { .recipe-sections mat-card-title-group { flex-wrap: wrap; justify-content: flex-start; } .recipe-sections mat-card-title-group h2 { flex-basis: 100%; } }
      @media (max-width: 480px) { .toolbar-label { display: none; } .detail-toolbar mat-toolbar-row { padding-inline: 0; } .recipe-sections mat-card-actions { flex-wrap: wrap; gap: .5rem; } }
    `,
  ],
})
export class RecipeDetailPage implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly recipes = inject(RecipeService);
  private readonly shoppingList = inject(ShoppingListService);
  private readonly images = inject(ImageService);
  readonly auth = inject(AuthService);
  private wakeLock: WakeLockSentinel | null = null;

  readonly recipe = signal<Recipe | null>(null);
  readonly loading = signal(true);
  readonly imageUrl = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly servings = signal(1);
  readonly checkedIngredients = signal(new Set<string>());
  readonly completedSteps = signal(new Set<string>());
  readonly cookingMode = signal(false);
  readonly stepIndex = signal(0);
  readonly copyMessage = signal('');
  readonly currentStep = computed(() => this.recipe()?.instructions[this.stepIndex()] ?? null);
  readonly wakeLockAvailable = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  readonly returnParams = this.route.snapshot.queryParams;
  readonly categoryLabels = {
    soups: 'Супи', main: 'Основни', salads: 'Салати', desserts: 'Десерти',
    pastries: 'Печива', 'side-dishes': 'Гарнитури', sauces: 'Сосове', other: 'Други',
  };
  readonly categoryIcons = {
    soups: 'soup_kitchen', main: 'dinner_dining', salads: 'eco', desserts: 'cake',
    pastries: 'bakery_dining', 'side-dishes': 'tapas', sauces: 'water_drop', other: 'restaurant_menu',
  };

  ngOnInit(): void {
    void this.loadRecipe();
  }

  ngOnDestroy(): void {
    void this.releaseWakeLock();
  }

  setServings(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (Number.isFinite(value) && value > 0) this.servings.set(Math.min(100, Math.round(value)));
  }

  ingredientQuantity(ingredient: Ingredient, recipe: Recipe): string {
    if (ingredient.amount === null) return ingredient.quantityText ?? '';
    const amount = ingredient.scalable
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
    const next = !this.cookingMode();
    this.cookingMode.set(next);
    if (next) await this.requestWakeLock();
    else await this.releaseWakeLock();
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
        this.servings.set(recipe.baseServings);
        if (recipe.imagePath) {
          try { this.imageUrl.set(await this.images.downloadUrl(recipe.imagePath)); } catch { /* Recipe content remains readable without its image. */ }
        }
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
