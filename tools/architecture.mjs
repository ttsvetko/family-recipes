import {readFileSync,globSync,existsSync} from 'node:fs';
import {dirname,join} from 'node:path';
import ts from 'typescript';
import assert from 'node:assert/strict';

const graph=new Map();
for(const path of globSync('src/app/**/*.ts')){
  if(path.endsWith('.spec.ts'))continue;
  const source=readFileSync(path,'utf8');
  const imports=ts.preProcessFile(source).importedFiles.map(file=>file.fileName);
  const local=imports.filter(name=>name.startsWith('.')).map(name=>join(dirname(path),name+'.ts'));
  if(path.includes('/domain/')){
    assert(imports.every(name=>!name.startsWith('@angular')&&!name.startsWith('firebase')),path);
    assert(local.every(name=>name.startsWith('src/app/domain/')),path);
  }
  if(path.includes('/shared/'))assert(local.every(name=>!name.includes('/pages/')&&!name.includes('/features/')),path);
  if(source.includes('@Component(')){
    assert.equal(source.match(/@Component\(/g).length,1,path);
    for(const field of ['templateUrl','styleUrl']){
      const file=source.match(new RegExp(field+"\\s*:\\s*'([^']+)'"))?.[1];
      assert(file&&existsSync(join(dirname(path),file)),path+' '+field);
    }
    assert(!/\b(localStorage|sessionStorage)\b/.test(source),path);
    assert(!imports.some(name=>name.startsWith('firebase/')),path);
  }
  graph.set(path,local);
}
const visited=new Set();
function visit(path,stack=[]){
  assert(!stack.includes(path),[...stack,path].join(' → '));
  if(visited.has(path))return;
  visited.add(path);
  for(const dep of graph.get(path)??[])visit(dep,[...stack,path]);
}
for(const path of graph.keys())visit(path);
console.log('Checked module boundaries in',graph.size,'files');
