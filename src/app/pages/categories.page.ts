import { Component } from '@angular/core';
import { CategoryGridComponent } from '../features/recipes/category-grid.component';

@Component({
  standalone: true,
  imports: [CategoryGridComponent],
  template: `<main><h1>Категории</h1><app-category-grid /></main>`,
  styles: 'main { width:min(100% - 2rem,72rem); margin:1.25rem auto; }',
})
export class CategoriesPage {}
