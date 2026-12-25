import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-favorite-heart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host, svg { display: block; }',
  template: `
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
      <path d="M12 21C9 18 2 13.5 2 8.5A5.5 5.5 0 0 1 12 5.3A5.5 5.5 0 0 1 22 8.5C22 13.5 15 18 12 21Z"/>
    </svg>
  `,
})
export class FavoriteHeartComponent {}
