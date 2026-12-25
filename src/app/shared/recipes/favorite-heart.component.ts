import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-favorite-heart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './favorite-heart.component.html',
  styleUrl: './favorite-heart.component.scss',
})
export class FavoriteHeartComponent {}
