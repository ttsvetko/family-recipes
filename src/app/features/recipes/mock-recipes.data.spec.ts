import { describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment.demo';
import { mockRecipes } from './mock-recipes.data';
import { recipeSchema } from '../../domain/recipes/recipe.model';

describe('isolated catalogue fixtures', () => {
  it('uses a demo project with no configured Firebase credentials', () => {
    expect(environment.useMockData).toBe(true);
    expect(environment.firebase.projectId).toBe('demo-family-recipes');
    expect(environment.firebase.apiKey).toBe('');
    expect(environment.firebase.appId).toBe('');
  });

  it('provides unique, valid recipes without remote images or real authors', () => {
    expect(mockRecipes.length).toBeGreaterThan(0);
    expect(new Set(mockRecipes.map((recipe) => recipe.id)).size).toBe(mockRecipes.length);
    for (const recipe of mockRecipes) {
      expect(recipeSchema.safeParse(recipe).success).toBe(true);
      expect(recipe.id).toMatch(/^mock-/);
      expect(recipe.authorUid).toBe('mock-home-cook');
      expect(recipe.imagePath).toBeUndefined();
    }
  });
});
