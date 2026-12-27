import { CatalogHeader } from '../layouts/catalog-header';
import { NgTemplateOutlet } from '@angular/common';
import { categoryLabels, categoryOptions } from '../domain/recipes/categories';
import { RecipeCardComponent } from '../shared/recipes/recipe-card/recipe-card.component';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, Injectable, afterRenderEffect, effect, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Recipe, RecipeCategory, recipeSchema } from '../domain/recipes/recipe.model';
import { RecipeService, type RecipePage } from '../data-access/recipes/recipe.service';
import { RecipeSort, SearchService } from '../features/recipes/search.service';
import { RecipePermissionsService } from '../core/auth/recipe-permissions.service';
import { AuthService } from '../core/auth/auth.service';
import { FavoriteState } from '../data-access/favorites/favorite-state';
import { MatButtonModule } from '@angular/material/button';
import { MatChip, MatChipSet, MatChipRemove, MatChipLeadingIcon } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatSelect, MatOption } from '@angular/material/select';
import { environment } from '../../environments/environment';

const sortOptions: RecipeSort[] = ['newest', 'oldest', 'title-asc', 'title-desc'];

@Injectable({ providedIn: 'root' })
class CatalogReturn {
  point?: {url:string; id:string; count:number; y:number; uid?:string};
}

@Component({
  selector: 'app-catalog',
  standalone: true,
  imports: [NgTemplateOutlet, RecipeCardComponent, FormsModule, RouterLink, MatButtonModule, MatChip, MatChipSet, MatChipRemove, MatChipLeadingIcon, MatFormFieldModule, MatIconModule, MatInputModule, MatSelect, MatOption],
  templateUrl: './catalog.page.html',
  styleUrl: './catalog.page.scss',
})
export class CatalogPage implements OnInit {
  readonly header = inject(CatalogHeader);
  readonly demoMode = environment.useMockData;
  private readonly recipeService = inject(RecipeService);
  private readonly searchService = inject(SearchService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly permissions = inject(RecipePermissionsService);
  readonly auth = inject(AuthService);
  readonly favorites = inject(FavoriteState);
  readonly favoriteIds = this.favorites.ids;
  readonly scope: 'all'|'mine'|'favorites' = this.route.snapshot.data['scope'] ?? 'all';
  readonly filtersExpanded = signal(false);

  readonly categoryLabels = categoryLabels;
  readonly categories = categoryOptions;
  readonly recipes = signal<Recipe[]>([]);
  readonly loading = signal(true);
  readonly configured = signal(this.recipeService.isConfigured);
  readonly error = signal<string | null>(null);
  private page?: RecipePage;
  readonly skipped = signal(0);
  readonly isPartial = signal(false);
  readonly fetching = signal(false);
  readonly query = signal('');
  readonly category = signal<RecipeCategory | ''>('');
  readonly difficulties = recipeSchema.shape.difficulty.unwrap().options;
  readonly difficulty = signal<NonNullable<Recipe['difficulty']> | ''>('');
  private readonly requestedAuthor = signal('');
  readonly canFilterAuthor = computed(() => this.scope !== 'mine' && this.auth.isAuthorized());
  readonly author = computed(() => this.canFilterAuthor()
    ? this.auth.profiles().find(profile => profile.uid === this.requestedAuthor())
    : undefined);
  readonly tag = signal('');
  readonly maxMinutes = signal<number | null>(null);
  readonly sort = signal<RecipeSort>('newest');
  readonly currentParams = computed(() => ({
    scope: this.scope === 'all' ? null : this.scope,
    author: this.canFilterAuthor() ? this.requestedAuthor() || null : null,
    q: this.query() || null,
    category: this.category() || null,
    difficulty: this.difficulty() || null,
    tag: this.tag() || null,
    minutes: this.maxMinutes()?.toString() ?? null,
    sort: this.sort() === 'newest' ? null : this.sort(),
  }));
  readonly collection = computed(() => {
    const recipes = this.recipes();
    if (this.scope === 'all') return recipes;
    const uid = this.auth.isAuthorized() ? this.auth.currentUser()?.uid : undefined;
    if (!uid) return [];
    if (this.scope === 'mine') return recipes.filter(recipe => recipe.authorUid === uid);
    const ids = this.favoriteIds();
    return recipes.filter(recipe => ids.has(recipe.id));
  });

  readonly results = computed(() => this.searchService.searchLoadedRecipes(this.collection(), {
    authorUid: this.author()?.uid,
    query: this.query(), category: this.category(), difficulty: this.difficulty(),
    tag: this.tag(), maxMinutes: this.maxMinutes(), sort: this.sort(),
  }));

  readonly visibleCount = signal(12);

  private readonly context = inject(CatalogReturn);

  remember(id:string) {
    this.context.point = {url:this.router.url, id, count:this.visibleCount(), y:window.scrollY, uid:this.auth.currentUser()?.uid};
  }

  readonly needsMore = computed(() => this.isPartial() && (this.scope === 'all' || this.auth.isAuthorized()) && (
    this.sort() !== 'newest' || this.results().length < Math.max(this.visibleCount(), this.context.point?.count ?? 0)
  ));

  constructor() {
    effect(() => {
      if (this.fetching() || this.error() || !this.needsMore()) return;
      if (this.scope !== 'all' && !this.auth.isAuthorized()) return;
      if (this.scope === 'favorites' && !this.favorites.ready()) return;
      void this.loadRecipes();
    });
    afterRenderEffect(() => {
      const point = this.context.point;
      if (!point || this.loading() || this.needsMore() || (this.scope !== 'all' && !this.favorites.ready())) return;
      if (point.url !== this.router.url || point.uid !== this.auth.currentUser()?.uid) {
        this.context.point = undefined;
        return;
      }
      if (this.visibleCount() < point.count) {
        this.visibleCount.set(point.count);
        return;
      }
      this.context.point = undefined;
      const link = document.querySelector<HTMLElement>('[data-recipe="'+CSS.escape(point.id)+'"]');
      if (link) {
        window.scrollTo(0,point.y);
        link.focus({preventScroll:true});
      }
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      this.visibleCount.set(12);
      this.requestedAuthor.set(params.get('author') ?? '');
      this.query.set(params.get('q') ?? '');
      this.category.set(this.categories.find(option => option.value === params.get('category'))?.value ?? '');
      this.difficulty.set(this.difficulties.find(value => value === params.get('difficulty')) ?? '');
      this.tag.set(params.get('tag') ?? '');
      const minutes = Number(params.get('minutes'));
      this.maxMinutes.set(Number.isFinite(minutes) && minutes > 0 ? minutes : null);
      const sort = params.get('sort') as RecipeSort | null;
      this.sort.set(sort && sortOptions.includes(sort) ? sort : 'newest');
    });

  }

  ngOnInit(): void {
    void this.loadRecipes();
  }

  setAuthor(uid: string): void { this.requestedAuthor.set(uid); this.syncFilters(); }
  setQuery(value: string): void { this.query.set(value); this.syncFilters(); }
  setCategory(value: RecipeCategory | ''): void { this.category.set(value); this.syncFilters(); }
  clearCategoryFilter(): void { this.setCategory(''); }
  setDifficulty(value: NonNullable<Recipe['difficulty']> | ''): void { this.difficulty.set(value); this.syncFilters(); }
  setTag(value: string): void { this.tag.set(value); this.syncFilters(); }
  setSort(value: RecipeSort): void { this.sort.set(value); this.syncFilters(); }
  setMaxMinutes(value: number | string | null): void {
    const minutes = Number(value);
    this.maxMinutes.set(Number.isFinite(minutes) && minutes > 0 ? minutes : null);
    this.syncFilters();
  }

  clearFilters(): void {
    this.requestedAuthor.set('');
    this.query.set('');
    this.category.set('');
    this.difficulty.set('');
    this.tag.set('');
    this.maxMinutes.set(null);
    this.sort.set('newest');
    this.syncFilters();
  }

  private syncFilters(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: this.currentParams(), replaceUrl: true });
  }

  async loadRecipes(): Promise<void> {
    this.fetching.set(true);
    this.error.set(null);
    try {
      const page = await withTimeout(this.recipeService.listCatalog(this.page), 15000);
      this.page = page;
      this.skipped.set(page.skipped ?? 0);
      this.recipes.set(page.recipes);
      this.isPartial.set(!!page.cursor);
      this.configured.set(this.recipeService.isConfigured);
    } catch (error: unknown) {
      this.error.set(error instanceof Error ? error.message : 'Рецептите не могат да се заредят.');
    } finally {
      this.fetching.set(false);
      this.loading.set(false);
    }
  }

  isFavorite(id: string): boolean { return this.favoriteIds().has(id); }
  toggleFilters(): void { this.filtersExpanded.update((expanded) => !expanded); }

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
