import {recordIssue} from './diagnostics';
import { Injectable, signal } from '@angular/core';
import { environment } from '../../environments/environment';

@Injectable({providedIn: 'root'})
export class UpdateService {
  readonly waiting = signal<ServiceWorker | null>(null);
  readonly deferred = signal(false);
  readonly busy = signal(false);
  readonly error = signal("");

  private safeToReload() {
    return window.dispatchEvent(new Event("before-app-update", {cancelable:true}));
  }

  private timeout?: number;
  private prepared = false;

  private release() {
    clearTimeout(this.timeout);
    if (this.prepared) document.body.inert = false;
    this.prepared = false;
    this.busy.set(false);
  }

  private waitForActivation() {
    clearTimeout(this.timeout);
    this.busy.set(true);
    this.timeout = window.setTimeout(() => {
      this.release();
      this.error.set('Обновяването се забави. Опитайте отново.');
    }, 10000);
  }

  apply() {
    if (this.busy() || !this.waiting()) return;
    if (!this.safeToReload()) {
      this.error.set("Завършете редакцията, импорта или таймера преди обновяване.");
      return;
    }
    this.error.set("");
    this.waitForActivation();
    this.waiting()?.postMessage({type:"APPLY_UPDATE"});
  }

  constructor() {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const start = () => this.start().catch(error => {recordIssue('обновяване'); console.error(error);});
    if (document.readyState === 'complete') void start();
    else window.addEventListener('load', start, {once:true});
  }

  private async start() {
    const workers = navigator.serviceWorker;
    // The browser test installs its own worker. Never install one for demo data.
    const registration = environment.useMockData
      ? await workers.getRegistration()
      : await workers.register(import.meta.env.BASE_URL + 'sw.js', {updateViaCache:'none'});
    if (!registration) return;

    workers.addEventListener('message', event => {
      if (event.source !== registration.waiting) return;
      if (event.data?.type === 'PREPARE_UPDATE') {
        const ready = this.safeToReload();
        if (ready) {
          this.waitForActivation();
          this.prepared = true;
          document.body.inert = true;
        }
        event.ports[0]?.postMessage(ready);
      } else if (event.data?.type === 'UPDATE_BLOCKED') {
        this.release();
        this.error.set('Проверете останалите раздели за незапазени данни или активен таймер. Затворете неотговарящите раздели и опитайте отново.');
      }
    });

    workers.addEventListener('controllerchange', () => {
      const reload = this.prepared && this.safeToReload();
      this.release();
      this.waiting.set(null);
      if (reload) window.location.reload();
    });

    const inspect = () => {
      const next = registration.waiting;
      if (next && registration.active && next !== this.waiting()) {
        this.error.set('');
        this.deferred.set(false);
        this.waiting.set(next);
      }
    };
    const watch = () => {
      registration.installing?.addEventListener('statechange', inspect);
      inspect();
    };
    registration.addEventListener('updatefound', watch);
    watch();

    let checked = Date.now();
    const check = () => {
      inspect();
      if (document.hidden || !navigator.onLine || Date.now() - checked < 300_000) return;
      checked = Date.now();
      void registration.update().catch(() => { checked = 0; recordIssue('обновяване'); });
    };
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
  }
}
