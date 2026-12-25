import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { RouterLink } from '@angular/router';
import { categoryLabels, type RecipeCategory } from '../../../domain/recipes/categories';

@Component({
  selector: 'app-category',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatCardModule, RouterLink],
  templateUrl: './category.component.html',
  styleUrl: './category.component.scss',
})
export class CategoryComponent {
  readonly category = input.required<RecipeCategory>();
  readonly badge = input(false, { transform: booleanAttribute });
  readonly count = input<number>();
  readonly labels = categoryLabels;
}
