import {RecipeService} from '../../data-access/recipes/recipe.service';
import {normalizeSearchText} from '../../domain/recipes/recipe.model';
import { Component, inject, resource, computed, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ImportWarningsComponent } from './import-warnings.component';
import { ImportSession } from './import-session';
import { RouterLink } from '@angular/router';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { newBatchSchema, importByteLimit, reviewWarnings } from './ai-import';

@Component({
  selector: 'app-ai-import',
  standalone: true,
  imports: [RouterLink, MatProgressBarModule, ImportWarningsComponent, MatButtonModule, MatCardModule, MatIconModule, MatFormFieldModule, MatInputModule],
  templateUrl: './ai-import.component.html',
  styleUrl: './ai-import.component.scss',
})
export class AiImportComponent {
  readonly session = input.required<ImportSession>();
  readonly selected = output<number>();
  readonly importAll = output<void>();
  readonly failed = computed(() => this.session().rows().filter(row => row.error).length);
  readonly text = signal('');
  readonly error = signal('');
  readonly batch = computed(() => this.session().batch());

  private readonly recipes=inject(RecipeService);
  private readonly titles=computed(
    ()=>this.batch()?.recipes.map((r,i)=>normalizeSearchText(this.session().rows()[i]?.draft?.title ?? r.title)),
    {equal:(a,b)=>a===b || (!!a && !!b && a.length===b.length && a.every((t,i)=>t===b[i]))}
  );
  readonly duplicates=resource({
    params:this.titles,
    loader:({params})=>this.recipes.existingTitles(params),
  });
  readonly entries = computed(() => {
    const items=this.batch()?.recipes ?? [];
    const titles=this.titles() ?? [];
    const repeated=new Set<string>(),seen=new Set<string>();
    for(const title of titles){
      if(seen.has(title))repeated.add(title);
      seen.add(title);
    }
    const existing=this.duplicates.hasValue()?this.duplicates.value():undefined;
    return items.map((item,i)=>{
      const warnings=reviewWarnings(item);
      const key=titles[i]!;
      if(key && repeated.has(key))warnings.push('Повторено заглавие в този импорт.');
      if(key && existing?.has(key))warnings.push('В каталога вече има рецепта със същото заглавие.');
      return {item,warnings};
    });
  });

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
      if(file.size>importByteLimit){this.error.set('Файлът надвишава 2 MB.');return;}
      this.reset(await file.text());
      this.parse();
    } catch { this.error.set('Файлът не може да бъде прочетен.'); }
  }

  parse(): void {
    this.reset(this.text());
    try {
      if(new Blob([this.text()]).size>importByteLimit){this.error.set('Данните надвишават 2 MB.');return;}
      const raw=JSON.parse(this.text());
      if(Array.isArray(raw?.recipes) && raw.recipes.length>100){this.error.set('Разделете импорта на групи до 100 рецепти.');return;}
      const result = newBatchSchema.safeParse(raw);
      if (result.success) this.session().start(result.data);
      else this.error.set('Провери формата на данните в ' + (result.error.issues[0]?.path.join('.') || 'JSON документа'));
    } catch { this.error.set('Невалиден JSON. Постави само JSON обекта.'); }
  }
}
