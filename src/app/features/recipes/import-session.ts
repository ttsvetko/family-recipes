import { computed, signal } from '@angular/core';
import { z } from 'zod';
import { aiImportSchema } from './ai-import';

export const localDraftSchema = z.object({
  importedBy: z.string().nullable().optional(),
  title: z.string(), description: z.string(), category: z.enum(['soups', 'main', 'salads', 'desserts', 'pastries', 'side-dishes', 'sauces', 'other']),
  tags: z.string(), prepMinutes: z.number().nullable(), cookMinutes: z.number().nullable(), baseServings: z.number().nullable(),
  notes: z.string(),
  ingredients: z.array(z.object({ id: z.string(), name: z.string(), amount: z.number().nullable(), unit: z.string(), preparation: z.string(), quantityText: z.string(), scalable: z.boolean() })),
  instructions: z.array(z.object({ id: z.string(), instruction: z.string() })),
});

const progressSchema = z.object({
  batch: aiImportSchema,
  rows: z.array(z.object({
    draft: localDraftSchema.optional(),
    saved: z.object({ id: z.string(), title: z.string() }).optional(),
  })),
}).refine(data => data.batch.recipes.length === data.rows.length);

type Progress = z.infer<typeof progressSchema>;
export type ImportDraft = z.infer<typeof localDraftSchema>;

export class ImportSession {
  private readonly key: string;
  private readonly state = signal<Progress | null>(null);
  readonly batch = computed(() => this.state()?.batch);
  readonly rows = computed(() => this.state()?.rows ?? []);
  readonly saved = computed(() => this.rows().filter(row => row.saved).length);
  readonly drafts = computed(() => this.rows().filter(row => row.draft).length);
  readonly storageError = signal('');
  readonly resumed = signal(false);

  constructor(private readonly uid: string) {
    this.key = 'family-recipes.ai-import.v1.' + uid;
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) this.state.set(progressSchema.parse(JSON.parse(raw)));
    } catch {
      this.storageError.set('Локалният импорт не може да бъде прочетен.');
    }
  }

  start(batch: Progress['batch']): void {
    this.resumed.set(true);
    this.commit({ batch, rows: batch.recipes.map(() => ({})) });
  }

  update(index: number, row: Progress['rows'][number]): void {
    const current = this.state();
    if (!current || !current.rows[index] || current.rows[index].saved) return;
    if (row.draft && row.draft.importedBy !== this.uid) return;
    const rows = [...current.rows];
    rows[index] = row;
    this.commit({ ...current, rows });
  }

  clear(): void {
    this.commit(null);
    this.resumed.set(false);
  }

  private commit(value: Progress | null): void {
    this.state.set(value);
    try {
      if (value) localStorage.setItem(this.key, JSON.stringify(value));
      else localStorage.removeItem(this.key);
      this.storageError.set('');
    } catch {
      this.storageError.set('Промените не са запазени на устройството. При презареждане може да загубиш прогреса си.');
    }
  }
}
