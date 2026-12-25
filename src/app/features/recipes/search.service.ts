import { Injectable } from '@angular/core';
import { Recipe } from '../../domain/recipes/recipe.model';
import { normalizeSearchText } from '../../domain/recipes/recipe.model';

export type RecipeSort = 'newest' | 'oldest' | 'title-asc' | 'title-desc';

export interface RecipeFilters {
  authorUid?: string;
  query?: string;
  category?: Recipe['category'] | '';
  difficulty?: Recipe['difficulty'] | '';
  tag?: string;
  maxMinutes?: number | null;
  sort?: RecipeSort;
}

@Injectable({ providedIn: 'root' })
export class SearchService {
  searchLoadedRecipes(recipes: readonly Recipe[], filters: RecipeFilters = {}): Recipe[] {
    const queryText = normalizeSearchText(filters.query ?? '');
    const tag = normalizeSearchText(filters.tag ?? '');

    const result = recipes.filter((recipe) => {
      if (filters.authorUid && recipe.authorUid !== filters.authorUid) return false;
      if (filters.category && recipe.category !== filters.category) return false;
      if (filters.difficulty && recipe.difficulty !== filters.difficulty) return false;
      if (tag && !recipe.tags.some((item) => normalizeSearchText(item) === tag)) return false;
      if (filters.maxMinutes) {
        const totalMinutes = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0);
        if (totalMinutes > filters.maxMinutes) return false;
      }
      if (!queryText) return true;

      const searchableFields = [
        recipe.title,
        recipe.description ?? '',
        ...recipe.ingredients.map((ingredient) => ingredient.name),
        ...recipe.tags,
      ];
      return searchableFields.some((field) => normalizeSearchText(field).includes(queryText));
    });

    const sort = filters.sort ?? 'newest';
    return result.sort((left, right) => {
      if (sort === 'title-asc') return left.normalizedTitle.localeCompare(right.normalizedTitle, 'bg');
      if (sort === 'title-desc') return right.normalizedTitle.localeCompare(left.normalizedTitle, 'bg');
      const leftTime = timestampMillis(left.createdAt);
      const rightTime = timestampMillis(right.createdAt);
      return sort === 'oldest' ? leftTime - rightTime : rightTime - leftTime;
    });
  }
}

function timestampMillis(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'object' && value !== null && 'toMillis' in value) {
    const toMillis = value.toMillis;
    if (typeof toMillis === 'function') return toMillis.call(value) as number;
  }
  return 0;
}
