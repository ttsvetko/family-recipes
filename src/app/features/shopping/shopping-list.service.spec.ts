import { beforeEach, describe, expect, it } from 'vitest';
import { ShoppingListService } from './shopping-list.service';

describe('ShoppingListService', () => {
  beforeEach(() => localStorage.clear());

  it('removes just one row and preserves checked rows on reload', () => {
    const list = new ShoppingListService();
    list.addManual('Лук', '1 кг');
    list.addManual('Лук', '2 бр.');
    list.toggle(list.items()[1]!.id);
    list.remove(list.items()[0]!.id);
    expect(new ShoppingListService().items()).toMatchObject([{ amount: '1 кг', checked: true }]);
  });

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

  it('keeps manual items separate from recipe ingredients after reload', () => {
    const list = new ShoppingListService();
    list.add('recipe-1', 'Супа', [{ name: 'Лук', amount: '1 бр.' }]);
    list.addManual(' Лук ', ' 1 кг ');
    list.addManual('Хляб');
    list.addManual('   ');
    const restored = new ShoppingListService();
    expect(restored.items()).toMatchObject([
      { recipeId: null, name: 'Хляб', amount: '', checked: false },
      { recipeId: null, name: 'Лук', amount: '1 кг' },
      { recipeId: 'recipe-1', name: 'Лук' },
    ]);
    restored.toggle(restored.items()[1]!.id);
    restored.removeChecked();
    expect(restored.items().map(item => item.amount)).toEqual(['', '1 бр.']);
  });

  it('does not add the same recipe ingredient twice', () => {
    const list = new ShoppingListService();
    const ingredients = [{ name: 'Лук', amount: '1 бр.' }];
    list.add('recipe-1', 'Супа', ingredients);
    list.add('recipe-1', 'Супа', ingredients);
    expect(list.items()).toHaveLength(1);
  });
});
