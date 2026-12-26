import type { RecipeDraft, RecipeService } from '../../data-access/recipes/recipe.service';
import type { ImageService, ImagePaths, ProcessedImage } from '../../data-access/images/image.service';

export async function saveRecipe(
  recipes: Pick<RecipeService, 'reserveImages' | 'newId' | 'createWithId' | 'update'>,
  images: Pick<ImageService, 'upload' | 'delete'>,
  id: string | null,
  draft: RecipeDraft,
  uid: string,
  image?: ProcessedImage,
  previous?: ImagePaths,
  admin = false,
) {
  let target = id;
  let uploaded: ImagePaths | undefined;
  if (image) {
    target ??= recipes.newId();
    if (!admin) await recipes.reserveImages(target,uid);
    uploaded = await images.upload(target, image);
    draft = { ...draft, ...uploaded, imageAlt: draft.title };
  }
  try {
    if (id) await recipes.update(id, draft);
    else target = await recipes.createWithId(draft, uid, target ?? undefined);
  } catch (error) {
    if (uploaded && uploaded.imagePath !== previous?.imagePath) {
      try {
        await images.delete(target!, uploaded);
      } catch {
        throw new Error('Записът не успя. Новата снимка не можа да се премахне.', { cause: error });
      }
    }
    throw error;
  }
  let cleanupFailed = false;
  if (id && uploaded && previous && previous.imagePath !== uploaded.imagePath) {
    try {
      await images.delete(id, previous);
    } catch {
      cleanupFailed = true;
    }
  }
  return { id: target!, uploaded, cleanupFailed };
}
