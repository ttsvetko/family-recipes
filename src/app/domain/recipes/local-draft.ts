import { z } from 'zod';
import { recipeCategories } from './categories';

export const localDraftSchema = z.object({
  difficulty: z.enum(['Лесна', 'Средна', 'Трудна']).nullable().optional(),
  importedBy: z.string().nullable().optional(),
  title: z.string(), description: z.string(), category: z.enum(recipeCategories),
  tags: z.string(), prepMinutes: z.number().nullable(), cookMinutes: z.number().nullable(), baseServings: z.number().nullable(),
  notes: z.string(),
  ingredients: z.array(z.object({ id: z.string(), name: z.string(), amount: z.number().nullable(), unit: z.string(), preparation: z.string(), quantityText: z.string(), scalable: z.boolean() })),
  instructions: z.array(z.object({ id: z.string(), instruction: z.string() })),
});

export type LocalDraft = z.infer<typeof localDraftSchema>;
