import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShoppingItem, ShoppingListService } from '../features/shopping/shopping-list.service';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="page shopping-page">
      <a routerLink="/">← Начало</a>
      <header class="shopping-header">
        <div><p class="eyebrow">ЗА ПАЗАРУВАНЕ</p><h1>Списък</h1></div>
        <div class="actions">
          <button class="quiet-button" type="button" [disabled]="items().length === 0" (click)="copyList()">Копирай</button>
          <button class="quiet-button" type="button" [disabled]="!hasChecked()" (click)="list.removeChecked()">Премахни купените</button>
        </div>
      </header>
      @if (copied()) { <p class="copied" role="status">Списъкът е копиран.</p> }
      @if (groups().length === 0) {
        <p class="empty">Списъкът е празен. Отворете рецепта и изберете съставките за пазаруване.</p>
      } @else {
        @for (group of groups(); track group.recipeId) {
          <section class="recipe-group">
            <h2>{{ group.recipeTitle }}</h2>
            <ul>
              @for (item of group.items; track item.id) {
                <li>
                  <label><input type="checkbox" [checked]="item.checked" (change)="list.toggle(item.id)" />
                    <span [class.done]="item.checked">{{ item.name }}</span><small>{{ item.amount }}</small>
                  </label>
                </li>
              }
            </ul>
          </section>
        }
      }
    </main>
  `,
  styles: [
    `
      .shopping-page { max-width: 48rem; }
      .shopping-header { display: flex; justify-content: space-between; align-items: end; gap: 1rem; padding: 2rem 0 1rem; }
      h1 { margin: .25rem 0; }
      .actions { display: flex; flex-wrap: wrap; gap: .5rem; }
      .quiet-button { min-height: 44px; padding: .55rem .8rem; border: 1px solid #d5cabc; border-radius: .55rem; background: transparent; color: inherit; font: inherit; cursor: pointer; }
      .quiet-button:disabled { opacity: .5; cursor: default; }
      .recipe-group { border-top: 1px solid #e8dfd3; padding: 1rem 0; }
      .recipe-group h2 { font-size: 1.15rem; }
      ul { list-style: none; padding: 0; }
      li { border-bottom: 1px solid #eee7df; }
      li label { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: .7rem; min-height: 48px; }
      input { width: 1.2rem; height: 1.2rem; accent-color: #38533b; }
      small { color: #62594e; }
      .done { text-decoration: line-through; color: #777; }
      .empty, .copied { padding: 1rem; border-radius: .6rem; background: #f0e9dd; }
      @media (max-width: 520px) { .shopping-header { align-items: start; flex-direction: column; } }
    `,
  ],
})
export class ShoppingListPage {
  readonly list = inject(ShoppingListService);
  readonly copied = signal(false);
  readonly items = this.list.items;
  readonly hasChecked = computed(() => this.items().some((item) => item.checked));
  readonly groups = computed(() => {
    const grouped = new Map<string, { recipeId: string; recipeTitle: string; items: ShoppingItem[] }>();
    for (const item of this.items()) {
      const group = grouped.get(item.recipeId) ?? { recipeId: item.recipeId, recipeTitle: item.recipeTitle, items: [] };
      group.items.push(item);
      grouped.set(item.recipeId, group);
    }
    return [...grouped.values()];
  });

  async copyList(): Promise<void> {
    const text = this.items().map((item) => `${item.checked ? '[x]' : '[ ]'} ${item.name} ${item.amount}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(true);
    } catch {
      this.copied.set(false);
    }
  }
}
