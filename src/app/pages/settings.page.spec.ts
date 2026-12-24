import { afterEach, describe, expect, it, vi } from 'vitest';
import '@angular/compiler';
import { SettingsPage } from './settings.page';

describe('theme selection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete document.documentElement.dataset['theme'];
    localStorage.removeItem('family-recipes.theme');
  });

  it('uses the system default, then applies and persists each selection', () => {
    const page = new SettingsPage();
    expect(page.theme()).toBe('system');
    for (const mode of ['dark', 'light', 'system'] as const) {
      page.select(mode);
      expect(document.documentElement.dataset['theme']).toBe(mode);
      expect(localStorage.getItem('family-recipes.theme')).toBe(mode);
      expect(new SettingsPage().theme()).toBe(mode);
    }
  });

  it('applies the theme when preference storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    new SettingsPage().select('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });
});
