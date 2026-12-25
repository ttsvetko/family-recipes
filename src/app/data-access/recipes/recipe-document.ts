import { serverTimestamp } from 'firebase/firestore';
import { normalizeSearchText, recipeSchema } from '../../domain/recipes/recipe.model';
import type { RecipeDraft } from '../../domain/recipes/recipe.model';

export function createRecipeDocument(draft: RecipeDraft, authorUid: string, id: string) {
  return recipeSchema.parse(stripUndefined({
    ...draft,
    id,
    normalizedTitle: normalizeSearchText(draft.title),
    authorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    schemaVersion: 1,
  }));
}

export function stripUndefined(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripUndefined);
  if (typeof value !== 'object' || value === null) return value;
  const prototype = Object.getPrototypeOf(value) as object | null;
  if (prototype !== Object.prototype && prototype !== null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, entry]) => entry !== undefined)
      .map(([key, entry]) => [key, stripUndefined(entry)]),
  );
}
