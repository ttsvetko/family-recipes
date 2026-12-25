import { Injectable, signal } from '@angular/core';
import { z } from 'zod';

const shoppingItemSchema = z.object({
  id: z.string().min(1),
  recipeId: z.string().min(1).nullable(),
  recipeTitle: z.string().min(1),
  name: z.string().min(1),
  amount: z.string(),
  checked: z.boolean(),
});

export type ShoppingItem = z.infer<typeof shoppingItemSchema>;

@Injectable({ providedIn: 'root' })
export class ShoppingListService {
  private readonly storageKey = 'family-recipes.shopping-list.v1';
  readonly warning = signal('');
  private unreadable = false;
  readonly items = signal<ShoppingItem[]>(this.load());

  add(recipeId: string, recipeTitle: string, ingredients: Array<Pick<ShoppingItem, 'name' | 'amount'>>): void {
    const existing = new Set(this.items().filter(item => item.recipeId === recipeId).map(item => item.name.toLocaleLowerCase('bg')));
    const added = ingredients
      .filter((ingredient) => !existing.has(ingredient.name.toLocaleLowerCase('bg')))
      .map((ingredient) => ({
        id: this.createId(), recipeId, recipeTitle, name: ingredient.name, amount: ingredient.amount, checked: false,
      }));
    this.commit([...this.items(), ...added]);
  }

  addManual(name: string, amount = ''): void {
    if (!name.trim()) return;
    this.commit([{
      id: this.createId(), recipeId: null, recipeTitle: 'Други покупки',
      name: name.trim(), amount: amount.trim(), checked: false,
    }, ...this.items()]);
  }

  toggle(id: string): void {
    this.commit(this.items().map((item) => item.id === id ? { ...item, checked: !item.checked } : item));
  }

  remove(id: string): void {
    this.commit(this.items().filter(item => item.id !== id));
  }

  removeChecked(): void {
    this.commit(this.items().filter((item) => !item.checked));
  }

  clear(): void {
    this.commit([]);
  }

  private load(): ShoppingItem[] {

    try {
      const raw: unknown = JSON.parse(localStorage.getItem(this.storageKey) ?? '[]');
      const parsed = z.array(shoppingItemSchema).safeParse(raw);
      if (parsed.success) return parsed.data;
      this.unreadable = true;
      this.warning.set('Запазеният списък е нечетим. Промените остават само тук.');
      return [];
    } catch {
      this.unreadable = true;
      this.warning.set('Списъкът е достъпен само за тази сесия.');
      return [];
    }
  }

  private commit(items: ShoppingItem[]): void {
    this.items.set(items);
    if (this.unreadable) return;
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(items));
      this.warning.set('');
    } catch { this.warning.set('Промените не са запазени на устройството.'); }
  }

  private createId(): string {
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}
