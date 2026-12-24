import { Component, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { aiImportSchema, ImportRecipe } from './ai-import';

@Component({
  selector: 'app-ai-import',
  standalone: true,
  imports: [MatButtonModule, MatCardModule, MatIconModule, MatFormFieldModule, MatInputModule],
  template: `
    <mat-card appearance="outlined">
      <mat-card-content>
        <h2><mat-icon fontSet="material-symbols-outlined">auto_awesome</mat-icon>Зареди рецепти</h2>
        <p>Избери JSON файл или постави отговора на AI. Ще можеш да прегледаш и редактираш всяка рецепта преди запис.</p>
        <input hidden #file type="file" accept=".json,application/json" (change)="readFile($event)" />
        <button mat-stroked-button type="button" (click)="file.click()">
          <mat-icon fontSet="material-symbols-outlined">upload_file</mat-icon>Избери JSON файл
        </button>
        <mat-form-field appearance="outline">
          <mat-label>JSON от AI</mat-label>
          <textarea matInput rows="7" spellcheck="false" #source [value]="text()" (input)="reset(source.value)"></textarea>
        </mat-form-field>
        <button mat-flat-button type="button" [disabled]="!text().trim()" (click)="parse()">Преглед</button>
      @if (error()) { <p role="alert">{{ error() }}</p> }
      @if (batch(); as data) {
        @for (warning of data.warnings; track $index) { <p>{{ warning }}</p> }
        @for (item of data.recipes; track $index) {
          <section>
            <strong>{{ $index + 1 }}. {{ item.title || 'Без заглавие' }}</strong>
            <p>{{ item.ingredients.length }} съставки · {{ item.instructions.length }} стъпки</p>
            @if (!item.title || !item.baseServings) { <p>Попълни липсващото заглавие или порции преди запис.</p> }
            @for (warning of item.warnings; track $index) { <p>{{ warning }}</p> }
            <button type="button" mat-flat-button (click)="selected.emit(item)">Прегледай рецептата</button>
          </section>
        } @empty { <p>Няма извлечени рецепти.</p> }
      }
      </mat-card-content>
    </mat-card>
  `,
  styles: [`
    :host { display: block; margin-bottom: 1rem; overflow-wrap: anywhere; }
    mat-form-field { width: 100%; margin-top: 1rem; }
    :host([hidden]) { display: none; }
    h2 { display: flex; align-items: center; gap: .5rem; font-size: 1.25rem; font-weight: 700; }
    h2 mat-icon { color: var(--mat-sys-primary); }
    h2 + p { margin-bottom: 1rem; }
    textarea { font-family: monospace; }
    section { border-top: 1px solid var(--mat-sys-outline-variant); padding-top: 1rem; }
    section, p { margin-top: .75rem; }
    section button { margin-top: .5rem; }
    [role=alert] { color: var(--mat-sys-error); }
  `],
})
export class AiImportComponent {
  readonly selected = output<ImportRecipe>();
  readonly text = signal('');
  readonly error = signal('');
  readonly batch = signal<ReturnType<typeof aiImportSchema.parse> | null>(null);

  reset(value: string): void {
    this.text.set(value);
    this.batch.set(null);
    this.error.set('');
  }

  async readFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    input.value = '';
    this.reset('');
    try {
      this.reset(await file.text());
      this.parse();
    } catch { this.error.set('Файлът не може да бъде прочетен.'); }
  }

  parse(): void {
    this.reset(this.text());
    try {
      const result = aiImportSchema.safeParse(JSON.parse(this.text()));
      if (result.success) this.batch.set(result.data);
      else this.error.set('Провери формата на данните в ' + (result.error.issues[0]?.path.join('.') || 'JSON документа'));
    } catch { this.error.set('Невалиден JSON. Постави само JSON обекта.'); }
  }
}
