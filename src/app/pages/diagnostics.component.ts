import { Component, HostListener, inject, signal } from '@angular/core';
import { events, vitals } from '../core/diagnostics';
import { UpdateService } from '../core/update.service';

@Component({
  standalone: true,
  selector: 'app-diagnostics',
  templateUrl: './diagnostics.component.html',
  styleUrl: './diagnostics.component.scss',
})
export class DiagnosticsComponent {
  readonly updates = inject(UpdateService);
  readonly events = events;
  readonly vitals = vitals;
  readonly online = signal(navigator.onLine);
  readonly worker = navigator.serviceWorker?.controller?.state ?? 'неактивен';
  readonly space = signal('няма данни');
  readonly status = signal('');
  constructor() {
    void navigator.storage
      ?.estimate?.()
      .then(({ usage }) => {
        if (usage !== undefined) this.space.set((usage / 1048576).toFixed(1) + ' MiB');
      })
      .catch(() => this.space.set('недостъпно'));
  }

  @HostListener('window:online')
  @HostListener('window:offline')
  refresh() {
    this.online.set(navigator.onLine);
  }

  async copy() {
    const report = {
      version: document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content,
      online: this.online(),
      worker: this.worker,
      waiting: !!this.updates.waiting(),
      space: this.space(),
      vitals: vitals(),
      events: events(),
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
      this.status.set('Отчетът е копиран.');
    } catch {
      this.status.set('Неуспешно копиране.');
    }
  }
}
