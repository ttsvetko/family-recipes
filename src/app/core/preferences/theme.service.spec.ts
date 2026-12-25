import { afterEach, describe, expect, it, vi } from 'vitest';
import '@angular/compiler';
import { ThemeService } from './theme.service';

describe('theme selection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete document.documentElement.dataset['theme'];
    localStorage.removeItem('family-recipes.theme');
  });

  it('uses the system default, then applies and persists each selection', () => {
    const page = new ThemeService();
    expect(page.theme()).toBe('system');
    for (const mode of ['dark', 'light', 'system'] as const) {
      page.select(mode);
      expect(document.documentElement.dataset['theme']).toBe(mode);
      expect(localStorage.getItem('family-recipes.theme')).toBe(mode);
      expect(new ThemeService().theme()).toBe(mode);
    }
  });

  it('falls back to system for an invalid initial preference', () => {
    document.documentElement.dataset['theme'] = 'unknown';
    expect(new ThemeService().theme()).toBe('system');
  });

  it('applies the theme when preference storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    new ThemeService().select('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });
});
