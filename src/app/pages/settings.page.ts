import { InstallService } from '../core/preferences/install.service';
import { Component, ChangeDetectionStrategy, inject } from '@angular/core';

import { ThemeService } from '../core/preferences/theme.service';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss'
})
export class SettingsPage {
  readonly themes = [
    {value: 'system', label: 'Системна'},
    {value: 'light', label: 'Светла'},
    {value: 'dark', label: 'Тъмна'},
  ] as const;
  readonly installation = inject(InstallService);
  readonly preferences = inject(ThemeService);
}
