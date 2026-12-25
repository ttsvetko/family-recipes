import { Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { RouterLink } from '@angular/router';
import { categoryOptions } from '../../domain/recipes/categories';

@Component({
  selector: 'app-category-grid',
  standalone: true,
  imports: [MatCardModule, RouterLink],
  templateUrl: './category-grid.component.html',
  styleUrl: './category-grid.component.scss',
})
export class CategoryGridComponent {
  readonly options = categoryOptions;

  readonly preview = input(false);
}
