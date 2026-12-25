export interface PasteIngredient {
  name: string;
  amount: number | null;
  unit: string;
  quantityText: string;
}

export function parseIngredientLine(line: string): PasteIngredient {
  const text = line.trim();
  const match = text.match(/^(\d+(?:[.,]\d+)?)(\s*)(\S+)(?:\s+(.+))?$/u);
  if (!match || !match[1] || !match[3]) return {amount:null,unit:'',name:text,quantityText:''};
  const number=match[1], gap=match[2], unit=match[3], rest=match[4];
  const recognized = /^(?:г|гр|кг|мг|мл|л|бр|ч\.л|с\.л|ч\.ч|щипк[аи]|връзк[аи]|скилидк[аи]|пакет(?:а)?|чаш[аи])\.?$/iu.test(unit);
  if (!gap && (!recognized || !rest)) return {amount:null,unit:'',name:text,quantityText:''};
  return {
    amount: Number(number.replace(',', '.')),
    unit: recognized && rest ? unit : '',
    name: recognized && rest ? rest : text.slice(number.length).trim(),
    quantityText: '',
  };
}
