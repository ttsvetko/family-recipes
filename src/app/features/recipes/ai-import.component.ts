import { Component, computed, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ImportWarningsComponent } from './import-warnings.component';
import { ImportSession } from './import-session';
import { RouterLink } from '@angular/router';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { aiImportSchema, reviewWarnings } from './ai-import';

@Component({
  selector: 'app-ai-import',
  standalone: true,
  imports: [RouterLink, MatProgressBarModule, ImportWarningsComponent, MatButtonModule, MatCardModule, MatIconModule, MatFormFieldModule, MatInputModule],
  template: `
    @let progress = session();
    @if (!batch()) {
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
        @if (error()) {
          <p role="alert" class="problem"><mat-icon fontSet="material-symbols-outlined">error</mat-icon>{{ error() }}</p>
        }
      </mat-card-content>
    </mat-card>
    } @else if (batch(); as data) {
      @let total = data.recipes.length;
      <mat-card appearance="outlined">
        <mat-card-content>
          <h2>{{ total === 0 ? 'Няма извлечени рецепти' : progress.saved() === total ? 'Завършен импорт' : 'Текущ импорт' }}</h2>
          @if (total) {
            <p role="status">Запазени {{ progress.saved() }} от {{ total }} · Чернови {{ progress.drafts() }} · Остават за преглед {{ total - progress.saved() - progress.drafts() }}</p>
            <mat-progress-bar mode="determinate" [value]="100 * progress.saved() / total" aria-label="Запазени рецепти" />
          }
          <div class="actions">
            @if (!progress.resumed()) {
              <button type="button" mat-flat-button (click)="progress.resumed.set(true)">{{ progress.saved() === total ? 'Виж резултатите' : 'Продължи импорта' }}</button>
            }
            @if (progress.resumed() && total > 1 && progress.saved() < total) {
              <button type="button" mat-flat-button [disabled]="progress.busy()" (click)="importAll.emit()">
                <mat-icon fontSet="material-symbols-outlined">playlist_add_check</mat-icon>
                {{ progress.busy() ? 'Импортиране…' : progress.saved() ? 'Импортирай останалите' : 'Импортирай всички' }}
              </button>
            }
            <button type="button" mat-stroked-button [disabled]="progress.busy()" (click)="startOver()">Нов импорт</button>
          </div>
          @if (failed() && !progress.busy()) {
            <p role="status">Незаписани рецепти с грешка ({{ failed() }}). Провери отбелязаните карти по-долу.</p>
          }
        </mat-card-content>
      </mat-card>
      @if (progress.resumed()) {
      <section class="results" aria-labelledby="results-title">
        <h2 id="results-title" role="status">Извлечени рецепти ({{ data.recipes.length }})</h2>
        @if (data.warnings.length) {
          <app-import-warnings title="Общи предупреждения" [messages]="data.warnings" />
        }
        @for (entry of entries(); track $index) {
          @let row = progress.rows()[$index];
          @let item = row?.draft ?? entry.item;
          <mat-card appearance="outlined">
            <mat-card-content>
              <h3>{{ $index + 1 }}. {{ row?.saved?.title || item.title || 'Без заглавие' }}</h3>
              @if (row?.saved; as saved) {
                <p class="status saved"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">check_circle</mat-icon>Запазена</p>
                <a mat-button [disabled]="progress.busy()" [routerLink]="['/recipes', saved.id]">Отвори рецептата</a>
              } @else {
              @if (row?.error) { <p class="problem" role="alert">{{ row?.error }}</p> }
              @if (row?.draft) {
                <p class="status draft"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">edit_note</mat-icon>Чернова</p>
              } @else if (entry.warnings.length || !item.title) {
                <p class="status warning"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">warning</mat-icon>За проверка</p>
              } @else {
                <p class="status"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">visibility</mat-icon>За преглед</p>
              }
              <p class="counts">
                <span>{{ item.ingredients.length }} {{ item.ingredients.length === 1 ? 'съставка' : 'съставки' }}</span>
                <span>{{ item.instructions.length }} {{ item.instructions.length === 1 ? 'стъпка' : 'стъпки' }}</span>
              </p>
              @if (!item.title) {
                <p class="problem"><mat-icon fontSet="material-symbols-outlined">error</mat-icon>Добави заглавие, за да запазиш рецептата.</p>
              }
              @if (entry.warnings.length) {
                <app-import-warnings [messages]="entry.warnings" />
              }
              @if (item.baseServings === null) {
                <p class="info"><mat-icon fontSet="material-symbols-outlined">info</mat-icon>Порциите не са посочени и могат да останат празни.</p>
              }
              <button type="button" mat-flat-button [disabled]="progress.busy()" (click)="selected.emit($index)">{{ row?.draft ? 'Продължи редакцията' : 'Прегледай рецептата' }}</button>
              }
            </mat-card-content>
          </mat-card>
        } @empty { <p>Няма извлечени рецепти.</p> }
      </section>
      }
    }
  `,
  styles: [`
    :host { display: block; margin-bottom: 1rem; overflow-wrap: anywhere; }
    mat-form-field { width: 100%; margin-top: 1rem; }
    :host([hidden]) { display: none; }
    h2 { display: flex; align-items: center; gap: .5rem; font-size: 1.25rem; font-weight: 700; }
    h2 mat-icon { color: var(--mat-sys-primary); }
    h2 + p { margin-bottom: 1rem; }
    textarea { font-family: monospace; }
    p { margin-top: .75rem; }
    .actions { display: flex; flex-wrap: wrap; gap: .75rem; margin-top: 1rem; }
    mat-progress-bar { margin-top: .75rem; }
    .results { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; margin-top: 1.5rem; }
    h3 { font-size: 1.2rem; font-weight: 700; }
    .counts { display: flex; flex-wrap: wrap; gap: .25rem 1rem; margin: .25rem 0 1rem; }
    .status { display: flex; align-items: center; gap: .5rem; font-weight: 600; color: var(--mat-sys-on-surface-variant); }
    .status.warning { color: var(--mat-sys-tertiary); }
    .status.saved { color: var(--mat-sys-primary); }
    .status.draft { color: var(--mat-sys-primary); }
    .counts, .info { color: var(--mat-sys-on-surface-variant); font-size: .925rem; }
    .info, .problem { display: flex; align-items: flex-start; gap: .5rem; }
    mat-icon { flex-shrink: 0; }
    .problem { margin-bottom: 1rem; background: var(--mat-sys-error-container); color: var(--mat-sys-on-error-container); padding: .875rem; border-radius: .75rem; font-weight: 600; }
    .results button { margin-top: 1rem; }
  `],
})
export class AiImportComponent {
  readonly session = input.required<ImportSession>();
  readonly selected = output<number>();
  readonly importAll = output<void>();
  readonly failed = computed(() => this.session().rows().filter(row => row.error).length);
  readonly text = signal('');
  readonly error = signal('');
  readonly batch = computed(() => this.session().batch());

  readonly entries = computed(() => this.batch()?.recipes.map(item => ({ item, warnings: reviewWarnings(item) })) ?? []);

  startOver(): void {
    const progress = this.session();
    if (progress.saved() < progress.rows().length &&
        !window.confirm('Да изтрия текущия импорт и локалните му чернови? Запазените рецепти ще останат в каталога.')) return;
    progress.clear();
    this.reset('');
  }

  reset(value: string): void {
    this.text.set(value);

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
      if (result.success) this.session().start(result.data);
      else this.error.set('Провери формата на данните в ' + (result.error.issues[0]?.path.join('.') || 'JSON документа'));
    } catch { this.error.set('Невалиден JSON. Постави само JSON обекта.'); }
  }
}
