import { Injectable, signal } from '@angular/core';

export type Theme = 'system' | 'light' | 'dark';

function initialPreference(): Theme {
  const value = document.documentElement.dataset['theme'];
  return value === 'dark' || value === 'light' ? value : 'system';
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly preference = signal(initialPreference());
  readonly theme = this.preference.asReadonly();

  select(theme: Theme): void {
    this.preference.set(theme);
    document.documentElement.dataset['theme'] = theme;
    try {
      localStorage.setItem('family-recipes.theme', theme);
    } catch {
      // The preference still applies for this session.
    }
  }
}
