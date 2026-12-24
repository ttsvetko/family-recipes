import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Recipe, RecipeCategory } from '../features/recipes/recipe.model';
import { RecipeService } from '../features/recipes/recipe.service';
import { RecipeSort, SearchService } from '../features/recipes/search.service';
import { NetworkStatusService } from '../core/network/network-status.service';
import { AuthService } from '../core/auth/auth.service';
import { FavoriteService } from '../features/recipes/favorite.service';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { hasImportAccess } from '../features/recipes/import-access';
import { MatSelectModule } from '@angular/material/select';
import { environment } from '../../environments/environment';

const categoryLabels: Record<RecipeCategory, string> = {
  soups: 'Супи',
  main: 'Основни',
  salads: 'Салати',
  desserts: 'Десерти',
  pastries: 'Печива',
  'side-dishes': 'Гарнитури',
  sauces: 'Сосове',
  other: 'Други',
};

const sortOptions: RecipeSort[] = ['newest', 'oldest', 'title-asc', 'title-desc'];

@Component({
  standalone: true,
  imports: [MatMenuModule, FormsModule, RouterLink, MatButtonModule, MatButtonToggleModule, MatCardModule, MatChipsModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule],
  template: `
    <main class="page">
      @if (demoMode) { <p class="demo-notice" role="status">Демо режим · примерни рецепти; промените не се записват във Firebase.</p> }
      <section class="catalog" aria-label="Каталог с рецепти">
        <header class="kitchen-banner">
          <h1>Какво ще готвим днес?</h1>
          @if (auth.isAuthenticated() && auth.isAuthorized()) {
            <div class="catalog-actions">
              <mat-button-toggle-group aria-label="Показване на рецепти" hideSingleSelectionIndicator [value]="scope()" (change)="scope.set($event.value)">
                <mat-button-toggle value="all">Всички</mat-button-toggle>
                <mat-button-toggle value="favorites"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">favorite</mat-icon> Любими</mat-button-toggle>
                <mat-button-toggle value="mine"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">person</mat-icon> Моите</mat-button-toggle>
              </mat-button-toggle-group>
            </div>
          }
        </header>
        <div class="search-row">
          <mat-form-field class="search-field" appearance="outline" subscriptSizing="dynamic">
            <mat-label>Рецепта или съставка</mat-label>
            <mat-icon matIconPrefix fontSet="material-symbols-outlined" aria-hidden="true">search</mat-icon>
            <input matInput type="search" aria-label="Търсене на рецепта или съставка" [ngModel]="query()" (ngModelChange)="setQuery($event)" />
          </mat-form-field>
          <button mat-stroked-button type="button" (click)="toggleFilters()" [attr.aria-expanded]="filtersExpanded()" aria-controls="catalog-filters"><span class="filter-content">Филтри <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path [attr.d]="filtersExpanded() ? 'm3 10 5-5 5 5' : 'm3 6 5 5 5-5'" /></svg></span></button>
        </div>
        @if (filtersExpanded()) {
          <div id="catalog-filters" class="filters" aria-label="Допълнителни филтри" role="group">
            <mat-form-field appearance="outline"><mat-label>Категория</mat-label><mat-select [ngModel]="category()" (ngModelChange)="setCategory($event)"><mat-option value="">Всички</mat-option>@for (option of categories; track option.value) { <mat-option [value]="option.value">{{ option.label }}</mat-option> }</mat-select></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Таг</mat-label><input matInput type="search" [ngModel]="tag()" (ngModelChange)="setTag($event)" placeholder="например постно" /></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>До (минути)</mat-label><input matInput type="number" min="1" [ngModel]="maxMinutes()" (ngModelChange)="setMaxMinutes($event)" /></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Подреждане</mat-label><mat-select [ngModel]="sort()" (ngModelChange)="setSort($event)"><mat-option value="newest">Най-нови</mat-option><mat-option value="oldest">Най-стари</mat-option><mat-option value="title-asc">Име А–Я</mat-option><mat-option value="title-desc">Име Я–А</mat-option></mat-select></mat-form-field>
            <button mat-button type="button" (click)="clearFilters()">Изчисти</button>
          </div>
        }
        @if (category(); as activeCategory) {
          <mat-chip-set aria-label="Активни филтри">
            <mat-chip>
              <mat-icon matChipLeadingIcon fontSet="material-symbols-outlined" aria-hidden="true">filter_alt</mat-icon>
              Категория: {{ categoryLabels[activeCategory] }}
              <button matChipRemove type="button" aria-label="Премахни филтъра за категория" (click)="clearCategoryFilter()">
                <mat-icon fontSet="material-symbols-outlined" aria-hidden="true">close</mat-icon>
              </button>
            </mat-chip>
          </mat-chip-set>
        }
        @if (loading()) { <p class="catalog-message" role="status">Зареждане на рецепти…</p> }
        @if (error(); as message) { <div class="catalog-message error" role="alert"><p>{{ message }}</p><button mat-button type="button" (click)="loadRecipes()">Опитай отново</button></div> }
        @if (!loading() && !error()) {
          @if (!configured()) {
            <p class="catalog-message">Каталогът ще се покаже след настройка на Firebase.</p>
          } @else if (results().length === 0) {
            <mat-card class="empty-catalog" appearance="outlined">
              <mat-card-content>
                <img class="empty-illustration" src="/empty-recipes.png" width="192" height="192" alt="" />
                @if (recipes().length === 0 && !isPartial()) {
                  <h2>Все още няма рецепти</h2>
                  <p>Тук ще се появят любимите семейни рецепти.</p>
                  @if (auth.isAuthorized()) { @if (canImport()) {
                    <button mat-flat-button [matMenuTriggerFor]="createMenu">Добави първата рецепта</button>
                  } @else { <a mat-flat-button routerLink="/new">Добави първата рецепта</a> } }
                } @else {
                  <h2>Няма намерени рецепти</h2>
                  <p>Опитайте с друго търсене или изчистете филтрите.</p>
                  <button mat-stroked-button type="button" (click)="clearFilters(); scope.set('all')">Изчисти филтрите</button>
                }
              </mat-card-content>
            </mat-card>
          } @else {
            <p class="result-count">{{ results().length }} рецепти</p>
            @if (isPartial()) { <p class="catalog-message">Показани са първите 500 рецепти. Стеснете търсенето с филтрите.</p> }
            <div class="recipe-grid">
              @for (recipe of results(); track recipe.id) {
                <mat-card class="recipe-card">
                <a class="recipe-link" [routerLink]="['/recipes', recipe.id]" [queryParams]="currentParams()">
                  <div class="recipe-image" [attr.data-category]="recipe.category" aria-hidden="true">{{ categoryEmoji[recipe.category] }}</div>
                  <mat-card-content class="recipe-card-content">
                    <h3>{{ recipe.title }}</h3>
                    @if (recipe.description) { <p>{{ recipe.description }}</p> } @else { <p aria-hidden="true">&nbsp;</p> }
                    <mat-chip-set class="recipe-meta" aria-label="Категория и време за приготвяне">
                      <mat-chip><mat-icon matChipLeadingIcon fontSet="material-symbols-outlined" aria-hidden="true">{{ categoryIcons[recipe.category] }}</mat-icon>{{ categoryLabels[recipe.category] }}</mat-chip>
                      @if (recipe.prepMinutes || recipe.cookMinutes) {
                        <mat-chip class="duration-chip"><mat-icon matChipLeadingIcon fontSet="material-symbols-outlined" aria-hidden="true">schedule</mat-icon>{{ (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0) }} мин.</mat-chip>
                      }
                    </mat-chip-set>
                  </mat-card-content>
                </a>
                @if (auth.isAuthenticated() && auth.isAuthorized()) {
                  <button mat-icon-button class="heart" type="button" [disabled]="favoriteBusy().has(recipe.id)" (click)="toggleFavorite(recipe.id, $event)" [attr.aria-pressed]="isFavorite(recipe.id)" [attr.aria-label]="isFavorite(recipe.id) ? 'Премахни от любими' : 'Добави в любими'"><span aria-hidden="true">{{ isFavorite(recipe.id) ? '♥' : '♡' }}</span></button>
                }
                </mat-card>
              }
            </div>
          }
        }
      </section>
      <mat-menu #createMenu="matMenu" yPosition="above" xPosition="before">
        <a mat-menu-item routerLink="/new"><mat-icon fontSet="material-symbols-outlined">edit_note</mat-icon>Добави ръчно</a>
        @if (canImport()) {
          <a mat-menu-item routerLink="/import"><mat-icon fontSet="material-symbols-outlined">auto_awesome</mat-icon>Импорт от AI</a>
        }
      </mat-menu>
      @if (auth.isAuthenticated() && auth.isAuthorized()) {
        @if (canImport()) {
          <button mat-fab extended class="new-recipe-fab" type="button" [matMenuTriggerFor]="createMenu" [disabled]="!network.isOnline()">
            <mat-icon fontSet="material-symbols-outlined">add</mat-icon><strong>Нова рецепта</strong>
          </button>
        } @else {
          <a mat-fab extended class="new-recipe-fab" routerLink="/new" [disabled]="!network.isOnline()">
            <mat-icon fontSet="material-symbols-outlined">add</mat-icon><strong>Нова рецепта</strong>
          </a>
        }
      }
    </main>
  `,
  styles: [
    `
      :host { display: block; min-height: 100dvh; background: var(--mat-sys-background); }
      .page { padding-top: 0; }
      .catalog { width: min(100% - 2rem, 72rem); margin: 0 auto; padding: 1.25rem 0 calc(8rem + env(safe-area-inset-bottom)); }
      .catalog-actions { margin-top: .75rem; }
      .search-row { display: flex; align-items: center; gap: .6rem; margin: .8rem 0 .65rem; }
      .search-field { flex: 1 1 auto; min-width: 0; }
      .filter-content { display: inline-flex; align-items: center; gap: .35rem; white-space: nowrap; }
      .filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr)); gap: .5rem; align-items: start; margin: 0 0 1rem; padding: .8rem; border: 1px solid var(--mat-sys-outline-variant); border-radius: var(--mat-sys-corner-large); background: var(--mat-sys-surface-container-low); }
      .recipe-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr)); grid-auto-rows: auto; gap: 1rem; }
      .recipe-card { position: relative; display: grid; grid-row: span 4; grid-template-rows: subgrid; overflow: hidden; border-radius: .85rem; }
      .recipe-link { display: grid; grid-row: span 4; grid-template-rows: subgrid; color: inherit; text-decoration: none; }
      .recipe-image { grid-row: 1; }
      .recipe-card-content { display: grid; grid-row: span 3; grid-template-rows: subgrid; align-items: start; }
      .recipe-card-content h3, .recipe-card-content p { margin-block: 0; }
      .recipe-card-content h3 { font-weight: 700; }
      .recipe-meta { display: flex; width: 100%; align-items: center; justify-content: space-between; gap: .5rem; margin-top: .75rem; }
      :host ::ng-deep .recipe-meta .mdc-evolution-chip-set__chips { width: 100%; justify-content: space-between; }
      .recipe-meta mat-chip { max-width: 100%; }
      .recipe-meta .duration-chip { margin-left: auto; }
      .heart { position: absolute; top: .65rem; right: .65rem; color: var(--mat-sys-error); }
      .new-recipe-fab { position: fixed; z-index: 5; right: max(1rem, env(safe-area-inset-right)); bottom: max(1rem, env(safe-area-inset-bottom)); }
      .recipe-image { display: grid; min-height: 8rem; place-items: center; background: radial-gradient(circle, #ffffffad 2.8rem, transparent 2.85rem), var(--tint, #e4edf9); font-size: 3rem; }
      .recipe-image:is([data-category="soups"], [data-category="pastries"]) { --tint: #ffebcb; }
      .recipe-image:is([data-category="salads"], [data-category="side-dishes"]) { --tint: #daeede; }
      .recipe-image:is([data-category="desserts"], [data-category="sauces"]) { --tint: #ffe2dc; }
      .catalog-message { padding: 1.25rem; border-radius: var(--mat-sys-corner-large); background: var(--mat-sys-secondary-container); color: var(--mat-sys-on-secondary-container); }
      .demo-notice { margin: 0; padding: .65rem 1rem; text-align: center; background: var(--mat-sys-tertiary-container); color: var(--mat-sys-on-tertiary-container); font-size: .9rem; }
      .catalog-message.error { background: var(--mat-sys-error-container); color: var(--mat-sys-on-error-container); }
      .empty-catalog { margin-block: 1.5rem; text-align: center; }
      .empty-catalog mat-card-content { padding: 2rem 1rem; }
      .empty-catalog h2 { font-size: 1.35rem; font-weight: 700; margin: .75rem 0 .5rem; }
      .empty-catalog p { margin: 0 0 1rem; color: var(--mat-sys-on-surface-variant); }
      .empty-illustration { display: block; width: min(100%, 12rem); height: auto; margin: 0 auto; border-radius: 1rem; }
      @media (max-width: 600px) { .catalog { width: calc(100% - 1.25rem); padding-top: .7rem; } .topbar { padding-inline: .5rem; } .search-row { gap: .35rem; } .filters { grid-template-columns: 1fr; gap: .2rem; padding: .65rem; } .recipe-grid { grid-template-columns: 1fr; gap: .75rem; } .recipe-image { min-height: 6rem; font-size: 2.4rem; } .heart { top: .4rem; right: .4rem; } .new-recipe-fab { right: max(.75rem, env(safe-area-inset-right)); bottom: max(.75rem, env(safe-area-inset-bottom)); } }
      @media (max-width: 480px) {
        .catalog-actions mat-icon { display: none; }
        .catalog-actions { margin-inline: -.5rem; }
      }
    `,
  ],
})
export class IndexPage implements OnInit {
  readonly demoMode = environment.useMockData;
  private readonly recipeService = inject(RecipeService);
  private readonly searchService = inject(SearchService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly network = inject(NetworkStatusService);
  readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoriteService);
  readonly favoriteIds = signal<Set<string>>(new Set());
  readonly favoriteBusy = signal<Set<string>>(new Set());
  readonly scope = signal<'all' | 'favorites' | 'mine'>('all');
  readonly filtersExpanded = signal(false);

  readonly categoryLabels = categoryLabels;
  readonly categoryEmoji: Record<RecipeCategory, string> = {
    soups: '🍲', main: '🍽️', salads: '🥗', desserts: '🍰', pastries: '🥐',
    'side-dishes': '🥔', sauces: '🥣', other: '🍴',
  };
  readonly categoryIcons: Record<RecipeCategory, string> = {
    soups: 'soup_kitchen', main: 'dinner_dining', salads: 'eco', desserts: 'cake',
    pastries: 'bakery_dining', 'side-dishes': 'tapas', sauces: 'water_drop', other: 'restaurant_menu',
  };
  readonly categories = Object.entries(categoryLabels).map(([value, label]) => ({ value, label }));
  readonly recipes = signal<Recipe[]>([]);
  readonly loading = signal(true);
  readonly configured = signal(this.recipeService.isConfigured);
  readonly error = signal<string | null>(null);
  readonly isPartial = signal(false);
  readonly query = signal('');
  readonly category = signal<RecipeCategory | ''>('');
  readonly tag = signal('');
  readonly maxMinutes = signal<number | null>(null);
  readonly sort = signal<RecipeSort>('newest');
  readonly currentParams = computed(() => ({
    q: this.query() || null,
    category: this.category() || null,
    tag: this.tag() || null,
    minutes: this.maxMinutes()?.toString() ?? null,
    sort: this.sort() === 'newest' ? null : this.sort(),
  }));
  readonly results = computed(() => {
    const uid = this.auth.isAuthorized() ? this.auth.currentUser()?.uid : undefined;
    const matches = this.searchService.searchLoadedRecipes(this.recipes(), {
      authorUid: this.scope() === 'mine' ? uid : undefined,
      query: this.query(), category: this.category(), tag: this.tag(), maxMinutes: this.maxMinutes(), sort: this.sort(),
    });
    return this.scope() === 'favorites' && uid ? matches.filter((recipe) => this.favoriteIds().has(recipe.id)) : matches;
  });

  private readonly importUid = signal<string | null>(null);
  readonly canImport = computed(() => this.auth.isAuthorized() && this.importUid() === this.auth.currentUser()?.uid);

  constructor() {
    effect(onCleanup => {
      const uid = this.auth.currentUser()?.uid;
      this.importUid.set(null);
      if (!uid || !this.auth.isAuthorized() || !this.network.isOnline()) return;
      let active = true;
      onCleanup(() => { active = false; });
      void hasImportAccess(uid).then(allowed => {
        if (active && allowed) this.importUid.set(uid);
      });
    });
    effect(() => {
      const user = this.auth.currentUser();
      if (user && this.auth.isAuthorized()) void this.loadFavorites();
      else { this.favoriteIds.set(new Set()); this.scope.set('all'); }
    });
  }

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    this.query.set(params.get('q') ?? '');
    this.category.set((params.get('category') as RecipeCategory | null) ?? '');
    this.tag.set(params.get('tag') ?? '');
    const minutes = Number(params.get('minutes'));
    this.maxMinutes.set(Number.isFinite(minutes) && minutes > 0 ? minutes : null);
    const sort = params.get('sort') as RecipeSort | null;
    this.sort.set(sort && sortOptions.includes(sort) ? sort : 'newest');
    void this.loadRecipes();
  }

  setQuery(value: string): void { this.query.set(value); this.syncFilters(); }
  setCategory(value: RecipeCategory | ''): void { this.category.set(value); this.syncFilters(); }
  clearCategoryFilter(): void { this.setCategory(''); }
  setTag(value: string): void { this.tag.set(value); this.syncFilters(); }
  setSort(value: RecipeSort): void { this.sort.set(value); this.syncFilters(); }
  setMaxMinutes(value: number | string | null): void {
    const minutes = Number(value);
    this.maxMinutes.set(Number.isFinite(minutes) && minutes > 0 ? minutes : null);
    this.syncFilters();
  }

  clearFilters(): void {
    this.query.set('');
    this.category.set('');
    this.tag.set('');
    this.maxMinutes.set(null);
    this.sort.set('newest');
    this.syncFilters();
  }

  private syncFilters(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: this.currentParams(), replaceUrl: true });
  }

  async loadRecipes(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const page = await withTimeout(this.recipeService.listCatalog(), 15000);
      this.recipes.set(page.recipes);
      this.isPartial.set(page.isPartial);
      this.configured.set(this.recipeService.isConfigured);
      this.loading.set(false);
    } catch (error: unknown) {
      this.error.set(error instanceof Error ? error.message : 'Рецептите не могат да се заредят.');
    } finally {
      this.loading.set(false);
    }
  }

  private async loadFavorites(): Promise<void> {
    try {
      await withTimeout(this.auth.waitUntilReady(), 15000);
    } catch {
      return;
    }
    const user = this.auth.currentUser();
    if (!user || !this.auth.isAuthorized()) return;
    try {
      const ids = await withTimeout(this.favorites.list(user.uid), 15000);
      if (this.auth.currentUser()?.uid === user.uid && this.auth.isAuthorized()) this.favoriteIds.set(new Set(ids));
    } catch {
      this.error.set('Любимите рецепти не могат да се заредят. Опитайте отново.');
    }
  }

  isFavorite(id: string): boolean { return this.favoriteIds().has(id); }
  toggleFilters(): void { this.filtersExpanded.update((expanded) => !expanded); }
  async toggleFavorite(id: string, event: Event): Promise<void> {
    event.preventDefault(); event.stopPropagation();
    const uid = this.auth.currentUser()?.uid;
    if (!uid) return;
    const busy = new Set(this.favoriteBusy()); busy.add(id); this.favoriteBusy.set(busy);
    try {
      if (this.isFavorite(id)) { await this.favorites.remove(uid, id); const next = new Set(this.favoriteIds()); next.delete(id); this.favoriteIds.set(next); }
      else { await this.favorites.add(uid, id); this.favoriteIds.set(new Set(this.favoriteIds()).add(id)); }
    } catch { this.error.set('Любимите не могат да се обновят. Опитайте отново.'); }
    finally { const next = new Set(this.favoriteBusy()); next.delete(id); this.favoriteBusy.set(next); }
  }
}

async function withTimeout<T>(promise: Promise<T>, durationMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([promise, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Връзката отне твърде много време. Проверете връзката с интернет и опитайте отново.')), durationMs);
    })]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
