import { render } from '../testing/render';
import { signal } from '@angular/core';
import { expect, it } from 'vitest';
import { AuthService } from '../core/auth/auth.service';
import { FavoriteState } from '../data-access/favorites/favorite-state';
import { RecipeService } from '../data-access/recipes/recipe.service';
import { mockRecipes } from '../features/recipes/mock-recipes.data';
import { RecipeDetailPage } from './recipe-detail.page';

it('shows Edit only to the current author and keeps favorites available', () => {
  const currentUser = signal({ uid: 'author' });
  const { fixture, instance, element } = render(RecipeDetailPage, [
    { provide: AuthService, useValue: { isAuthorized: () => true, currentUser } },
    { provide: RecipeService, useValue: {} },
    { provide: FavoriteState, useValue: { error: () => null, busy: () => false, ids: () => new Set() } },
  ]);
  fixture.detectChanges();
  instance.error.set(null);
  instance.recipe.set({ ...mockRecipes[0]!, authorUid: 'author' });
  fixture.detectChanges();
  const edit = () => element.querySelector('[aria-label="Редактирай"]');
  expect(edit()).not.toBeNull();
  currentUser.set({ uid: 'other' });
  fixture.detectChanges();
  expect(edit()).toBeNull();
  expect(element.querySelector('.heart')).not.toBeNull();
});
