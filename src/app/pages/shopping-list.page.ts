import { Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { ShoppingItem, ShoppingListService } from '../features/shopping/shopping-list.service';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';

@Component({
  standalone: true,
  imports: [RouterLink, MatFormFieldModule, MatInputModule, MatButtonModule, MatCardModule, MatCheckboxModule, MatChipsModule, MatIconModule],
  template: `
    <main class="page shopping-page">
      <section class="shopping-content" aria-labelledby="shopping-heading">
        <mat-card appearance="filled" class="shopping-hero kitchen-banner">
          <mat-card-content>
            <h1 mat-card-title id="shopping-heading"><strong>Списък за покупки</strong></h1>
            <p>Съставки от рецепти и други покупки.</p>
          </mat-card-content>
          <mat-card-actions>
            <button mat-stroked-button type="button" [disabled]="items().length === 0" (click)="copyList()"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">content_copy</mat-icon>Копирай</button>
            <button mat-flat-button color="primary" type="button" [disabled]="!hasChecked()" (click)="list.removeChecked()"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">remove_shopping_cart</mat-icon>Премахни купените</button>
          </mat-card-actions>
        </mat-card>
        <mat-card appearance="outlined">
          <mat-card-content>
            <form class="add-item" (submit)="$event.preventDefault(); addItem(product)">
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Продукт</mat-label>
                <input matInput #product required pattern=".*\\S.*" placeholder="Например 2 л мляко" />
              </mat-form-field>
              <button mat-flat-button type="submit">
                <mat-icon fontSet="material-symbols-outlined" aria-hidden="true">add</mat-icon>Добави
              </button>
            </form>
          </mat-card-content>
        </mat-card>
        @if (copied()) { <mat-card appearance="outlined" role="status"><mat-card-content><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">check_circle</mat-icon>Списъкът е копиран.</mat-card-content></mat-card> }
      @if (groups().length === 0) {
        <mat-card appearance="outlined" class="empty-card"><mat-card-content><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">shopping_basket</mat-icon><p>Списъкът е празен. Добавете продукт по-горе или изберете съставки от рецепта.</p><a mat-flat-button color="primary" routerLink="/">Разгледай рецептите</a></mat-card-content></mat-card>
      } @else {
        <div class="recipe-groups">
          @for (group of groups(); track group.recipeId) {
          <mat-card class="recipe-group" appearance="outlined">
            <mat-card-header><mat-card-title-group><h2 mat-card-title><strong>{{ group.recipeTitle }}</strong></h2><mat-chip>{{ group.items.length }} {{ group.items.length === 1 ? 'продукт' : 'продукта' }}</mat-chip></mat-card-title-group></mat-card-header>
            <mat-card-content>
              <ul>
                @for (item of group.items; track item.id) {
                  <li>
                    <mat-checkbox class="shopping-item-check" [checked]="item.checked" (change)="list.toggle(item.id)">
                      <span [class.done]="item.checked">{{ item.name }}</span>
                    </mat-checkbox>
                    <span class="amount" [class.done]="item.checked">{{ item.amount }}</span>
                  </li>
                }
              </ul>
            </mat-card-content>
          </mat-card>
          }
        </div>
      }
      </section>
    </main>
  `,
  styles: [
    `
      .shopping-page { width: min(100% - 2rem, 72rem); margin: 0 auto; padding: 1.5rem 0 3rem; }
      .add-item { display: grid; width: 100%; grid-template-columns: minmax(0, 1fr) auto; gap: .75rem; align-items: center; }
      .add-item mat-form-field { min-width: 0; }
      @media (max-width: 380px) { .add-item { grid-template-columns: minmax(0, 1fr); } }
      .shopping-toolbar a { display: inline-flex; align-items: center; gap: .35rem; }
      .toolbar-spacer { flex: 1; }
      .shopping-content, .recipe-groups { display: flex; flex-direction: column; gap: 1.5rem; }
      .shopping-hero h1 { margin: 0 0 .5rem; }
      .shopping-hero p:last-child { margin-bottom: 0; }
      .shopping-content > mat-card:not(.shopping-hero) mat-card-content { display: flex; align-items: center; gap: .75rem; }
      .empty-card mat-card-content { flex-wrap: wrap; }
      .recipe-group mat-card-title-group { align-items: center; gap: 1rem; }
      .recipe-group h2 { margin: 0; }
      .recipe-group ul { list-style: none; padding: 0; margin: 0; }
      .recipe-group li { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding-block: .5rem; }
      .recipe-group li + li { border-top: 1px solid var(--mat-sys-outline-variant); }
      .shopping-item-check { flex: 1; min-width: 0; overflow-wrap: anywhere; }
      .amount { max-width: 45%; overflow-wrap: anywhere; color: var(--mat-sys-on-surface-variant); }
      .done { color: var(--mat-sys-on-surface-variant); text-decoration: line-through; }
      @media (max-width: 600px) { .shopping-page { width: min(100% - 1rem, 72rem); } .shopping-toolbar { margin-bottom: 1rem; } .shopping-content, .recipe-groups { gap: 1rem; } .shopping-hero mat-card-actions { align-items: stretch; flex-wrap: wrap; } .shopping-hero mat-card-actions button { flex: 1 1 100%; } .recipe-group mat-card-title-group { align-items: flex-start; flex-wrap: wrap; } }
    `,
  ],
})
export class ShoppingListPage {
  readonly list = inject(ShoppingListService);
  readonly copied = signal(false);
  readonly items = this.list.items;
  readonly hasChecked = computed(() => this.items().some((item) => item.checked));
  readonly groups = computed(() => {
    const grouped = new Map<string | null, { recipeId: string | null; recipeTitle: string; items: ShoppingItem[] }>();
    for (const item of this.items()) {
      const group = grouped.get(item.recipeId) ?? { recipeId: item.recipeId, recipeTitle: item.recipeTitle, items: [] };
      group.items.push(item);
      grouped.set(item.recipeId, group);
    }
    return [...grouped.values()];
  });

  addItem(product: HTMLInputElement): void {
    if (!product.value.trim()) return;
    this.list.addManual(product.value);
    this.copied.set(false);
    product.value = '';
    product.focus();
  }

  async copyList(): Promise<void> {
    const text = this.items().map((item) => `${item.checked ? '[x]' : '[ ]'} ${item.name} ${item.amount}`.trimEnd()).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(true);
    } catch {
      this.copied.set(false);
    }
  }
}
