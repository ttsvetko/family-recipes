import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NetworkStatusService } from './core/network/network-status.service';
import { MatToolbarModule } from '@angular/material/toolbar';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, MatToolbarModule],
  template: `
    @if (!network.isOnline()) {
      <mat-toolbar class="offline-banner" role="status">Офлайн сте. Кешираните рецепти са достъпни; добавянето и редактирането изискват интернет.</mat-toolbar>
    }
    <router-outlet />
  `,
  styles: [`.offline-banner { min-height: 3rem; height: auto; padding: .65rem 1rem; justify-content: center; white-space: normal; text-align: center; background: var(--mat-sys-tertiary-container); color: var(--mat-sys-on-tertiary-container); font-size: .9rem; font-weight: 650; line-height: 1.4; }`],
})
export class AppComponent {
  readonly network = inject(NetworkStatusService);
}
