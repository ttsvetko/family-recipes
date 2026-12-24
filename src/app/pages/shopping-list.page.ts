import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShoppingItem, ShoppingListService } from '../features/shopping/shopping-list.service';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatChipsModule } from '@angular/material/chips';

@Component({
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatCardModule, MatCheckboxModule, MatChipsModule, MatIconModule, MatToolbarModule],
  template: `
    <main class="page shopping-page">
      <mat-toolbar class="shopping-toolbar">
        <a mat-button routerLink="/"><strong>Рецепти</strong></a>
        <span class="toolbar-spacer"></span>
        <a mat-button routerLink="/"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">arrow_back</mat-icon>Към каталога</a>
      </mat-toolbar>
      <section class="shopping-content" aria-labelledby="shopping-heading">
        <mat-card appearance="filled" class="shopping-hero">
          <mat-card-content>
            <p class="eyebrow">ЗА ПАЗАРУВАНЕ</p>
            <h1 mat-card-title id="shopping-heading"><strong>Списък</strong></h1>
            <p>Съставките, избрани от рецептите.</p>
          </mat-card-content>
          <mat-card-actions>
            <button mat-stroked-button type="button" [disabled]="items().length === 0" (click)="copyList()"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">content_copy</mat-icon>Копирай</button>
            <button mat-flat-button color="primary" type="button" [disabled]="!hasChecked()" (click)="list.removeChecked()"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">remove_shopping_cart</mat-icon>Премахни купените</button>
          </mat-card-actions>
        </mat-card>
        @if (copied()) { <mat-card appearance="outlined" role="status"><mat-card-content><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">check_circle</mat-icon>Списъкът е копиран.</mat-card-content></mat-card> }
      @if (groups().length === 0) {
        <mat-card appearance="outlined" class="empty-card"><mat-card-content><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">shopping_basket</mat-icon><p>Списъкът е празен. Отворете рецепта и изберете съставките за пазаруване.</p><a mat-flat-button color="primary" routerLink="/">Разгледай рецептите</a></mat-card-content></mat-card>
      } @else {
        <div class="recipe-groups">
          @for (group of groups(); track group.recipeId) {
          <mat-card class="recipe-group" appearance="outlined">
            <mat-card-header><mat-card-title-group><h2 mat-card-title><strong>{{ group.recipeTitle }}</strong></h2><mat-chip>{{ group.items.length }} {{ group.items.length === 1 ? 'съставка' : 'съставки' }}</mat-chip></mat-card-title-group></mat-card-header>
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
      .shopping-page { width: min(100% - 2rem, 72rem); margin: 0 auto; padding-bottom: 3rem; }
      .shopping-toolbar { margin-bottom: 1.5rem; padding-inline: 0; background: transparent; }
      .shopping-toolbar a { display: inline-flex; align-items: center; gap: .35rem; }
      .toolbar-spacer { flex: 1; }
      .shopping-content, .recipe-groups { display: flex; flex-direction: column; gap: 1.5rem; }
      .shopping-hero h1 { margin: 1rem 0 .5rem; }
      .shopping-hero p:last-child { margin-bottom: 0; }
      .shopping-content > mat-card:not(.shopping-hero) mat-card-content { display: flex; align-items: center; gap: .75rem; }
      .empty-card mat-card-content { flex-wrap: wrap; }
      .recipe-group mat-card-title-group { align-items: center; gap: 1rem; }
      .recipe-group h2 { margin: 0; }
      .recipe-group ul { list-style: none; padding: 0; margin: 0; }
      .recipe-group li { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding-block: .5rem; }
      .recipe-group li + li { border-top: 1px solid var(--mat-sys-outline-variant); }
      .shopping-item-check { flex: 1; }
      .amount { color: var(--mat-sys-on-surface-variant); }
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
