import { categoryLabels, categoryOptions } from '../domain/recipes/categories';
import { CategoryGridComponent } from '../features/recipes/category-grid.component';
import { RecipeCoverComponent } from '../features/recipes/recipe-cover.component';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Recipe, RecipeCategory } from '../domain/recipes/recipe.model';
import { RecipeService } from '../data-access/recipes/recipe.service';
import { RecipeSort, SearchService } from '../features/recipes/search.service';
import { AuthService } from '../core/auth/auth.service';
import { FavoriteService } from '../data-access/favorites/favorite.service';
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
  templateUrl: './index.page.html',
  styleUrl: './index.page.scss',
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

  readonly visibleCount = signal(12);

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      this.visibleCount.set(12);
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
