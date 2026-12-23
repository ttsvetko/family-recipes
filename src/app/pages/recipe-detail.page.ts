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
import { MatProgressBarModule } from '@angular/material/progress-bar';

@Component({
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatCardModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatProgressBarModule],
  template: `
    <main class="page recipe-detail">
      <a routerLink="/" [queryParams]="returnParams">← Към каталога</a>
      @if (loading()) { <p role="status">Зареждане на рецептата…</p> }
      @else if (error()) { <p class="message error" role="alert">{{ error() }}</p> }
      @else if (recipe(); as item) {
        <article>
          <header class="recipe-header">
            <p class="eyebrow">{{ categoryLabels[item.category] }}</p>
            <h1>{{ item.title }}</h1>
            @if (item.description) { <p class="description">{{ item.description }}</p> }
            <div class="metadata">
              @if (item.prepMinutes) { <span>Подготовка: {{ item.prepMinutes }} мин.</span> }
              @if (item.cookMinutes) { <span>Готвене: {{ item.cookMinutes }} мин.</span> }
              <span>{{ item.baseServings }} порции</span>
            </div>
            @if (auth.isAuthorized()) {
              <a mat-stroked-button class="edit-link" [routerLink]="['/recipes', item.id, 'edit']">Редактирай</a>
            }
          </header>
          @if (imageUrl(); as url) { <img class="recipe-image" [src]="url" [alt]="item.imageAlt || item.title" decoding="async" /> }

          <section class="ingredients-section" aria-labelledby="ingredients-heading">
            <div class="section-heading">
              <h2 id="ingredients-heading">Съставки</h2>
              <mat-form-field class="servings" appearance="outline"><mat-label>Порции</mat-label><input matInput type="number" min="1" max="100" [value]="servings()" (change)="setServings($event)" /></mat-form-field>
            </div>
            <ul class="ingredients-list">
              @for (ingredient of item.ingredients; track ingredient.id) {
                <li>
                  <label class="ingredient-row">
                    <mat-checkbox [checked]="checkedIngredients().has(ingredient.id)" (change)="toggleIngredient(ingredient.id)"></mat-checkbox>
                    <span><strong>{{ ingredientQuantity(ingredient, item) }}</strong> {{ ingredient.name }}
                      @if (ingredient.preparation) { <small>({{ ingredient.preparation }})</small> }
                    </span>
                  </label>
                </li>
              }
            </ul>
            <button mat-stroked-button type="button" (click)="copyIngredients(item)">Копирай съставките</button>
            <button mat-flat-button color="primary" type="button" (click)="addSelectedIngredients(item)">Добави избраните към списъка</button>
            @if (copyMessage()) { <span class="copy-message" role="status">{{ copyMessage() }}</span> }
          </section>

          <section class="instructions-section" aria-labelledby="instructions-heading">
            <div class="section-heading">
              <h2 id="instructions-heading">Начин на приготвяне</h2>
              <button mat-flat-button color="primary" type="button" (click)="toggleCookingMode()">
                {{ cookingMode() ? 'Изход от режим Готвене' : 'Режим Готвене' }}
              </button>
            </div>
            @if (cookingMode()) {
              @if (currentStep(); as step) {
                <mat-card class="cooking-card"><mat-card-content>
                  <p class="progress">Стъпка {{ stepIndex() + 1 }} от {{ item.instructions.length }}</p>
                  <mat-progress-bar mode="determinate" [value]="(stepIndex() + 1) / item.instructions.length * 100"></mat-progress-bar>
                  <p class="cooking-instruction">{{ step.instruction }}</p>
                  <mat-checkbox class="step-check" [checked]="completedSteps().has(step.id)" (change)="toggleStep(step.id)">Готово</mat-checkbox>
                  <div class="step-navigation">
                    <button mat-stroked-button type="button" [disabled]="stepIndex() === 0" (click)="stepIndex.update((value) => value - 1)">Предишна</button>
                    <button mat-flat-button color="primary" type="button" [disabled]="stepIndex() >= item.instructions.length - 1" (click)="stepIndex.update((value) => value + 1)">Следваща</button>
                  </div>
                </mat-card-content></mat-card>
              } @else { <p>Добавете стъпки към рецептата, за да използвате този режим.</p> }
              @if (!wakeLockAvailable()) { <p class="hint">Този браузър не поддържа поддържане на екрана включен.</p> }
            } @else {
              <ol class="steps-list">
                @for (step of item.instructions; track step.id) {
                  <li>
                    <label class="step-row">
                      <mat-checkbox [checked]="completedSteps().has(step.id)" (change)="toggleStep(step.id)"></mat-checkbox>
                      <span>{{ step.instruction }}</span>
                    </label>
                  </li>
                }
              </ol>
            }
          </section>

          @if (item.notes) { <section class="notes"><h2>Бележки</h2><p>{{ item.notes }}</p></section> }
        </article>
      }
    </main>
  `,
  styles: [
    `
      .recipe-detail { max-width: 56rem; }
      .recipe-header { padding: clamp(2.5rem, 8vw, 5rem) 0 2rem; }
      .recipe-image { display: block; width: 100%; max-height: 34rem; object-fit: cover; border-radius: .9rem; margin-bottom: 1.5rem; }
      h1 { margin: .4rem 0 1rem; }
      h2 { font-size: clamp(1.4rem, 4vw, 2rem); margin: 0; }
      .description { max-width: 46rem; font-size: 1.15rem; color: var(--mat-sys-on-surface-variant); }
      .metadata { display: flex; flex-wrap: wrap; gap: .75rem 1.25rem; color: var(--mat-sys-on-surface-variant); font-size: .92rem; }
      .edit-link { width: fit-content; margin-top: 1rem; text-decoration: none; }
      .ingredients-section, .instructions-section, .notes { padding: 1.5rem 0; border-top: 1px solid var(--mat-sys-outline-variant); }
      .section-heading { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
      .servings { width: 8rem; }
      .ingredients-list, .steps-list { list-style: none; padding: 0; margin: 1rem 0; }
      .ingredients-list li, .steps-list li { border-bottom: 1px solid var(--mat-sys-outline-variant); }
      .ingredient-row, .step-row { display: flex; align-items: flex-start; gap: .8rem; min-height: 48px; padding: .75rem .25rem; line-height: 1.5; }
      small { color: var(--mat-sys-on-surface-variant); }
      .copy-message { margin-left: .75rem; color: var(--mat-sys-primary); }
      .cooking-card { margin-top: 1rem; }
      .progress { font-weight: 700; }
      .cooking-instruction { min-height: 8rem; font-size: clamp(1.5rem, 5vw, 2.25rem); line-height: 1.4; }
      .step-check { display: flex; gap: .6rem; align-items: center; min-height: 48px; }
      .step-navigation { display: flex; justify-content: space-between; gap: .75rem; margin-top: 1.5rem; }
      .hint, .message { padding: 1rem; border-radius: var(--mat-sys-corner-large); background: var(--mat-sys-secondary-container); color: var(--mat-sys-on-secondary-container); }
      .error { background: var(--mat-sys-error-container); color: var(--mat-sys-on-error-container); }
      @media (max-width: 520px) { .section-heading { align-items: flex-start; flex-direction: column; } }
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
