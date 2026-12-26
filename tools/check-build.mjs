import {readFileSync,statSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const html=readFileSync('dist/index.html','utf8');
const base=html.match(/<base href="([^"]+)"/)[1];
const worker=readFileSync('dist/sw.js','utf8');
const version=html.match(/<meta name="app-version" content="([a-f0-9]{16})">/)?.[1];
assert(version && worker.includes(version), "HTML and worker versions must match");
let initial=0;
for(const [,file] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
  assert(file.startsWith(base),file);
  if(file===base)continue;
  const path=file.slice(base.length);
  const bytes=readFileSync('dist/'+path);
  if(path.endsWith('.js')){
    initial+=gzipSync(bytes).length;
    assert(worker.includes(path));
  }
}
const manifest=JSON.parse(readFileSync('dist/manifest.webmanifest','utf8'));
for(const icon of manifest.icons){
  const {width,height}=await sharp('dist/'+icon.src).metadata();
  assert.equal(icon.sizes,width+'x'+height);
}
const fonts=readdirSync('dist/assets').filter(path=>path.endsWith('.woff2')).reduce((n,path)=>n+statSync('dist/assets/'+path).size,statSync('dist/icons/symbols.ttf').size);
console.log({base,initial,fonts});
assert(initial<=200*1024);
assert(fonts<=150*1024);
assert(statSync('dist/food/empty.webp').size<=80*1024);
