import { Component } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { RouterLink } from '@angular/router';
import { categoryOptions, recipeCategories, RecipeCategory } from './categories';

@Component({
  selector: 'app-category-grid',
  standalone: true,
  imports: [MatCardModule, RouterLink],
  template: `
    <div class="categories">
      @for (option of options; track option.value) {
        <mat-card>
          <a routerLink="/" [queryParams]="{ category: option.value }">
            <div class="thumbnail">
              <div class="category-photo" [style.background-position]="position(option.value)"></div>
            </div>
            <strong>{{ option.label }}</strong>
          </a>
        </mat-card>
      }
    </div>
  `,
  styles: `
    :host { display:block; container-type:inline-size; }
    .categories {
      display:grid;
      grid-template-columns:repeat(4,minmax(0,1fr));
      gap:clamp(.375rem, 2cqi, .75rem);
      margin-bottom:1rem;
    }
    mat-card { overflow:hidden; }
    a {
      display:grid;
      grid-template-columns:minmax(0,1fr);
      flex:1;
      color:inherit;
      text-decoration:none;
    }
    a:focus-visible { outline:2px solid var(--mat-sys-primary); outline-offset:-2px; }
    .thumbnail { position:relative; overflow:hidden; min-height:clamp(2.75rem, 14cqi, 5.5rem); }
    .category-photo { aspect-ratio:1.88; background:url('/categories.webp') 0 0 / 200% 400%; position:absolute; height:100%; left:50%; transform:translateX(-50%); }
    strong { align-self:center; padding:.375rem .125rem; text-align:center; font:var(--mat-sys-label-medium); }
    @container (max-width: 20rem) {
      strong { font:var(--mat-sys-label-small); }
    }
    @container (min-width: 40rem) {
      a { grid-template-columns:clamp(2.75rem, 34%, 5rem) minmax(0,1fr); }
      .thumbnail { min-height:4rem; }
      strong { padding:.5rem; text-align:start; font:var(--mat-sys-title-small); }
    }
  `,
})
export class CategoryGridComponent {
  readonly options = categoryOptions;

  position(category: RecipeCategory): string {
    // The photo sheet follows recipeCategories in two columns.
    const index = recipeCategories.indexOf(category);
    return (index % 2) * 100 + '% ' + Math.floor(index / 2) * 100 / 3 + '%';
  }
}
