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
  templateUrl: './shopping-list.page.html',
  styleUrl: './shopping-list.page.scss',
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
