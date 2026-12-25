import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
await mkdir('public/icons',{recursive:true});
for(const size of [32,180,192,512]){
  const source = sharp('tools/chef.png').removeAlpha();
  await source.resize(size).png({palette:true}).toFile('public/icons/app-'+size+'.png');
  if(size>=192){
    const pad = Math.round(size*.06);
    await source.resize(size-2*pad).extend({top:pad,bottom:pad,left:pad,right:pad,extendWith:'copy'}).png({palette:true}).toFile('public/icons/mask-'+size+'.png');
  }
}
