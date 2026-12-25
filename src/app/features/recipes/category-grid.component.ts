import { Component } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { RouterLink } from '@angular/router';
import { categoryOptions, recipeCategories, RecipeCategory } from '../../domain/recipes/categories';

@Component({
  selector: 'app-category-grid',
  standalone: true,
  imports: [MatCardModule, RouterLink],
  templateUrl: './category-grid.component.html',
  styleUrl: './category-grid.component.scss',
})
export class CategoryGridComponent {
  readonly options = categoryOptions;

  position(category: RecipeCategory): string {
    // The photo sheet follows recipeCategories in two columns.
    const index = recipeCategories.indexOf(category);
    return (index % 2) * 100 + '% ' + Math.floor(index / 2) * 100 / 3 + '%';
  }
}
