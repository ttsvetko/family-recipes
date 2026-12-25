import {RecipeService} from '../data-access/recipes/recipe.service';
import {recipeCategories} from '../domain/recipes/categories';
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
  readonly counts = resource({loader: async () => {
    const {recipes,isPartial} = await this.recipes.listCatalog();
    if (isPartial || !this.recipes.isConfigured) return {};
    return Object.fromEntries(recipeCategories.map(id => [id, recipes.filter(r => r.category === id).length]));
  }});
}
