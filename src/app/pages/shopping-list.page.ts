import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Component, HostListener, computed, inject, signal } from '@angular/core';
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
  imports: [ReactiveFormsModule, RouterLink, MatFormFieldModule, MatInputModule, MatButtonModule, MatCardModule, MatCheckboxModule, MatDividerModule, MatIconModule],
  templateUrl: './shopping-list.page.html',
  styleUrl: './shopping-list.page.scss',
})
export class ShoppingListPage {
  readonly list = inject(ShoppingListService);
  readonly copied = signal(false);
  readonly items = this.list.items;
  readonly hasChecked = computed(() => this.items().some((item) => item.checked));
  readonly failed = signal(false);
  @HostListener('window:before-app-update', ['$event'])
  protectEntry(event: Event): void {
    if (Object.values(this.entry.getRawValue()).some(Boolean)) event.preventDefault();
  }

  readonly entry = inject(FormBuilder).nonNullable.group({
    product:['', [Validators.required, Validators.pattern(/\S/)]], amount:[''], unit:['']
  });

  addItem(input: HTMLInputElement): void {
    if (this.entry.invalid) return;
    const {product, amount, unit} = this.entry.getRawValue();
    this.list.addManual(product, [amount.trim(),unit.trim()].filter(Boolean).join(' '));
    this.entry.reset();
    this.copied.set(false);
    this.failed.set(false);
    input.focus();
  }

  async copyList(): Promise<void> {
    const text = this.items().map((item) => `${item.checked ? '[x]' : '[ ]'} ${item.name} ${item.amount}`.trimEnd()).join('\n');
    this.failed.set(false);
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(true);
    } catch {
      this.failed.set(true);
      this.copied.set(false);
    }
  }
}
