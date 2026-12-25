import {readFileSync,writeFileSync,globSync} from 'node:fs';
const names=new Set();
for(const file of globSync('src/app/**/*.html')){
 for(const match of readFileSync(file,'utf8').matchAll(/<mat-icon[^>]*>\s*([a-z_]+)\s*<\/mat-icon>/g)) names.add(match[1]);
}
for(const match of readFileSync('src/app/layouts/main-layout/main-layout.component.ts','utf8').matchAll(/icon:\s*'([a-z_]+)'/g)) names.add(match[1]);
for(const match of readFileSync('src/app/domain/recipes/categories.ts','utf8').split('export const categoryIcons')[1].matchAll(/: '([a-z_]+)'/g)) names.add(match[1]);
const css=await fetch('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:FILL@0..1&icon_names='+[...names].sort().join(','));
const text=await css.text();
if(!css.ok) throw Error(text.slice(0,250));
const response=await fetch(text.match(/url\((https:\/\/fonts.gstatic.com\/[^)]+)\)/)[1]);
const data=Buffer.from(await response.arrayBuffer());
if(!response.ok || data.readUInt32BE() !== 0x00010000) throw Error('Invalid font '+response.status);
writeFileSync('public/icons/symbols.ttf',data);
console.log(names.size,data.length);
