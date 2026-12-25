import { Injectable, signal } from '@angular/core';

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
}

@Injectable({providedIn:'root'})
export class InstallService {
  readonly installed = signal(window.matchMedia('(display-mode: standalone)').matches ||
    !!(navigator as Navigator & { standalone?: boolean }).standalone);
  readonly ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  readonly offer = signal<InstallPrompt | null>(null);
  readonly error = signal(false);

  constructor() {
    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault();
      this.offer.set(event as InstallPrompt);
    });
    window.addEventListener('appinstalled', () => {
      this.offer.set(null);
      this.installed.set(true);
    });
  }

  async install() {
    const event = this.offer();
    this.offer.set(null);
    this.error.set(false);
    try { await event?.prompt(); }
    catch { this.error.set(true); }
  }
}
