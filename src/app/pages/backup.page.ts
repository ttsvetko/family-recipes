import { recordIssue } from '../core/diagnostics';
import { Component, signal, HostListener } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { backup, Archive, Preview } from '../core/firebase/backup.client';

@Component({
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  templateUrl: './backup.page.html',
  styleUrl: './backup.page.scss',
})
export class BackupPage {
  readonly archives = signal<Archive[]>([]);
  readonly preview = signal<Preview | null>(null);
  readonly selected = new Set<string>();
  readonly busy = signal(false);
  readonly message = signal('');
  readonly orphans = signal<string[]>([]);
  readonly download = signal('');
  readonly failures = signal(0);
  id = '';
  constructor() {
    void this.run('list');
  }

  @HostListener('window:before-app-update', ['$event'])
  protect(event: Event) {
    if (this.busy()) event.preventDefault();
  }

  async run(action: string, id = '') {
    if (this.busy()) return;
    if (action === 'restore') {
      if (!this.preview() || id !== this.id) return;
      if (!confirm('Да създам предпазен архив и да възстановя липсващите данни?')) return;
      if (
        this.selected.size &&
        !confirm('Потвърждавате ли промяната на избраните ' + this.selected.size + ' записа?')
      )
        return;
      if (
        [...this.selected].some((k) => k.startsWith('config/')) &&
        !confirm('Да се променят и правата за достъп?')
      )
        return;
    }
    const params = { id, token: this.preview()?.token ?? '', selected: [...this.selected] };
    this.id = id;
    this.preview.set(null);
    this.selected.clear();
    this.busy.set(true);
    this.download.set('');
    this.message.set('');
    try {
      const data = await backup(action, params);
      if (data.archives) this.archives.set(data.archives);
      if (data.preview) this.preview.set(data.preview);
      if (data.url) this.download.set(data.url);
      if (data.orphans) {
        this.orphans.set(data.orphans);
        this.message.set('Неизползвани файлове: ' + data.orphans.length);
      }
      if (data.failed !== undefined) this.failures.set(data.failed);
      if (data.restored !== undefined) this.message.set('Възстановени записи и снимки: ' + data.restored);
      if (action === 'create') this.message.set('Архивът е проверен и записан.');
    } catch {
      recordIssue('архив');
      this.message.set(
        'Операцията не е потвърдена. Проверете връзката, правата и историята. Преди повторен запис направете нов преглед.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
