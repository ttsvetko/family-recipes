import {recordIssue} from '../../../core/diagnostics';
import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { ImageService } from '../../../data-access/images/image.service';
import { MatIconModule } from '@angular/material/icon';
import { RecipeCategory, categoryIcons } from '../../../domain/recipes/categories';

@Component({
  selector: 'app-recipe-cover',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './recipe-cover.component.html',
  styleUrl: './recipe-cover.component.scss',
})
export class RecipeCoverComponent {
  readonly icons = categoryIcons;
  readonly category = input.required<RecipeCategory>();
  readonly path = input<string>();
  readonly alt = input('');
  readonly candidates = signal<string|null>(null);
  readonly url = signal('');
  private readonly images = inject(ImageService);

  readonly cardPath = input<string>();
  readonly thumbPath = input<string>();
  readonly priority = input(false);
  private readonly mobile = signal(false);
  private readonly unavailable = signal<string[]>([]);
  private readonly selected = computed(() => {
    const paths = this.priority() ? [this.path(),this.cardPath()] : [this.mobile() ? this.thumbPath() : undefined, this.cardPath(), this.path()];
    return paths.find((path) => path && !this.unavailable().includes(path));
  });

  failed(broken?:string): void {
    if (broken && this.candidates()?.startsWith(broken+' 1x,')) {
      this.candidates.set(null);
      return;
    }
    const path = this.selected();
    if (!path) return;
    recordIssue('снимка');
    this.images.invalidate(path);
    this.url.set('');
    this.unavailable.update((paths) => [...paths, path]);
  }

  constructor() {
    const media = window.matchMedia?.('(max-width: 600px)');
    if (media) {
      const update = () => this.mobile.set(media.matches);
      update();
      media.addEventListener('change', update);
      inject(DestroyRef).onDestroy(() => media.removeEventListener('change', update));
    }

    effect((cleanup) => {
      const path = this.selected();
      this.url.set('');
      this.candidates.set(null);
      if (!path) return;
      let active = true;
      cleanup(() => {
        active = false;
      });
      const card=this.cardPath();
      if(this.priority() && card && path!==card){
        void Promise.all([this.images.downloadUrl(path),this.images.downloadUrl(card).catch(()=>null)])
          .then(([main,small])=>{
            if(!active)return;
            if(small)this.candidates.set(small+' 1x, '+main+' 2x');
            this.url.set(main);
          }).catch(()=>{if(active)this.failed();});
        return;
      }
      void this.images
        .downloadUrl(path)
        .then((url) => {
          if (active) this.url.set(url);
        })
        .catch(() => {
          if (active) this.failed();
        });
    });
  }
}
