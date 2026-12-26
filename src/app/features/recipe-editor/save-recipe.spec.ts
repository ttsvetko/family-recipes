import {expect,it,vi} from 'vitest';
import {saveRecipe} from './save-recipe';

const old={imagePath:'recipe-images/a/main.webp'};
const fresh={imagePath:'recipe-images/a/main-next.webp',imageCardPath:'recipe-images/a/card-next.webp'};
const draft={title:'Хляб',category:'other' as const,ingredients:[],instructions:[],tags:[]};
function fixture(){
  const recipes={reserveImages:vi.fn(),newId:()=> 'a',createWithId:vi.fn(async()=> 'a'),update:vi.fn(async()=>{})};
  const images={upload:vi.fn(async()=>fresh),delete:vi.fn(async()=>{})};
  return {recipes,images,save:()=>saveRecipe(recipes,images,'a',draft,'uid',{blob:new Blob(),width:1,height:1,originalSize:1,optimizedSize:1},old)};
}

it('removes only the new image after a failed update',async()=>{
  const {recipes,images,save}=fixture();
  recipes.update.mockRejectedValueOnce(new Error('offline'));
  await expect(save()).rejects.toThrow('offline');
  expect(images.delete).toHaveBeenCalledExactlyOnceWith('a',fresh);
});

it('preserves the committed image and reports cleanup failure',async()=>{
  const {recipes,images,save}=fixture();
  images.delete.mockRejectedValueOnce(new Error('offline'));
  expect(await save()).toEqual({id:'a',uploaded:fresh,cleanupFailed:true});
  expect(recipes.update).toHaveBeenCalledBefore(images.delete);
  expect(images.delete).toHaveBeenCalledExactlyOnceWith('a',old);
});
