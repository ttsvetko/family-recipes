import {RecipeService} from '../data-access/recipes/recipe.service';
import { Component, inject, resource } from '@angular/core';
import { CategoryGridComponent } from '../features/recipes/category-grid.component';

@Component({
  standalone: true,
  imports: [CategoryGridComponent],
  templateUrl: './categories.page.html',
  styleUrl: './categories.page.scss',
})
export class CategoriesPage {
  private readonly recipes = inject(RecipeService);
  readonly counts = resource({loader: () => this.recipes.categoryCounts()});
}
