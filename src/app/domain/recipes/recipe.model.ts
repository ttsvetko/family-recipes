import { z } from 'zod';

import { recipeCategories } from './categories';
export { recipeCategories, type RecipeCategory } from './categories';

export const recipeCategorySchema = z.enum(recipeCategories);

export const ingredientSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  amount: z.number().finite().nonnegative().nullable(),
  unit: z.string().max(40),
  preparation: z.string().max(200).optional(),
  quantityText: z.string().max(80).optional(),
  scalable: z.boolean(),
}).superRefine((ingredient, context) => {
  if (ingredient.amount === null && !ingredient.quantityText?.trim()) {
    context.addIssue({ code: 'custom', message: 'Текстовото количество е задължително.', path: ['quantityText'] });
  }
});
export type Ingredient = z.infer<typeof ingredientSchema>;

export const recipeStepSchema = z.object({ id: z.string().min(1), order: z.number().int().positive(), instruction: z.string().trim().min(1).max(4000) });
export type RecipeStep = z.infer<typeof recipeStepSchema>;

export const recipeSchema = z.object({
  id: z.string().min(1), title: z.string().trim().min(1).max(160), normalizedTitle: z.string().min(1),
  description: z.string().max(2000).optional(), category: recipeCategorySchema, tags: z.array(z.string().trim().min(1).max(40)).max(30),
  difficulty: z.enum(['Лесна', 'Средна', 'Трудна']).optional(),
  prepMinutes: z.number().int().positive().max(1440).optional(), cookMinutes: z.number().int().positive().max(1440).optional(),
  baseServings: z.number().finite().positive().optional(), ingredients: z.array(ingredientSchema).max(100), instructions: z.array(recipeStepSchema).max(100),
  imageCardPath: z.string().max(500).optional(), imageThumbPath: z.string().max(500).optional(),
  notes: z.string().max(4000).optional(), imagePath: z.string().max(500).optional(), imageAlt: z.string().max(250).optional(),
  aiImported: z.literal(true).optional(),
  authorUid: z.string().min(1), authorName: z.string().max(120).optional(), createdAt: z.unknown(), updatedAt: z.unknown(), schemaVersion: z.number().int().positive(),
});
export type Recipe = z.infer<typeof recipeSchema>;

export function normalizeSearchText(input: string): string {
  return input.normalize('NFKC').toLocaleLowerCase('bg').trim().replace(/[“”„]/g, '"').replace(/[’‘]/g, "'").replace(/[–—]/g, '-').replace(/\s+/gu, ' ');
}

export function scaleAmount(amount: number, baseServings: number, desiredServings: number): number {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError('Количеството трябва да е неотрицателно число.');
  if (!Number.isFinite(baseServings) || baseServings <= 0 || !Number.isFinite(desiredServings) || desiredServings <= 0) {
    throw new RangeError('Броят порции трябва да е положително число.');
  }
  return amount * desiredServings / baseServings;
}

const vulgarFractions = [[0.25, '¼'], [0.5, '½'], [0.75, '¾']] as const;
function fractionText(value: number, denominator = 4): string {
  const whole = Math.floor(value + 1e-8);
  const fraction = value - whole;
  const match = vulgarFractions.find(([portion]) => Math.abs(portion - fraction) < 1 / denominator / 2);
  if (!match) return String(Number(value.toFixed(2)));
  return `${whole || ''}${match[1]}`;
}

export function formatQuantity(amount: number, unit: string): string {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError('Количеството трябва да е неотрицателно число.');
  const normalizedUnit = unit.trim().toLocaleLowerCase('bg');
  if (['г', 'гр', 'мл'].includes(normalizedUnit)) return `${amount < 10 ? Number(amount.toFixed(2)) : Math.round(amount)}${unit ? ` ${unit}` : ''}`;
  if (['кг', 'л'].includes(normalizedUnit)) return `${Number(amount.toFixed(2))} ${unit}`;
  if (['ч.л.', 'с.л.'].includes(normalizedUnit)) return `${fractionText(amount)} ${unit}`;
  if (['бр.', 'яйца'].includes(normalizedUnit)) return `${fractionText(amount)} ${unit}`;
  return `${Number(amount.toFixed(2))}${unit ? ` ${unit}` : ''}`;
}

export type RecipeDraft = Omit<
  Recipe,
  'id' | 'normalizedTitle' | 'authorUid' | 'createdAt' | 'updatedAt' | 'schemaVersion'
>;
