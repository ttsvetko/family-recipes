import { Component, effect, inject, input, signal } from '@angular/core';
import { ImageService } from '../../../data-access/images/image.service';
import { MatIconModule } from '@angular/material/icon';
import { RecipeCategory, categoryIcons } from '../../../domain/recipes/categories';

@Component({
  selector: 'app-recipe-cover',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './recipe-cover.component.html',
  styleUrl: './recipe-cover.component.scss'
})
export class RecipeCoverComponent {
  readonly fallback = signal<RecipeCategory | null>(null);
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
