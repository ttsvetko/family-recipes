import {expect,it} from 'vitest';
import {parseIngredientLine} from './parse-ingredient';

it.each([
  ['2 зелени чушки',2,'','зелени чушки'],
  ['1,5 кг картофи',1.5,'кг','картофи'],
  ['250мл вода',250,'мл','вода'],
  ['2 с.л. зехтин',2,'с.л.','зехтин'],
  ['сол на вкус',null,'','сол на вкус'],
  ['1/2 чаша мляко',null,'','1/2 чаша мляко'],
] as const)('preserves ingredient names in %s',(line,amount,unit,name)=>{
  expect(parseIngredientLine(line)).toEqual({name,amount,unit,quantityText:''});
});
