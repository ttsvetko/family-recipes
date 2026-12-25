import { describe, expect, it } from 'vitest';
import { recipeSchema, formatQuantity, normalizeSearchText, scaleAmount } from './recipe.model';

describe('recipe helpers', () => {
  it('normalizes Bulgarian text without transliteration', () => {
    expect(normalizeSearchText('  ПЪРЖЕНИ   ЯЙЦА—БЪРЗО  ')).toBe('пържени яйца-бързо');
  });
  it('allows omitted servings but rejects non-positive values', () => {
    const schema = recipeSchema.pick({ baseServings: true });
    expect(schema.safeParse({}).success).toBe(true);
    expect(schema.safeParse({ baseServings: 0 }).success).toBe(false);
  });
  it('scales quantities and rejects invalid servings', () => {
    expect(scaleAmount(2, 4, 6)).toBe(3);
    expect(() => scaleAmount(2, 0, 4)).toThrow(RangeError);
  });
  it('formats common fractional quantities', () => {
    expect(formatQuantity(1.5, 'бр.')).toBe('1½ бр.');
    expect(formatQuantity(2.25, 'с.л.')).toBe('2¼ с.л.');
    expect(formatQuantity(scaleAmount(1, 3, 1.5), 'г')).toBe('0.5 г');
    expect(formatQuantity(100.4, 'г')).toBe('100 г');
  });
});
