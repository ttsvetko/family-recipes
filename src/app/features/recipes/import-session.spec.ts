import { beforeEach, describe, expect, it } from 'vitest';
import { aiImportSchema } from './ai-import';
import { ImportDraft, ImportSession, importFailure } from './import-session';

const recipe = {
  title: 'Кекс', category: 'desserts', ingredients: [], instructions: [],
  tags: [], warnings: ['Провери температурата'],
};
const batch = aiImportSchema.parse({ formatVersion: 1, recipes: [recipe, recipe], warnings: ['Обща бележка'] });
const draft: ImportDraft = {
  importedBy: 'one', title: 'Кекс с ябълки', category: 'desserts', description: '',
  tags: '', prepMinutes: null, cookMinutes: null, baseServings: null,
  notes: '', ingredients: [], instructions: [],
};

describe('ImportSession', () => {
  beforeEach(() => localStorage.clear());

  it('restores warnings and independent drafts even for identical titles', () => {
    const session = new ImportSession('one');
    session.start(batch);
    session.update(0, { draft });
    session.update(1, { draft: { ...draft, title: 'Втори кекс' } });
    const restored = new ImportSession('one');
    expect(restored.batch()).toEqual(batch);
    expect(restored.drafts()).toBe(2);
    expect(restored.rows()[0]?.draft?.title).toBe('Кекс с ябълки');
    expect(restored.rows()[1]?.draft?.title).toBe('Втори кекс');
    expect(new ImportSession('two').batch()).toBeUndefined();
  });

  it('keeps saved items closed, preserves other drafts and resets only this account', () => {
    const session = new ImportSession('one');
    session.start(batch);
    new ImportSession('two').start(batch);
    session.update(0, { draft });
    session.update(1, { draft });
    session.update(0, { saved: { id: 'id1', title: draft.title } });
    session.update(0, { draft });
    const restored = new ImportSession('one');
    expect(restored.saved()).toBe(1);
    expect(restored.drafts()).toBe(1);
    expect(restored.rows()[0]?.saved?.id).toBe('id1');
    restored.clear();
    expect(new ImportSession('one').batch()).toBeUndefined();
    expect(new ImportSession('two').batch()).toEqual(batch);
  });

  it('uses the edited draft and retries only failed recipes after reload', async () => {
    const session = new ImportSession('one');
    session.start(batch);
    session.update(0, { draft });
    const titles: string[] = [];
    await session.importRemaining(async data => {
      titles.push(data.title);
      if (data.title === recipe.title) throw new Error('offline');
      return 'saved-1';
    }, () => true, () => 'id');
    expect(titles).toEqual([draft.title, recipe.title]);
    const restored = new ImportSession('one');
    expect(restored.rows()[1]?.error).toBeTruthy();
    await restored.importRemaining(async data => {
      titles.push(data.title);
      return 'saved-2';
    }, () => true, () => 'id');
    expect(titles).toEqual([draft.title, recipe.title, recipe.title]);
    expect(restored.saved()).toBe(2);
    expect(restored.rows()[1]?.error).toBeUndefined();
  });

  it('keeps invalid drafts and imports other entries with fresh IDs', async () => {
    const session = new ImportSession('one');
    session.start({ ...batch, recipes: [batch.recipes[0]!, {
      ...batch.recipes[1]!, instructions: [{ order: 1, instruction: 'Смеси.' }],
    }] });
    session.update(0, { draft: { ...draft, title: '' } });
    await session.importRemaining(async data => {
      expect(data.aiImported).toBe(true);
      expect(data.instructions[0]?.id).toBe('step');
      expect(data).not.toHaveProperty('warnings');
      return 'saved';
    }, () => true, () => 'step');
    expect(session.rows()[0]?.error).toBeTruthy();
    expect(session.drafts()).toBe(1);
    expect(session.saved()).toBe(1);
  });
});

describe('import write failures', () => {
  it('stops after a permission error and leaves later items pending', async () => {
    const session = new ImportSession('one');
    session.start(batch);
    let attempts=0;
    await session.importRemaining(async () => {
      attempts++;
      throw Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
    }, () => true, () => 'id');
    const restored = new ImportSession('one');
    expect(attempts).toBe(1);
    expect(restored.saved()).toBe(0);
    expect(restored.rows().map(row => row.error)).toEqual([
      expect.stringContaining('permission-denied'), undefined,
    ]);
  });

  it('shows the validation field or the underlying client error', () => {
    const result = aiImportSchema.safeParse({ ...batch, formatVersion: 5 });
    expect(importFailure(result.error)).toContain('formatVersion');
    expect(importFailure(new Error('Firebase не е конфигуриран.'))).toContain('Firebase не е конфигуриран.');
  });
});
