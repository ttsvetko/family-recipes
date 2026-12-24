import { Component, signal } from '@angular/core';
import { MatRadioModule } from '@angular/material/radio';

type Theme = 'system' | 'light' | 'dark';

@Component({
  standalone: true,
  imports: [MatRadioModule],
  template: `
    <main>
      <h1>Настройки</h1>
      <h2 id="theme">Тема</h2>
      <mat-radio-group aria-labelledby="theme" [value]="theme()" (change)="select($event.value)">
        <mat-radio-button value="system">Според устройството</mat-radio-button>
        <mat-radio-button value="light">Светла</mat-radio-button>
        <mat-radio-button value="dark">Тъмна</mat-radio-button>
      </mat-radio-group>
    </main>
  `,
  styles: 'main { width:min(100% - 2rem, 42rem);margin:2rem auto } mat-radio-group { display:grid;gap:.5rem }'
})
export class SettingsPage {
  readonly theme = signal(document.documentElement.dataset['theme'] ?? 'system');

  select(theme: Theme): void {
    this.theme.set(theme);
    document.documentElement.dataset['theme'] = theme;
    try { localStorage.setItem('family-recipes.theme', theme); }
    catch { /* The preference still applies for this session. */ }
  }
}
