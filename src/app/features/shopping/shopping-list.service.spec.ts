import { beforeEach, describe, expect, it } from 'vitest';
import { ShoppingListService } from './shopping-list.service';

describe('ShoppingListService', () => {
  beforeEach(() => localStorage.clear());

  it('stores recipe ingredients locally and removes checked items', () => {
    const list = new ShoppingListService();
    list.add('recipe-1', 'Боб чорба', [
      { name: 'Боб', amount: '200 г' },
      { name: 'Морков', amount: '1 бр.' },
    ]);
    expect(list.items()).toHaveLength(2);

    list.toggle(list.items()[0]!.id);
    expect(JSON.parse(localStorage.getItem('family-recipes.shopping-list.v1') ?? '[]')).toHaveLength(2);
    list.removeChecked();
    expect(list.items().map((item) => item.name)).toEqual(['Морков']);
  });

  it('does not add the same recipe ingredient twice', () => {
    const list = new ShoppingListService();
    const ingredients = [{ name: 'Лук', amount: '1 бр.' }];
    list.add('recipe-1', 'Супа', ingredients);
    list.add('recipe-1', 'Супа', ingredients);
    expect(list.items()).toHaveLength(1);
  });
});
