import { Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { ShoppingListService } from '../features/shopping/shopping-list.service';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';

@Component({
  standalone: true,
  imports: [RouterLink, MatFormFieldModule, MatInputModule, MatButtonModule, MatCardModule, MatCheckboxModule, MatDividerModule, MatIconModule],
  template: `
    <main class="page shopping-page">
      <section class="shopping-content" aria-labelledby="shopping-heading">
        <h1 id="shopping-heading">Списък с покупки</h1>
        <form class="add-item" (submit)="$event.preventDefault(); addItem(product, amount, unit)">
          <mat-form-field class="product" appearance="outline" subscriptSizing="dynamic">
            <mat-label>Продукт</mat-label>
            <input matInput #product required pattern=".*\\S.*" />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Количество</mat-label><input matInput #amount placeholder="2" />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Мярка</mat-label><input matInput #unit placeholder="кг" />
          </mat-form-field>
          <button mat-flat-button type="submit"><mat-icon fontSet="material-symbols-outlined">add</mat-icon>Добави</button>
        </form>
        @if (copied()) { <mat-card appearance="outlined" role="status"><mat-card-content><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">check_circle</mat-icon>Списъкът е копиран.</mat-card-content></mat-card> }
      @if (items().length === 0) {
        <mat-card appearance="outlined" class="empty-card"><mat-card-content><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">shopping_basket</mat-icon><p>Списъкът е празен. Добавете продукт по-горе или изберете съставки от рецепта.</p><a mat-flat-button color="primary" routerLink="/">Разгледай рецептите</a></mat-card-content></mat-card>
      } @else {
        <ul>
          @for (item of items(); track item.id) {
            <li>
              <mat-checkbox [checked]="item.checked" (change)="list.toggle(item.id); copied.set(false)">
                <span [class.done]="item.checked">{{ item.name }}</span>
              </mat-checkbox>
              <span class="amount" [class.done]="item.checked">{{ item.amount }}</span>
              <button mat-icon-button [attr.aria-label]="'Премахни ' + item.name" (click)="list.remove(item.id); copied.set(false)">
                <mat-icon fontSet="material-symbols-outlined">delete_outline</mat-icon>
              </button>
              <mat-divider/>
            </li>
          }
        </ul>
        <div class="actions">
          <button mat-button (click)="copyList()">Копирай</button>
          <button mat-button [disabled]="!hasChecked()" (click)="list.removeChecked(); copied.set(false)">Премахни купените</button>
        </div>
      }
      </section>
    </main>
  `,
  styles: [
    `
      .shopping-page { width:min(100% - 2rem,44rem); margin:1.5rem auto; }
      form,li { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.75rem; align-items:center; }
      .product,form button,mat-divider { grid-column:1/-1; }
      ul { padding:0; }
      li { grid-template-columns:minmax(0,1fr) fit-content(36%) auto; gap:.25rem; }
      mat-form-field,mat-checkbox { min-width:0; }
      .actions { display:flex; flex-wrap:wrap; justify-content:space-between; }
      .done { text-decoration:line-through; color:var(--mat-sys-on-surface-variant); }
      .empty-card { margin-top:1rem; }
      @media(min-width:1000px) {
        form { grid-template-columns:2fr 1fr 1fr auto; }
        .product,form button { grid-column:auto; }
      }
    `,
  ],
})
export class ShoppingListPage {
  readonly list = inject(ShoppingListService);
  readonly copied = signal(false);
  readonly items = this.list.items;
  readonly hasChecked = computed(() => this.items().some((item) => item.checked));
  addItem(product: HTMLInputElement, amount: HTMLInputElement, unit: HTMLInputElement): void {
    if (!product.value.trim()) return;
    this.list.addManual(product.value, [amount.value.trim(), unit.value.trim()].join(' '));
    amount.value = unit.value = '';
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
