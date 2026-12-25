import type {RecipeDraft,RecipeService} from '../../data-access/recipes/recipe.service';
import type {ImageService} from '../../data-access/images/image.service';

export async function saveRecipe(
  recipes: Pick<RecipeService,'newId'|'createWithId'|'update'>,
  images: Pick<ImageService,'upload'|'delete'>,
  id:string|null, draft:RecipeDraft, uid:string, image?:Blob, previous?:string
) {
  let target=id;
  let uploaded:string|undefined;
  if (image) {
    target ??= recipes.newId();
    uploaded=await images.upload(target,image,!!previous);
    draft={...draft,imagePath:uploaded,imageAlt:draft.title};
  }
  try {
    if (id) await recipes.update(id,draft);
    else target=await recipes.createWithId(draft,uid,target??undefined);
  } catch(error) {
    if(uploaded && uploaded!==previous) {
      try { await images.delete(uploaded); }
      catch { throw new Error('Записът не успя. Новата снимка не можа да се премахне.',{cause:error}); }
    }
    throw error;
  }
  let cleanupFailed=false;
  if (id && uploaded && previous?.startsWith('recipe-images/'+id+'/') && previous!==uploaded) {
    try { await images.delete(previous); }
    catch {cleanupFailed=true;}
  }
  return {id:target!,uploaded,cleanupFailed};
}
