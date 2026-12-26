import { describe, expect, it } from 'vitest';
import { newBatchSchema, aiImportSchema, canImportAi, reviewWarnings } from './ai-import';

const recipe = {
  title: 'Салата', category: 'salads', baseServings: null, tags: [], warnings: ['Липсват порции'],
  ingredients: [{ name: 'сол', amount: null, quantityText: 'на вкус', scalable: false, unit: '' }],
  instructions: [{ order: 1, instruction: 'Смеси.' }],
};

describe('AI recipe import', () => {
  const batch = { formatVersion: 1, warnings: [], recipes: [recipe] };
  it('retains multiple recipes, warnings and unknown portions', () => {
    const data = { ...batch, recipes: [recipe, { ...recipe, title: 'Друга салата' }] };
    expect(aiImportSchema.parse(data)).toEqual(data);
  });
  it('keeps unspecified portions blank', () => {
    const data = aiImportSchema.parse({ ...batch, recipes: [{ ...recipe, baseServings: undefined }] });
    expect(data.recipes[0]?.baseServings).toBeNull();
  });
  it('rejects unknown versions, author fields and malformed quantities or steps', () => {
    expect(aiImportSchema.safeParse({ ...batch, formatVersion: 2 }).success).toBe(false);
    for (const fields of [
      { authorUid: 'other' }, { aiImported: true },
      { ingredients: [{ ...recipe.ingredients[0], scalable: true }] },
      { instructions: [{ order: 2, instruction: 'Смеси.' }] },
    ]) {
      expect(aiImportSchema.safeParse({ ...batch, recipes: [{ ...recipe, ...fields }] }).success).toBe(false);
    }
  });
});

describe('AI import access', () => {
  it('accepts each configured UID and legacy single owners', () => {
    const owners = { userIds: ['first', 'second'] };
    expect(canImportAi(owners, 'first')).toBe(true);
    expect(canImportAi(owners, 'second')).toBe(true);
    expect(canImportAi({ ownerUid: 'first' }, 'first')).toBe(true);
  });

  it('requires an exact match', () => {
    for (const owners of [undefined, {}, { userIds: ['first2'] }, { userIds: 'first' }, { userIds: [], ownerUid: ['first'] }]) {
      expect(canImportAi(owners, 'first')).toBe(false);
    }
  });
});

describe('import warnings', () => {
  it('distinguishes optional portions from missing instructions and ingredient issues', () => {
    const item = { ...recipe, instructions: [], warnings: [
      'Не е посочен брой порции (baseServings).', 'Липсва количество за кокоса.',
    ] };
    const data = aiImportSchema.parse({ formatVersion: 1, recipes: [item], warnings: [] });
    expect(reviewWarnings(data.recipes[0]!)).toEqual(['Липсват стъпки за приготвяне.', 'Липсва количество за кокоса.']);
  });
});

it('limits new batches only, keeping earlier progress readable',()=>{
  const data={formatVersion:1,recipes:Array(101).fill(recipe),warnings:[]};
  expect(newBatchSchema.safeParse(data).success).toBe(false);
  expect(aiImportSchema.safeParse(data).success).toBe(true);
});
