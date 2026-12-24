import { categoryLabels, categoryOptions } from '../features/recipes/categories';
import { CategoryGridComponent } from '../features/recipes/category-grid.component';
import { RecipeCoverComponent } from '../features/recipes/recipe-cover.component';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Recipe, RecipeCategory } from '../features/recipes/recipe.model';
import { RecipeService } from '../features/recipes/recipe.service';
import { RecipeSort, SearchService } from '../features/recipes/search.service';
import { AuthService } from '../core/auth/auth.service';
import { FavoriteService } from '../features/recipes/favorite.service';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChip, MatChipSet, MatChipRemove, MatChipLeadingIcon } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatSelect, MatOption } from '@angular/material/select';
import { environment } from '../../environments/environment';

const sortOptions: RecipeSort[] = ['newest', 'oldest', 'title-asc', 'title-desc'];

@Component({
  standalone: true,
  imports: [CategoryGridComponent, RecipeCoverComponent, FormsModule, RouterLink, MatButtonModule, MatCardModule, MatChip, MatChipSet, MatChipRemove, MatChipLeadingIcon, MatFormFieldModule, MatIconModule, MatInputModule, MatSelect, MatOption],
  template: `
    <main class="page">
      @if (demoMode) { <p class="demo-notice" role="status">Демо режим · примерни рецепти; промените не се записват във Firebase.</p> }
      <section class="catalog" aria-label="Каталог с рецепти">
        <h1>{{ scope === 'favorites' ? 'Любими рецепти' : scope === 'mine' ? 'Моите рецепти' : 'Какво ще готвим днес?' }}</h1>
        <div class="search-row">
          <mat-form-field class="search-field" appearance="outline" subscriptSizing="dynamic">
            <mat-label>Търсене</mat-label>
            <mat-icon matIconPrefix fontSet="material-symbols-outlined" aria-hidden="true">search</mat-icon>
            <input matInput type="search" aria-label="Търсене на рецепта или съставка" placeholder="Рецепта или съставка" [ngModel]="query()" (ngModelChange)="setQuery($event)" />
          </mat-form-field>
          <button mat-stroked-button type="button" (click)="toggleFilters()" [attr.aria-expanded]="filtersExpanded()" aria-controls="catalog-filters"><mat-icon fontSet="material-symbols-outlined">tune</mat-icon>Филтри</button>
        </div>
        @defer (when filtersExpanded()) {
          @if (filtersExpanded()) {
            <div id="catalog-filters" class="filters" aria-label="Допълнителни филтри" role="group">
              <mat-form-field appearance="outline"><mat-label>Категория</mat-label><mat-select [ngModel]="category()" (ngModelChange)="setCategory($event)"><mat-option value="">Всички</mat-option>@for (option of categories; track option.value) { <mat-option [value]="option.value">{{ option.label }}</mat-option> }</mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Таг</mat-label><input matInput type="search" [ngModel]="tag()" (ngModelChange)="setTag($event)" placeholder="например постно" /></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>До (минути)</mat-label><input matInput type="number" min="1" [ngModel]="maxMinutes()" (ngModelChange)="setMaxMinutes($event)" /></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Подреждане</mat-label><mat-select [ngModel]="sort()" (ngModelChange)="setSort($event)"><mat-option value="newest">Най-нови</mat-option><mat-option value="oldest">Най-стари</mat-option><mat-option value="title-asc">Име А–Я</mat-option><mat-option value="title-desc">Име Я–А</mat-option></mat-select></mat-form-field>
              <button mat-button type="button" (click)="clearFilters()">Изчисти</button>
            </div>
          }
        } @error { <p role="alert">Филтърът не се зареди. Презаредете страницата.</p> }
        @defer (when category()) {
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
        } @error { <p role="alert">Филтърът не се зареди. Презаредете страницата.</p> }
        @if (scope === 'all' && !query() && !category() && !tag() && !maxMinutes() && !filtersExpanded()) {
          <div class="section-title"><h2>Категории</h2><a mat-button routerLink="/categories">Виж всички</a></div>
          <app-category-grid />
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
                  @if (auth.isAuthorized()) { <a mat-flat-button routerLink="/new">Добави първата рецепта</a> }
                } @else {
                  <h2>Няма намерени рецепти</h2>
                  <p>Опитайте с друго търсене или изчистете филтрите.</p>
                  <button mat-stroked-button type="button" (click)="clearFilters()">Изчисти филтрите</button>
                }
              </mat-card-content>
            </mat-card>
          } @else {
            <h2>{{ sort() === 'newest' && !query() && !category() && !tag() && !maxMinutes() ? 'Последно добавени' : 'Резултати' }} ({{results().length}})</h2>
            @if (isPartial()) { <p class="catalog-message">Показани са първите 500 рецепти. Стеснете търсенето с филтрите.</p> }
            <div class="recipe-grid">
              @for (recipe of results(); track recipe.id) {
                <mat-card class="recipe-card">
                  <a class="recipe-link" [routerLink]="['/recipes', recipe.id]" [queryParams]="currentParams()">
                    <div class="thumbnail" #thumbnail>
                      @defer (on viewport(thumbnail)) {
                        <app-recipe-cover [category]="recipe.category" [path]="recipe.imagePath" [alt]="recipe.imageAlt || ''"/>
                      }
                    </div>
                    <mat-card-content class="recipe-card-content">
                      <h3>{{ recipe.title }}</h3>
                      @if (recipe.description) { <p>{{ recipe.description }}</p> }
                      <mat-chip-set aria-label="Категория и трудност">
                        <mat-chip>{{ categoryLabels[recipe.category] }}</mat-chip>
                        @if (recipe.difficulty) { <mat-chip>{{ recipe.difficulty }}</mat-chip> }
                      </mat-chip-set>
                      @if (recipe.prepMinutes || recipe.cookMinutes || recipe.baseServings) {
                        <div class="meta">
                          @if (recipe.prepMinutes || recipe.cookMinutes) { <span>{{ (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0) }} мин.</span> }
                          @if (recipe.baseServings) { <span>{{ recipe.baseServings }} порции</span> }
                        </div>
                      }
                    </mat-card-content>
                  </a>
                  @if (auth.isAuthenticated() && auth.isAuthorized()) {
                    <button mat-icon-button class="heart" type="button" [disabled]="favoriteBusy().has(recipe.id)"
                      (click)="toggleFavorite(recipe.id, $event)" [attr.aria-pressed]="isFavorite(recipe.id)"
                      [attr.aria-label]="isFavorite(recipe.id) ? 'Премахни от любими' : 'Добави в любими'">
                      <mat-icon fontSet="material-symbols-outlined">favorite</mat-icon>
                    </button>
                  }
                </mat-card>
              }
            </div>
          }
        }
      </section>
    </main>
  `,
  styles: [
    `
      :host { display: block; min-height: calc(100dvh - 64px); background: var(--mat-sys-background); }
      .page { padding-top: 0; }
      .catalog { width: min(100% - 2rem, 72rem); margin: 0 auto; padding: 1.25rem 0 2rem; }
      .search-row, .section-title, .meta { display:flex; align-items:center; justify-content:space-between; gap:.5rem; flex-wrap:wrap; }
      .search-field { flex:1; min-width:10rem; }
      .filters { display:grid; gap:1rem; margin-block:1rem; grid-template-columns: repeat(auto-fill,minmax(min(100%,16rem),1fr)); }
      .recipe-grid {
        display:grid;
        grid-template-columns:repeat(auto-fill, minmax(min(100%, 24rem), 1fr));
        gap:.75rem;
        margin-block:1rem;
      }
      .recipe-card { position:relative; overflow:hidden; }
      .recipe-link {
        flex:1;
        display:grid;
        grid-template-columns:clamp(5.25rem, 29%, 9rem) minmax(0, 1fr);
        color:inherit;
        text-decoration:none;
      }
      .recipe-link:focus-visible { outline:2px solid var(--mat-sys-primary); outline-offset:-2px; }
      .thumbnail { position:relative; overflow:hidden; min-height:6.5rem; background:var(--mat-sys-surface-container); }
      .thumbnail app-recipe-cover { position:absolute; inset:0; aspect-ratio:auto; }
      .recipe-card-content { display:grid; grid-template-columns:minmax(0,1fr); align-content:center; gap:.3rem; padding:.75rem; min-width:0; }
      h3 { font:var(--mat-sys-title-medium); font-weight:700; margin:0; }
      .recipe-card:has(.heart) h3 { padding-inline-end:2rem; }
      .recipe-card p {
        margin:0;
        white-space:nowrap;
        overflow:hidden;
        text-overflow:ellipsis;
        font:var(--mat-sys-body-medium);
        color:var(--mat-sys-on-surface-variant);
      }
      .meta { justify-content:start; gap:.25rem .75rem; color:var(--mat-sys-on-surface-variant); font:var(--mat-sys-body-small); }
      .heart { position:absolute; top:.25rem; right:.25rem; }
      .catalog-message { padding: 1.25rem; border-radius: var(--mat-sys-corner-large); background: var(--mat-sys-secondary-container); color: var(--mat-sys-on-secondary-container); }
      .demo-notice { margin: 0; padding: .65rem 1rem; text-align: center; background: var(--mat-sys-tertiary-container); color: var(--mat-sys-on-tertiary-container); font-size: .9rem; }
      .catalog-message.error { background: var(--mat-sys-error-container); color: var(--mat-sys-on-error-container); }
      .empty-catalog { margin-block: 1.5rem; text-align: center; }
      .empty-catalog mat-card-content { padding: 2rem 1rem; }
      .empty-catalog h2 { font-size: 1.35rem; font-weight: 700; margin: .75rem 0 .5rem; }
      .empty-catalog p { margin: 0 0 1rem; color: var(--mat-sys-on-surface-variant); }
      .empty-illustration { display: block; width: min(100%, 12rem); height: auto; margin: 0 auto; border-radius: var(--mat-sys-corner-large); }
    `,
  ],
})
export class IndexPage implements OnInit {
  readonly demoMode = environment.useMockData;
  private readonly recipeService = inject(RecipeService);
  private readonly searchService = inject(SearchService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoriteService);
  readonly favoriteIds = signal<Set<string>>(new Set());
  readonly favoriteBusy = signal<Set<string>>(new Set());
  readonly scope = this.route.snapshot.routeConfig?.path === 'favorites' ? 'favorites' : this.route.snapshot.routeConfig?.path === 'mine' ? 'mine' : 'all';
  readonly filtersExpanded = signal(false);

  readonly categoryLabels = categoryLabels;
  readonly categories = categoryOptions;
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
    scope: this.scope === 'all' ? null : this.scope,
    q: this.query() || null,
    category: this.category() || null,
    tag: this.tag() || null,
    minutes: this.maxMinutes()?.toString() ?? null,
    sort: this.sort() === 'newest' ? null : this.sort(),
  }));
  readonly results = computed(() => {
    const uid = this.auth.isAuthorized() ? this.auth.currentUser()?.uid : undefined;
    if (!uid && this.scope !== 'all') return [];
    const matches = this.searchService.searchLoadedRecipes(this.recipes(), {
      authorUid: this.scope === 'mine' ? uid : undefined,
      query: this.query(), category: this.category(), tag: this.tag(), maxMinutes: this.maxMinutes(), sort: this.sort(),
    });
    return this.scope === 'favorites' && uid ? matches.filter((recipe) => this.favoriteIds().has(recipe.id)) : matches;
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      this.query.set(params.get('q') ?? '');
      this.category.set(this.categories.find(option => option.value === params.get('category'))?.value ?? '');
      this.tag.set(params.get('tag') ?? '');
      const minutes = Number(params.get('minutes'));
      this.maxMinutes.set(Number.isFinite(minutes) && minutes > 0 ? minutes : null);
      const sort = params.get('sort') as RecipeSort | null;
      this.sort.set(sort && sortOptions.includes(sort) ? sort : 'newest');
    });
    effect(() => {
      const user = this.auth.currentUser();
      if (user && this.auth.isAuthorized()) void this.loadFavorites();
      else { this.favoriteIds.set(new Set());  }
    });
  }

  ngOnInit(): void {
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
