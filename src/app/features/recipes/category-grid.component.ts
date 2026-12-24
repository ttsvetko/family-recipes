import { Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { RouterLink } from '@angular/router';
import { categoryOptions } from './categories';
import { RecipeCoverComponent } from './recipe-cover.component';

@Component({
  selector: 'app-category-grid',
  standalone: true,
  imports: [MatCardModule, RouterLink, RecipeCoverComponent],
  template: `
    <div class="categories">
      @for (option of options(); track option.value) {
        <a routerLink="/" [queryParams]="{ category: option.value }">
          <mat-card>
            <app-recipe-cover [category]="option.value" />
            <strong>{{ option.label }}</strong>
          </mat-card>
        </a>
      }
    </div>
  `,
  styles: `
    .categories { display:grid; gap:1rem; grid-template-columns:repeat(2,minmax(0,1fr)); margin-bottom:1rem; }
    @media(min-width:1050px) { .categories { grid-template-columns:repeat(4,minmax(0,1fr)); } }
    strong { padding:.6rem .8rem; }
    a { color:inherit; text-decoration:none; }
    mat-card { overflow:hidden; }
  `,
})
export class CategoryGridComponent {
  readonly options = input(categoryOptions);
}
