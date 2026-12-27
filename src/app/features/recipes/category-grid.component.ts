import { Component, input } from '@angular/core';
import { CategoryComponent } from '../../shared/recipes/category/category.component';
import { categoryOptions, type RecipeCategory } from '../../domain/recipes/categories';

@Component({
  selector: 'app-category-grid',
  standalone: true,
  imports: [CategoryComponent],
  templateUrl: './category-grid.component.html',
  styleUrl: './category-grid.component.scss',
})
export class CategoryGridComponent {
  readonly options = [...categoryOptions].sort((a,b) =>
    Number(b.value === 'salads') - Number(a.value === 'salads'));
  readonly counts = input<Partial<Record<RecipeCategory, number>>>({});

  readonly preview = input(false);
  readonly previewCount = input(3);
}
