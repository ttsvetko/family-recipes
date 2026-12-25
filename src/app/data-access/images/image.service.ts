import { Injectable } from '@angular/core';
const allowedTypes = new Set(['image/webp', 'image/jpeg', 'image/png']);
const maxInputSize = 20 * 1024 * 1024;
const maxImageSize = 5 * 1024 * 1024;

export interface ProcessedImage {
  blob: Blob;
  card?: Blob;
  thumb?: Blob;
  width: number;
  height: number;
  originalSize: number;
  optimizedSize: number;
}

export interface ImagePaths {
  imagePath: string;
  imageCardPath?: string;
  imageThumbPath?: string;
}

@Injectable({ providedIn: 'root' })
export class ImageService {
  async process(file: File): Promise<ProcessedImage> {
    if (!allowedTypes.has(file.type)) throw new Error('Изберете WebP, JPEG или PNG изображение.');
    if (file.size > maxInputSize) throw new Error('Оригиналното изображение трябва да е до 20 MB.');

    const image = await createImageBitmap(file);
    try {
      const render = async (limit: number, quality: number, budgetKB: number) => {
        const ratio = Math.min(1, limit / Math.max(image.width, image.height));
        const width = Math.max(1, Math.round(image.width * ratio));
        const height = Math.max(1, Math.round(image.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Браузърът не може да обработи изображението.');
        context.drawImage(image, 0, 0, width, height);

        const encode = (type: string) =>
          new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
        let blob = await encode('image/webp');
        if (blob?.type !== 'image/webp') {
          // Browsers without WebP encoding normally return PNG. Keep transparency for graphics.
          if (file.type === 'image/jpeg') {
            blob = (await encode('image/jpeg')) ?? blob;
          } else if (!blob) {
            blob = await encode('image/png');
          }
        }
        if (!blob || !allowedTypes.has(blob.type))
          throw new Error('Изображението не може да се преобразува.');
        while (blob.type !== 'image/png' && blob.size > budgetKB * 1024 && quality > 0.6) {
          quality = Math.max(0.6, quality - 0.1);
          const smaller = await encode(blob.type);
          if (!smaller || smaller.type !== blob.type || smaller.size >= blob.size) break;
          blob = smaller;
        }
        if (blob.size >= maxImageSize) throw new Error('Оптимизираното изображение трябва да е под 5 MB.');
        return { blob, width, height };
      };
      const main = await render(1200, 0.8, 250);
      const longest = Math.max(main.width, main.height);
      const card = longest > 640 ? (await render(640, 0.75, 80)).blob : undefined;
      const thumb = longest > 320 ? (await render(320, 0.72, 30)).blob : undefined;
      const result: ProcessedImage = { ...main, originalSize: file.size, optimizedSize: main.blob.size };
      if (card && card.size < main.blob.size) {
        result.card = card;
        result.optimizedSize += card.size;
      }
      if (thumb && thumb.size < (result.card ?? main.blob).size) {
        result.thumb = thumb;
        result.optimizedSize += thumb.size;
      }
      return result;
    } finally {
      image.close();
    }
  }

  private readonly urls = new Map<string, Promise<string>>();

  async upload(recipeId: string, image: ProcessedImage): Promise<ImagePaths> {
    const { getFirebaseStorage, ref, uploadBytes } = await import('../../core/firebase/storage.client');
    const storage = getFirebaseStorage();
    if (!storage) throw new Error('Firebase Storage не е конфигуриран за тази среда.');
    const version = crypto.randomUUID();
    const uploaded: string[] = [];
    const put = async (name: string, blob: Blob) => {
      if (!allowedTypes.has(blob.type)) throw new Error('Неподдържан формат на изображението.');
      const extension = blob.type === 'image/jpeg' ? 'jpg' : blob.type.slice(6);
      const imageRef = ref(storage, `recipe-images/${recipeId}/${name}-${version}.${extension}`);
      await uploadBytes(imageRef, blob, {
        contentType: blob.type,
        cacheControl: 'private, max-age=31536000, immutable',
      });
      uploaded.push(imageRef.fullPath);
      return imageRef.fullPath;
    };
    try {
      return {
        imagePath: await put('main', image.blob),
        // Explicit undefined clears obsolete variants on recipe updates.
        imageCardPath: image.card ? await put('card', image.card) : undefined,
        imageThumbPath: image.thumb ? await put('thumb', image.thumb) : undefined,
      };
    } catch (error) {
      await this.removeFiles(uploaded);
      throw error;
    }
  }

  async delete(recipeId: string, paths: ImagePaths): Promise<void> {
    const files = [paths.imagePath, paths.imageCardPath, paths.imageThumbPath];
    await this.removeFiles(
      files.filter((path): path is string => !!path && path.startsWith(`recipe-images/${recipeId}/`)),
    );
  }

  private async removeFiles(files: string[]): Promise<void> {
    const { getFirebaseStorage, ref, deleteObject } = await import('../../core/firebase/storage.client');
    const storage = getFirebaseStorage();
    if (!storage) throw new Error('Firebase Storage не е конфигуриран за тази среда.');
    const results = await Promise.allSettled(
      files.map(async (path) => {
        this.invalidate(path);
        try {
          await deleteObject(ref(storage, path));
        } catch (error) {
          if ((error as { code?: string }).code !== 'storage/object-not-found') throw error;
        }
      }),
    );
    if (results.some((result) => result.status === 'rejected'))
      throw new Error('Не всички снимки бяха премахнати.');
  }

  invalidate(path: string): void {
    this.urls.delete(path);
  }

  downloadUrl(path: string): Promise<string> {
    const cached = this.urls.get(path);
    if (cached) return cached;
    const pending = this.resolveUrl(path);
    this.urls.set(path, pending);
    pending.catch(() => {
      if (this.urls.get(path) === pending) this.invalidate(path);
    });
    return pending;
  }

  private async resolveUrl(path: string): Promise<string> {
    const { getFirebaseStorage, ref, getDownloadURL } = await import('../../core/firebase/storage.client');
    const storage = getFirebaseStorage();
    if (!storage) throw new Error('Firebase Storage не е конфигуриран за тази среда.');
    return getDownloadURL(ref(storage, path));
  }
}
