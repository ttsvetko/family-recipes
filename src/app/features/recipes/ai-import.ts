import { z } from 'zod';
import { recipeSchema, recipeStepSchema } from '../../domain/recipes/recipe.model';

const ingredient = z.strictObject({
  name: z.string().trim().min(1).max(120),
  amount: z.number().nonnegative().nullable(),
  unit: z.string().max(40),
  preparation: z.string().max(200).optional(),
  quantityText: z.string().max(80).optional(),
  scalable: z.boolean(),
}).refine(item => item.amount !== null || (!item.scalable && !!item.quantityText?.trim()));

const warnings = z.array(z.string());
const step = recipeStepSchema.omit({ id: true }).strict();
const recipe = recipeSchema.pick({
  category: true, description: true, tags: true, notes: true, prepMinutes: true, cookMinutes: true,
}).extend({
  title: z.string().trim().max(160),
  baseServings: z.number().min(1).max(100).nullable().default(null),
  ingredients: z.array(ingredient).max(100),
  instructions: z.array(step).max(100).refine(steps => steps.every((s, i) => s.order === i + 1)),
  warnings,
}).strict();

export const aiImportSchema = z.strictObject({
  formatVersion: z.literal(1), recipes: z.array(recipe), warnings,
});
export const importByteLimit = 2 * 1024 * 1024;
export const newBatchSchema = aiImportSchema.extend({recipes:aiImportSchema.shape.recipes.max(100)});
export type ImportRecipe = z.infer<typeof recipe>;

export function canImportAi(config: Record<string, unknown> | undefined, uid: string): boolean {
  if (!config) return false;
  const legacy = !('userIds' in config);
  const ids = legacy ? config['ownerUid'] : config['userIds'];
  return Array.isArray(ids) ? ids.includes(uid) : legacy && ids === uid;
}

export function reviewWarnings(item: ImportRecipe): string[] {
  const messages = new Set<string>();
  if (!item.ingredients.length) messages.add('Липсват съставки.');
  if (!item.instructions.length) messages.add('Липсват стъпки за приготвяне.');
  for (const warning of item.warnings) {
    const text = warning.trim();
    if (!text) continue;
    if (item.baseServings === null && /^(?:не е посочен|липсва) брой порции(?: \(baseServings\))?[.!]?$/iu.test(text)) continue;
    messages.add(text);
  }
  return [...messages];
}
