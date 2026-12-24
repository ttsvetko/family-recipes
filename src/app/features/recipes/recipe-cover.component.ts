import { Component, effect, inject, input, signal } from '@angular/core';
import { ImageService } from './image.service';
import { RecipeCategory, recipeCategories } from './categories';

@Component({
  selector: 'app-recipe-cover',
  standalone: true,
  host: { '[style.background-position]': 'position()' },
  template: `
    @if (url(); as src) {
      <img [src]="src" [alt]="alt()" loading="lazy" (error)="url.set(null)" />
    }
  `,
  styles: `
    :host { display:block; aspect-ratio:1.88; background: url('/categories.webp') 0 0 / 200% 400%; }
    img { display:block; width:100%; height:100%; object-fit:cover; }
  `
})
export class RecipeCoverComponent {
  readonly category = input.required<RecipeCategory>();
  readonly path = input<string>();
  readonly alt = input('');
  readonly url = signal('');
  private readonly images = inject(ImageService);

  position(): string {
    // The photo sheet follows recipeCategories in two columns.
    const index = recipeCategories.indexOf(this.category());
    return (index % 2) * 100 + '% ' + Math.floor(index / 2) * 100 / 3 + '%';
  }

  constructor() {
    effect(cleanup => {
      const path = this.path();
      this.url.set('');
      if (!path) return;
      let active = true;
      cleanup(() => { active = false; });
      void this.images.downloadUrl(path).then(url => {
        if (active) this.url.set(url);
      }).catch(() => { /* Keep the category photo when offline. */ });
    });
  }
}
