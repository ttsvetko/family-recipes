import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
await mkdir('public/food',{recursive:true});
for(const [i,name] of ['soups','main','salads','desserts','pastries','side-dishes','sauces','other'].entries()){
  await sharp('public/categories.webp').extract({left:i%2*608+4,top:Math.floor(i/2)*323+4,width:600,height:315}).webp({quality:82}).toFile('public/food/'+name+'.webp');
}
await sharp('public/empty-recipes.png').resize(384).webp().toFile('public/food/empty.webp');
