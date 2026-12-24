import { beforeEach, describe, expect, it } from 'vitest';
import { aiImportSchema } from './ai-import';
import { ImportDraft, ImportSession } from './import-session';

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
});
