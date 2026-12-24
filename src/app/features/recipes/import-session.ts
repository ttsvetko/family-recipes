import { computed, signal } from '@angular/core';
import { z } from 'zod';
import type { RecipeDraft } from './recipe.service';
import { aiImportSchema, ImportRecipe } from './ai-import';

export const localDraftSchema = z.object({
  difficulty: z.enum(['Лесна', 'Средна', 'Трудна']).nullable().optional(),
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
    error: z.string().optional(),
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
  readonly busy = signal(false);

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

  async importRemaining(
    create: (draft: RecipeDraft) => Promise<string>,
    canContinue: () => boolean,
    createId: () => string,
  ): Promise<void> {
    const batch = this.batch();
    if (!batch || this.busy()) return;
    this.busy.set(true);
    try {
      for (const [index, item] of batch.recipes.entries()) {
        const row = this.rows()[index];
        if (!row || row.saved) continue;
        if (!canContinue()) break;
        const draft = prepareImport(item, row.draft, createId);
        if (!draft) {
          this.update(index, { ...row, error: 'Провери заглавието, количествата и останалите полета преди запис.' });
          continue;
        }
        try {
          const id = await create(draft);
          this.update(index, { saved: { id, title: draft.title } });
        } catch (error) {
          this.update(index, { ...row, error: importFailure(error) });
        }
      }
    } finally {
      this.busy.set(false);
    }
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

export function prepareImport(item: ImportRecipe, draft: ImportDraft | undefined, createId: () => string): RecipeDraft | null {
  const source = draft ? {
    title: draft.title, category: draft.category, description: draft.description, notes: draft.notes, baseServings: draft.baseServings,
    tags: draft.tags.split(',').map(tag => tag.trim()).filter(Boolean),
    prepMinutes: draft.prepMinutes ?? undefined,
    cookMinutes: draft.cookMinutes ?? undefined,
    ingredients: draft.ingredients.map(i => ({
      name: i.name, amount: i.amount, unit: i.unit, preparation: i.preparation, scalable: i.scalable, quantityText: i.quantityText,
    })),
    instructions: draft.instructions.map((step, index) => ({ order: index + 1, instruction: step.instruction })),
    warnings: [],
  } : item;
  const parsed = aiImportSchema.shape.recipes.element.safeParse(source);
  if (!parsed.success || !parsed.data.title) return null;
  const data = parsed.data;
  return {
    aiImported: true, title: data.title, category: data.category, tags: data.tags,
    description: data.description || undefined, notes: data.notes || undefined,
    difficulty: draft?.difficulty ?? undefined, prepMinutes: data.prepMinutes, cookMinutes: data.cookMinutes, baseServings: data.baseServings ?? undefined,
    ingredients: data.ingredients.map(i => ({ ...i, id: createId() })),
    instructions: data.instructions.map(step => ({ ...step, id: createId() })),
  };
}

export function importFailure(error: unknown): string {
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    return 'Невалидни данни в ' + (issue?.path.join('.') || 'рецептата') + '. ' + (issue?.message ?? '');
  }
  const code = typeof error === 'object' && error && 'code' in error ? error.code : null;
  switch (code) {
    case 'permission-denied':
      return 'Firestore отказа записа (permission-denied). Провери правата за AI импорт и публикуваните правила за създаване на рецепти.';
    case 'unauthenticated':
      return 'Входът е изтекъл (unauthenticated). Влез отново и продължи импорта.';
    case 'unavailable':
    case 'deadline-exceeded':
      return `Няма потвърждение от Firestore (${code}). Провери връзката и каталога преди повторен опит.`;
    case 'resource-exhausted':
      return 'Firebase достигна ограничение на ресурсите (resource-exhausted). Провери квотата на проекта.';
    default: {
      const reason = error instanceof Error ? error.message : '';
      const label = typeof code === 'string' ? ' (' + code + ')' : '';
      return 'Записът не успя' + label + '. ' + (reason || 'Не е получено описание на грешката.');
    }
  }
}
