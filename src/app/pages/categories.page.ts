import { Component } from '@angular/core';
import { CategoryGridComponent } from '../features/recipes/category-grid.component';

@Component({
  standalone: true,
  imports: [CategoryGridComponent],
  templateUrl: './categories.page.html',
  styleUrl: './categories.page.scss',
})
export class CategoriesPage {}
