import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Recipe, RecipeCategory } from '../features/recipes/recipe.model';
import { RecipeService } from '../features/recipes/recipe.service';
import { RecipeSort, SearchService } from '../features/recipes/search.service';
import { NetworkStatusService } from '../core/network/network-status.service';
import { AuthService } from '../core/auth/auth.service';
import { FavoriteService } from '../features/recipes/favorite.service';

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
  imports: [FormsModule, RouterLink],
  template: `
    <main class="page">
      <header>
        <a routerLink="/" class="brand">Рецепти</a>
        <nav><a routerLink="/shopping">Списък</a><a routerLink="/login">Вход</a></nav>
      </header>
      <section class="catalog" aria-labelledby="catalog-title">
        <div class="catalog-heading">
          <h1 id="catalog-title">Рецепти</h1>
          <button class="button" type="button" routerLink="/new" [disabled]="!network.isOnline()">Нова рецепта</button>
        </div>
        <div class="view-switch" role="group" aria-label="Показване на рецепти">
          <button type="button" [class.active]="!favoritesOnly()" (click)="showFavorites(false)">Всички</button>
          <button type="button" [class.active]="favoritesOnly()" [disabled]="!auth.isAuthorized()" (click)="showFavorites(true)" [attr.aria-pressed]="favoritesOnly()">♡ Любими</button>
          @if (!auth.isAuthorized()) { <a class="login-hint" routerLink="/login">Влезте, за да запазвате любими</a> }
        </div>
        <div class="filters" aria-label="Филтри на каталога">
          <label>Търсене<input type="search" [ngModel]="query()" (ngModelChange)="setQuery($event)" placeholder="Рецепта, съставка…" /></label>
          <label>Категория
            <select [ngModel]="category()" (ngModelChange)="setCategory($event)">
              <option value="">Всички</option>
              @for (option of categories; track option.value) { <option [value]="option.value">{{ option.label }}</option> }
            </select>
          </label>
          <label>Таг<input type="search" [ngModel]="tag()" (ngModelChange)="setTag($event)" placeholder="например постно" /></label>
          <label>До (минути)<input type="number" min="1" [ngModel]="maxMinutes()" (ngModelChange)="setMaxMinutes($event)" /></label>
          <label>Подреждане
            <select [ngModel]="sort()" (ngModelChange)="setSort($event)">
              <option value="newest">Най-нови</option><option value="oldest">Най-стари</option>
              <option value="title-asc">Име А–Я</option><option value="title-desc">Име Я–А</option>
            </select>
          </label>
          <button type="button" class="clear-button" (click)="clearFilters()">Изчисти</button>
        </div>
        @if (loading()) { <p class="catalog-message" role="status">Зареждане на рецепти…</p> }
        @if (error(); as message) { <p class="catalog-message error" role="alert">{{ message }}</p> }
        @if (!loading() && !error()) {
          @if (!configured()) {
            <p class="catalog-message">Каталогът ще се покаже след настройка на Firebase.</p>
          } @else if (results().length === 0) {
            <p class="catalog-message">Няма рецепти за тези филтри.</p>
          } @else {
            <p class="result-count">{{ results().length }} рецепти</p>
            @if (isPartial()) { <p class="catalog-message">Показани са първите 500 рецепти. Стеснете търсенето с филтрите.</p> }
            <div class="recipe-grid">
              @for (recipe of results(); track recipe.id) {
                <article class="recipe-card">
                <a class="recipe-link" [routerLink]="['/recipes', recipe.id]" [queryParams]="currentParams()">
                  <div class="recipe-image" aria-hidden="true">{{ categoryEmoji[recipe.category] }}</div>
                  <div class="recipe-card-content">
                    <span class="category-label">{{ categoryLabels[recipe.category] }}</span>
                    <h3>{{ recipe.title }}</h3>
                    @if (recipe.description) { <p>{{ recipe.description }}</p> }
                    @if (recipe.prepMinutes || recipe.cookMinutes) {
                      <span class="recipe-time">{{ (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0) }} мин.</span>
                    }
                  </div>
                </a>
                <button class="heart" type="button" [disabled]="!auth.isAuthorized() || favoriteBusy().has(recipe.id)" (click)="toggleFavorite(recipe.id, $event)" [attr.aria-pressed]="isFavorite(recipe.id)" [attr.aria-label]="isFavorite(recipe.id) ? 'Премахни от любими' : 'Добави в любими'">{{ isFavorite(recipe.id) ? '♥' : '♡' }}</button>
                </article>
              }
            </div>
          }
        }
      </section>
    </main>
  `,
  styles: [
    `
      :host { display: block; min-height: 100dvh; background: #fffaf3; }
      header, nav, .catalog-heading { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
      header { position: sticky; top: 0; z-index: 2; padding: .8rem max(1rem, calc((100% - 72rem) / 2)); background: #fffaf3ee; border-bottom: 1px solid #e8dfd3; backdrop-filter: blur(12px); }
      .brand { font-size: 1.25rem; font-weight: 800; text-decoration: none; }
      nav { gap: 1.25rem; }
      nav a { text-decoration: none; }
      .catalog { width: min(100% - 2rem, 72rem); margin: 0 auto; padding: 1.25rem 0 5rem; }
      .catalog h1 { font-size: clamp(1.6rem, 4vw, 2.25rem); margin: 0; }
      .catalog-heading button { border: 0; font: inherit; cursor: pointer; }
      .catalog-heading button:disabled { opacity: .55; cursor: not-allowed; }
      .filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr)); gap: .75rem; align-items: end; margin: 1rem 0 1.5rem; }
      label { display: grid; gap: .35rem; font-size: .88rem; font-weight: 650; }
      input, select { width: 100%; min-height: 46px; border: 1px solid #d5cabc; border-radius: .55rem; background: white; color: inherit; padding: .65rem .7rem; font: inherit; }
      .clear-button { min-height: 46px; border: 1px solid #d5cabc; border-radius: .55rem; background: transparent; padding: .65rem .8rem; font: inherit; cursor: pointer; }
      .result-count { color: #62594e; font-size: .9rem; }
      .recipe-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr)); gap: 1rem; }
      .recipe-card { display: block; overflow: hidden; border: 1px solid #e8dfd3; border-radius: .85rem; background: white; text-decoration: none; }
      .recipe-card:hover { border-color: #9c805e; }
      .recipe-card { position: relative; }
      .recipe-link { display: block; color: inherit; text-decoration: none; }
      .heart { position: absolute; top: .65rem; right: .65rem; width: 44px; height: 44px; border: 0; border-radius: 50%; background: white; color: #a32643; box-shadow: 0 1px 5px #0002; font-size: 1.7rem; cursor: pointer; }
      .view-switch { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin: .9rem 0 1rem; }
      .view-switch button { min-height: 44px; border: 1px solid #d5cabc; border-radius: 999px; padding: .55rem 1rem; background: white; color: inherit; font: inherit; cursor: pointer; }
      .view-switch button.active { background: #543c2b; color: white; border-color: #543c2b; }
      .login-hint { font-size: .85rem; }
      .recipe-image { display: grid; min-height: 8rem; place-items: center; background: #efe7db; font-size: 3rem; }
      .recipe-card-content { padding: 1rem; }
      .category-label, .recipe-time { color: #76552e; font-size: .8rem; font-weight: 700; }
      .recipe-card h3 { margin: .4rem 0; font-size: 1.2rem; }
      .recipe-card p { margin: .35rem 0 .75rem; color: #62594e; }
      .catalog-message { padding: 1.25rem; border-radius: .65rem; background: #f0e9dd; }
      .catalog-message.error { background: #fff0ed; color: #a32620; }
      @media (max-width: 600px) { .catalog { width: calc(100% - 1.25rem); padding-top: .9rem; } header { padding-inline: .75rem; } nav { gap: .8rem; } .filters { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; } .filters label:first-child { grid-column: 1 / -1; } .recipe-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; } .recipe-image { min-height: 6rem; font-size: 2.4rem; } .recipe-card-content { padding: .7rem; } .recipe-card h3 { font-size: 1rem; } .recipe-card p { font-size: .88rem; } .heart { top: .4rem; right: .4rem; width: 42px; height: 42px; } .catalog-heading .button { min-height: 44px; padding: .55rem .7rem; } }
      @media (max-width: 360px) { .recipe-grid { grid-template-columns: 1fr; } }
    `,
  ],
})
export class IndexPage implements OnInit {
  private readonly recipeService = inject(RecipeService);
  private readonly searchService = inject(SearchService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly network = inject(NetworkStatusService);
  readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoriteService);
  readonly favoriteIds = signal<Set<string>>(new Set());
  readonly favoriteBusy = signal<Set<string>>(new Set());
  readonly favoritesOnly = signal(false);

  readonly categoryLabels = categoryLabels;
  readonly categoryEmoji: Record<RecipeCategory, string> = {
    soups: '🍲', main: '🍽️', salads: '🥗', desserts: '🍰', pastries: '🥐',
    'side-dishes': '🥔', sauces: '🥣', other: '🍴',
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
    const matches = this.searchService.searchLoadedRecipes(this.recipes(), {
      query: this.query(), category: this.category(), tag: this.tag(), maxMinutes: this.maxMinutes(), sort: this.sort(),
    });
    return this.favoritesOnly() ? matches.filter((recipe) => this.favoriteIds().has(recipe.id)) : matches;
  });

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

  private async loadRecipes(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      await this.auth.waitUntilReady();
      const page = await this.recipeService.listCatalog();
      this.recipes.set(page.recipes);
      const user = this.auth.currentUser();
      if (user && this.auth.isAuthorized()) this.favoriteIds.set(new Set(await this.favorites.list(user.uid)));
      this.isPartial.set(page.isPartial);
      this.configured.set(this.recipeService.isConfigured);
    } catch (error: unknown) {
      this.error.set(error instanceof Error ? error.message : 'Рецептите не могат да се заредят.');
    } finally {
      this.loading.set(false);
    }
  }

  isFavorite(id: string): boolean { return this.favoriteIds().has(id); }
  showFavorites(value: boolean): void { this.favoritesOnly.set(value); }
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
