import { DiagnosticsComponent } from './diagnostics.component';
import { UpdateService } from '../core/update.service';
import { InstallService } from '../core/preferences/install.service';
import { Component, ChangeDetectionStrategy, inject } from '@angular/core';

import { ThemeService } from '../core/preferences/theme.service';

@Component({
  standalone: true,
  imports:[DiagnosticsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss'
})
export class SettingsPage {
  readonly updates = inject(UpdateService);
  readonly version = document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content;
  readonly themes = [
    {value: 'system', label: 'Системна'},
    {value: 'light', label: 'Светла'},
    {value: 'dark', label: 'Тъмна'},
  ] as const;
  readonly installation = inject(InstallService);
  readonly preferences = inject(ThemeService);
}
