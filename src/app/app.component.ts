import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NetworkStatusService } from './core/network/network-status.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    @if (!network.isOnline()) {
      <p class="offline-banner" role="status">Офлайн сте. Кешираните рецепти са достъпни; добавянето и редактирането изискват интернет.</p>
    }
    <router-outlet />
  `,
  styles: [`.offline-banner { margin: 0; padding: .8rem 1rem; text-align: center; background: #fff0c7; color: #4c3700; font-weight: 650; }`],
})
export class AppComponent {
  readonly network = inject(NetworkStatusService);
}
