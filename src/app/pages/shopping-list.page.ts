import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShoppingItem, ShoppingListService } from '../features/shopping/shopping-list.service';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';

@Component({
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatCardModule, MatCheckboxModule],
  template: `
    <main class="page shopping-page">
      <a routerLink="/">← Начало</a>
      <header class="shopping-header">
        <div><p class="eyebrow">ЗА ПАЗАРУВАНЕ</p><h1>Списък</h1></div>
        <div class="actions">
          <button mat-stroked-button type="button" [disabled]="items().length === 0" (click)="copyList()">Копирай</button>
          <button mat-stroked-button type="button" [disabled]="!hasChecked()" (click)="list.removeChecked()">Премахни купените</button>
        </div>
      </header>
      @if (copied()) { <p class="copied" role="status">Списъкът е копиран.</p> }
      @if (groups().length === 0) {
        <p class="empty">Списъкът е празен. Отворете рецепта и изберете съставките за пазаруване.</p>
      } @else {
        @for (group of groups(); track group.recipeId) {
          <mat-card class="recipe-group">
            <mat-card-content>
            <h2>{{ group.recipeTitle }}</h2>
            <ul>
              @for (item of group.items; track item.id) {
                <li>
                  <mat-checkbox class="shopping-item-check" [checked]="item.checked" (change)="list.toggle(item.id)">
                    <span [class.done]="item.checked">{{ item.name }}</span><small>{{ item.amount }}</small>
                  </mat-checkbox>
                </li>
              }
            </ul>
            </mat-card-content>
          </mat-card>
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
      .recipe-group { margin: .75rem 0; }
      .recipe-group h2 { font-size: 1.15rem; }
      ul { list-style: none; padding: 0; }
      li { border-bottom: 1px solid var(--mat-sys-outline-variant); }
      .shopping-item-check { display: block; padding: .35rem 0; }
      .shopping-item-check small { margin-left: .75rem; }
      small { color: var(--mat-sys-on-surface-variant); }
      .done { text-decoration: line-through; color: var(--mat-sys-on-surface-variant); }
      .empty, .copied { padding: 1rem; border-radius: var(--mat-sys-corner-large); background: var(--mat-sys-secondary-container); color: var(--mat-sys-on-secondary-container); }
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
