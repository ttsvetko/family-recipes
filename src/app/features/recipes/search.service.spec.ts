import { describe, expect, it } from 'vitest';
import { Recipe } from '../../domain/recipes/recipe.model';
import { SearchService } from './search.service';

const recipes: Recipe[] = [
  {
    id: 'soup',
    title: 'Боб чорба',
    normalizedTitle: 'боб чорба',
    category: 'soups',
    tags: ['традиционно'],
    prepMinutes: 10,
    cookMinutes: 40,
    baseServings: 4,
    ingredients: [{ id: 'bean', name: 'Боб', amount: 200, unit: 'г', scalable: true }],
    instructions: [],
    authorUid: 'member',
    createdAt: new Date('2024-01-01T00:00:00Z'),
    updatedAt: new Date('2024-01-01T00:00:00Z'),
    schemaVersion: 1,
  },
  {
    id: 'cake',
    title: 'Кекс',
    normalizedTitle: 'кекс',
    category: 'desserts',
    tags: ['сладко'],
    prepMinutes: 20,
    cookMinutes: 30,
    baseServings: 8,
    ingredients: [{ id: 'egg', name: 'Яйца', amount: 3, unit: 'бр.', scalable: true }],
    instructions: [],
    authorUid: 'member',
    createdAt: new Date('2024-02-01T00:00:00Z'),
    updatedAt: new Date('2024-02-01T00:00:00Z'),
    schemaVersion: 1,
  },
];

describe('SearchService', () => {
  const search = new SearchService();

  it('searches Bulgarian titles, ingredients and tags', () => {
    expect(search.searchLoadedRecipes(recipes, { query: 'БОБ' }).map((recipe) => recipe.id)).toEqual(['soup']);
    expect(search.searchLoadedRecipes(recipes, { query: 'СЛАДКО' }).map((recipe) => recipe.id)).toEqual(['cake']);
  });

  it('combines difficulty with category and keeps unrated recipes only without a level', () => {
    const easy: Recipe = { ...recipes[0]!, difficulty: 'Лесна' };
    const catalog = [easy, recipes[1]!];
    expect(search.searchLoadedRecipes(catalog, { difficulty: 'Лесна' })).toEqual([easy]);
    expect(search.searchLoadedRecipes(catalog, { difficulty: 'Лесна', category: 'desserts' })).toEqual([]);
    expect(search.searchLoadedRecipes(catalog, { difficulty: '' })).toHaveLength(2);
  });

  it('combines category, tag and total-time filters', () => {
    expect(search.searchLoadedRecipes(recipes, { category: 'soups', tag: 'традиционно', maxMinutes: 55 })).toHaveLength(1);
    expect(search.searchLoadedRecipes(recipes, { category: 'soups', maxMinutes: 40 })).toHaveLength(0);
  });

  it('matches the creator by UID even when authors share a name', () => {
    const catalog = recipes.map((recipe) => ({ ...recipe, authorName: 'Алекс', authorUid: recipe.id + '-author' }));
    expect(search.searchLoadedRecipes(catalog, { authorUid: 'cake-author' })).toEqual([catalog[1]]);
    expect(search.searchLoadedRecipes(catalog, { authorUid: 'cake-author', query: 'боб' })).toEqual([]);
    expect(search.searchLoadedRecipes(catalog, { authorUid: 'unknown' })).toEqual([]);
  });

  it('sorts titles using Bulgarian collation', () => {
    expect(search.searchLoadedRecipes(recipes, { sort: 'title-asc' }).map((recipe) => recipe.id)).toEqual(['soup', 'cake']);
  });
});
