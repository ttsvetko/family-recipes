import { InstallService } from '../core/preferences/install.service';
import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { MatRadioModule } from '@angular/material/radio';

import { ThemeService } from '../core/preferences/theme.service';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatRadioModule],
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss'
})
export class SettingsPage {
  readonly installation = inject(InstallService);
  readonly preferences = inject(ThemeService);
}
