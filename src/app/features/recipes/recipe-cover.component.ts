import { Component, effect, inject, input, signal } from '@angular/core';
import { ImageService } from './image.service';
import { MatIconModule } from '@angular/material/icon';
import { RecipeCategory, categoryIcons } from './categories';

@Component({
  selector: 'app-recipe-cover',
  standalone: true,
  imports: [MatIconModule],
  template: `
    @if (url(); as src) {
      <img [src]="src" [alt]="alt()" loading="lazy" (error)="url.set(null)" />
    } @else {
      <mat-icon fontSet="material-symbols-outlined" aria-hidden="true">{{ icons[category()] }}</mat-icon>
    }
  `,
  styles: `
    :host { display:grid; place-items:center; aspect-ratio:1.88; background:var(--mat-sys-surface-container); color:var(--mat-sys-primary); }
    mat-icon { width:1em; height:1em; font-size:2.5rem; }
    img { display:block; width:100%; height:100%; object-fit:cover; }
  `
})
export class RecipeCoverComponent {
  readonly icons = categoryIcons;
  readonly category = input.required<RecipeCategory>();
  readonly path = input<string>();
  readonly alt = input('');
  readonly url = signal('');
  private readonly images = inject(ImageService);

  constructor() {
    effect(cleanup => {
      const path = this.path();
      this.url.set('');
      if (!path) return;
      let active = true;
      cleanup(() => { active = false; });
      void this.images.downloadUrl(path).then(url => {
        if (active) this.url.set(url);
      }).catch(() => { /* Keep the category icon if the photo is unavailable. */ });
    });
  }
}
