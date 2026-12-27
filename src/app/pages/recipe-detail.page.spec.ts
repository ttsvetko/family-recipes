import { render } from '../testing/render';
import { signal } from '@angular/core';
import { expect, it, vi } from 'vitest';
import { AuthService } from '../core/auth/auth.service';
import { FavoriteState } from '../data-access/favorites/favorite-state';
import { RecipeService } from '../data-access/recipes/recipe.service';
import { mockRecipes } from '../features/recipes/mock-recipes.data';
import { RecipeDetailPage } from './recipe-detail.page';

it('shows Edit to the author and admins and keeps favorites available', async () => {
  const transferAuthor = vi.fn();
  const profiles = signal([{uid: 'author', name: 'Семейна кухня', email: 'a@example.com'}, {uid: 'iva', name: 'Ива', email: 'iva@example.com'}]);
  const currentUser = signal({ uid: 'author' });
  const { fixture, instance, element } = render(RecipeDetailPage, [
    { provide: AuthService, useValue: { isAuthorized: () => true, adminUid: () => 'admin', currentUser, profiles, refreshProfiles: vi.fn() } },
    { provide: RecipeService, useValue: { transferAuthor } },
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
  expect(element.textContent).toContain('Автор: Семейна кухня');
  expect(element.textContent).not.toContain('Смени автора');
  currentUser.set({ uid: '' });
  fixture.detectChanges();
  expect(element.textContent).not.toContain('Семейна кухня');
  currentUser.set({ uid: 'admin' });
  fixture.detectChanges();
  expect(edit()).not.toBeNull();
  expect(element.textContent).toContain('Автор: Семейна кухня');
  instance.recipe.set({ ...mockRecipes[0]!, authorUid: 'private-uid' });
  fixture.detectChanges();
  expect(element.textContent).toContain('Неизвестен автор');
  expect(element.textContent).not.toContain('private-uid');
  await instance.chooseAuthor();
  fixture.detectChanges();
  expect(element.querySelector('select')?.textContent).toContain('Ива');
  await instance.changeAuthor('iva');
  fixture.detectChanges();
  expect(transferAuthor).toHaveBeenCalledWith(mockRecipes[0]!.id, 'iva');
  expect(element.textContent).toContain('Автор: Ива');
});
