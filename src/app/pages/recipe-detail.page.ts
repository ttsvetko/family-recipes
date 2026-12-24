import { categoryLabels } from '../features/recipes/categories';
import { Component, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Ingredient, Recipe, formatQuantity, scaleAmount } from '../features/recipes/recipe.model';
import { RecipeService } from '../features/recipes/recipe.service';
import { ShoppingListService } from '../features/shopping/shopping-list.service';
import { AuthService } from '../core/auth/auth.service';
import { MatTabsModule } from '@angular/material/tabs';
import { RecipeCoverComponent } from '../features/recipes/recipe-cover.component';
import { FavoriteService } from '../features/recipes/favorite.service';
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
  template: `
    <main class="page recipe-detail">
      <div class="detail-actions">
        <a mat-button [routerLink]="returnPath" [queryParams]="returnParams"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">arrow_back</mat-icon>Към каталога</a>
        @if (recipe(); as item) {
          @if (auth.isAuthorized()) {
            <button mat-icon-button class="heart" [disabled]="favoriteBusy()" [attr.aria-pressed]="favorite()" [attr.aria-label]="favorite() ? 'Премахни от любими' : 'Добави в любими'" (click)="toggleFavorite(item.id)">
              <mat-icon fontSet="material-symbols-outlined">favorite</mat-icon>
            </button>
            <a mat-icon-button aria-label="Редактирай" title="Редактирай" [routerLink]="['/recipes', item.id, 'edit']"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">edit</mat-icon></a> }
        }
      </div>
      @if (loading()) { <mat-card class="state-card"><mat-card-content><p role="status">Зареждане на рецептата…</p><mat-progress-bar mode="indeterminate"></mat-progress-bar></mat-card-content></mat-card> }
      @else if (error()) { <mat-card class="state-card" role="alert"><mat-card-content>{{ error() }}</mat-card-content></mat-card> }
      @else if (recipe(); as item) {
        <article class="recipe-article">
          <mat-card class="recipe-hero" appearance="raised">
            <app-recipe-cover [category]="item.category" [path]="item.imagePath" [alt]="item.imageAlt || item.title"/>
            <mat-card-content>
              <h1 mat-card-title><strong>{{ item.title }}</strong></h1>
              @if (item.description) { <p><small>{{ item.description }}</small></p> }
              <mat-chip-set aria-label="Категория, време и порции">
                <mat-chip>
                  <mat-icon matChipLeadingIcon fontSet="material-symbols-outlined" aria-hidden="true">{{ categoryIcons[item.category] }}</mat-icon>
                  <a matChipAction [routerLink]="['/']" [queryParams]="{ category: item.category }" [attr.aria-label]="'Покажи рецепти от категория ' + categoryLabels[item.category]">{{ categoryLabels[item.category] }}</a>
                </mat-chip>
                @if (item.prepMinutes || item.cookMinutes) { <mat-chip><mat-icon matChipLeadingIcon fontSet="material-symbols-outlined" aria-hidden="true">schedule</mat-icon>{{ (item.prepMinutes ?? 0) + (item.cookMinutes ?? 0) }} мин.</mat-chip> }
                @if (item.baseServings) {
                  <mat-chip><mat-icon matChipLeadingIcon fontSet="material-symbols-outlined" aria-hidden="true">restaurant</mat-icon>{{ item.baseServings }} порции</mat-chip>
                }
                @if (item.difficulty) { <mat-chip>{{item.difficulty}}</mat-chip> }
              </mat-chip-set>
            </mat-card-content>
          </mat-card>

          <mat-tab-group class="recipe-sections" dynamicHeight>
            <mat-tab label="Продукти">
            <mat-card appearance="outlined">
              <mat-card-content>
                @if (item.baseServings) {
                  <mat-form-field class="servings" appearance="outline"><mat-label>Порции</mat-label><input matInput type="number" min="1" max="100" [value]="servings()" (change)="setServings($event)" /></mat-form-field>
                }
                <ul class="ingredients-list">
                  @for (ingredient of item.ingredients; track ingredient.id) {
                    <li><mat-checkbox [checked]="checkedIngredients().has(ingredient.id)" (change)="toggleIngredient(ingredient.id)">{{ ingredient.name }} @if (ingredient.preparation) { <span>({{ ingredient.preparation }})</span> }</mat-checkbox><strong>{{ ingredientQuantity(ingredient, item) }}</strong></li>
                  } @empty { <li>Няма добавени продукти.</li> }
                </ul>
              </mat-card-content>
              <mat-card-actions>
                <button mat-button type="button" (click)="copyIngredients(item)"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">content_copy</mat-icon>Копирай</button>
                <button mat-flat-button color="primary" type="button" (click)="addSelectedIngredients(item)"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">add_shopping_cart</mat-icon>Добави избраните</button>
              </mat-card-actions>
              @if (copyMessage()) { <mat-card-content><p role="status">{{ copyMessage() }}</p></mat-card-content> }
            </mat-card>

            </mat-tab>
            <mat-tab label="Стъпки">
            @if (item.instructions.length > 0) {
            <mat-card appearance="outlined">
              <mat-card-header><button mat-stroked-button type="button" (click)="toggleCookingMode()"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">{{ cookingMode() ? 'close_fullscreen' : 'fullscreen' }}</mat-icon>{{ cookingMode() ? 'Изход' : 'Режим готвене' }}</button></mat-card-header>
              <mat-card-content>
                <dialog #cookingDialog class="cooking-dialog" (close)="closeCookingMode()">
                  <header class="cooking-header">
                    <h2>{{ item.title }}</h2>
                    <button mat-stroked-button type="button" (click)="closeCookingMode()">Изход</button>
                  </header>
                  @let step = item.instructions[stepIndex()];
                  @if (step) {
                    <section class="cooking-step" aria-live="polite">
                      <div class="cooking-step-count">Стъпка {{ stepIndex() + 1 }} от {{ item.instructions.length }}</div>
                      <mat-progress-bar mode="determinate" [value]="(stepIndex() + 1) / item.instructions.length * 100"></mat-progress-bar>
                      <div class="cooking-instruction">{{ step.instruction }}</div>
                    </section>
                    <mat-checkbox [checked]="completedSteps().has(step.id)" (change)="toggleStep(step.id)">Готово</mat-checkbox>
                    <div class="step-navigation">
                      <button mat-button type="button" [disabled]="stepIndex() === 0" (click)="stepIndex.update((value) => value - 1)"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">arrow_back</mat-icon>Предишна</button>
                      <button mat-flat-button color="primary" type="button" [disabled]="stepIndex() >= item.instructions.length - 1" (click)="stepIndex.update((value) => value + 1)">Следваща<mat-icon fontSet="material-symbols-outlined" aria-hidden="true">arrow_forward</mat-icon></button>
                    </div>
                  }
                  @if (!wakeLockAvailable) { <p>Този браузър не поддържа поддържане на екрана включен.</p> }
                </dialog>
                  <ol class="steps-list">
                    @for (step of item.instructions; track step.id) {
                      <li><mat-checkbox [checked]="completedSteps().has(step.id)" (change)="toggleStep(step.id)">{{ step.instruction }}</mat-checkbox></li>
                    }
                  </ol>
              </mat-card-content>
            </mat-card>
            }
            @else { <p>Няма добавени стъпки.</p> }
            </mat-tab>
            <mat-tab label="Бележки"><p class="notes">{{ item.notes || 'Няма добавени бележки.' }}</p></mat-tab>
          </mat-tab-group>
        </article>
      }
    </main>
  `,
  styles: [
    `
      .detail-actions a:first-child { margin-right:auto; }
      .recipe-hero { overflow:hidden; }
      .notes { white-space:pre-wrap; margin:1rem; }
      .ingredients-list li { display:flex; align-items:center; justify-content:space-between; gap:.5rem; }
      .ingredients-list strong { flex-shrink:0; max-width:42%; }
      .steps-list { list-style:decimal; padding-left:1.75rem; }
      .recipe-sections mat-card { margin-top:1rem; }
      .recipe-hero h1 { margin: 1.25rem 0 .5rem; }
      .recipe-hero p { margin-bottom: 0; }
      .recipe-sections mat-card-header { align-items: center; gap: 1rem; }
      .recipe-sections mat-card-content { padding-top: 1rem; }
      .servings { width: 8rem; }
      .ingredients-list { margin: 0; padding: 0; list-style: none; }
      .ingredients-list li, .steps-list li { padding-block: .35rem; }
      .ingredients-list li + li, .steps-list li + li { border-top: 1px solid var(--mat-sys-outline-variant); }
      .ingredients-list span { color: var(--mat-sys-on-surface-variant); }
      .step-navigation { display: flex; flex-wrap:wrap; justify-content: space-between; gap: .75rem; margin-top: 1.5rem; }
      .step-navigation button, .recipe-sections mat-card-header button { display: inline-flex; align-items: center; gap: .35rem; }
      .cooking-step { display: grid; gap: 1rem; padding: 1rem; margin-bottom: 1rem; border-radius: var(--mat-sys-corner-medium); background: var(--mat-sys-surface-container-low); color: var(--mat-sys-on-surface); }
      .cooking-step-count { font-weight: 700; }
      .cooking-instruction { display: block; min-height: 7rem; font-size: clamp(1.4rem, 4vw, 2rem); line-height: 1.45; white-space: pre-line; overflow-wrap: anywhere; }
      .cooking-dialog { position: fixed; inset: 0; width: 100%; height: 100%; height: 100dvh; max-width: none; max-height: none; margin: 0; border: 0; padding: max(1rem, env(safe-area-inset-top)) max(1rem, env(safe-area-inset-right)) max(1rem, env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left)); overflow-y: auto; overscroll-behavior: contain; background: var(--mat-sys-surface); color: var(--mat-sys-on-surface); }
      .cooking-dialog::backdrop { background: var(--mat-sys-surface); }
      .cooking-header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin-bottom: 1.5rem; }
      .cooking-header h2 { font-size: 1.25rem; font-weight: 700; }
      .cooking-dialog .cooking-instruction { min-height: 35dvh; }
      .state-card { margin-top: 1rem; }
      @media (max-width: 480px) { .recipe-sections mat-card-actions { flex-wrap: wrap; gap: .5rem; } }
    `,
  ],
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
  readonly categoryIcons = {
    soups: 'soup_kitchen', main: 'dinner_dining', salads: 'eco', desserts: 'cake',
    pastries: 'bakery_dining', 'side-dishes': 'tapas', sauces: 'water_drop', other: 'restaurant_menu',
  };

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
