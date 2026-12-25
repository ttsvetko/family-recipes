export interface PasteIngredient {
  name: string;
  amount: number | null;
  unit: string;
  quantityText: string;
}

export function parseIngredientLine(line: string): PasteIngredient {
  const text = line.trim();
  const amountAndUnit = text.match(/^(\d+(?:[.,]\d+)?)\s*([^\s]*)\s+(.+)$/u);
  if (amountAndUnit) {
    return {
      amount: Number(amountAndUnit[1]?.replace(',', '.')),
      unit: amountAndUnit[2] ?? '',
      name: amountAndUnit[3]?.trim() ?? '',
      quantityText: '',
    };
  }
  const amountOnly = text.match(/^(\d+(?:[.,]\d+)?)\s+(.+)$/u);
  if (amountOnly) {
    return { amount: Number(amountOnly[1]?.replace(',', '.')), unit: '', name: amountOnly[2]?.trim() ?? '', quantityText: '' };
  }
  return { amount: null, unit: '', name: text, quantityText: '' };
}
