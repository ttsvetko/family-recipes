import { Injectable } from '@angular/core';
const allowedTypes = new Set(['image/webp', 'image/jpeg', 'image/png']);
const maxInputSize = 20 * 1024 * 1024;
const maxImageSize = 5 * 1024 * 1024;

export interface ProcessedImage {
  blob: Blob;
  width: number;
  height: number;
  originalSize: number;
  optimizedSize: number;
}

@Injectable({ providedIn: 'root' })
export class ImageService {
  async process(file: File): Promise<ProcessedImage> {
    if (!allowedTypes.has(file.type)) throw new Error('Изберете WebP, JPEG или PNG изображение.');
    if (file.size > maxInputSize) throw new Error('Оригиналното изображение трябва да е до 20 MB.');

    const image = await createImageBitmap(file);
    try {
      const ratio = Math.min(1, 1200 / Math.max(image.width, image.height));
      const width = Math.max(1, Math.round(image.width * ratio));
      const height = Math.max(1, Math.round(image.height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Браузърът не може да обработи изображението.');
      context.drawImage(image, 0, 0, width, height);

      const encode = (type: string) =>
        new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, 0.8));
      let blob = await encode('image/webp');
      if (blob?.type !== 'image/webp') {
        // Browsers without WebP encoding normally return PNG. Keep transparency for graphics.
        if (file.type === 'image/jpeg') {
          blob = await encode('image/jpeg') ?? blob;
        } else if (!blob) {
          blob = await encode('image/png');
        }
      }
      if (!blob || !allowedTypes.has(blob.type)) throw new Error('Изображението не може да се преобразува.');
      if (blob.size >= maxImageSize) throw new Error('Оптимизираното изображение трябва да е под 5 MB.');
      return { blob, width, height, originalSize: file.size, optimizedSize: blob.size };
    } finally {
      image.close();
    }
  }

  async upload(recipeId: string, image: Blob, replacingExisting = false): Promise<string> {
    const { getFirebaseStorage, ref, uploadBytes } = await import('../../core/firebase/storage.client');
    const storage = getFirebaseStorage();
    if (!storage) throw new Error('Firebase Storage не е конфигуриран за тази среда.');
    const suffix = replacingExisting ? `-${crypto.randomUUID()}` : '';
    if (!allowedTypes.has(image.type)) throw new Error('Неподдържан формат на изображението.');
    const extension = image.type === 'image/jpeg' ? 'jpg' : image.type.slice(6);
    const imageRef = ref(storage, `recipe-images/${recipeId}/main${suffix}.${extension}`);
    await uploadBytes(imageRef, image, { contentType: image.type });
    return imageRef.fullPath;
  }

  async delete(path: string): Promise<void> {
    const { getFirebaseStorage, ref, deleteObject } = await import('../../core/firebase/storage.client');
    const storage = getFirebaseStorage();
    if (!storage) throw new Error('Firebase Storage не е конфигуриран за тази среда.');
    await deleteObject(ref(storage, path));
  }

  async downloadUrl(path: string): Promise<string> {
    const { getFirebaseStorage, ref, getDownloadURL } = await import('../../core/firebase/storage.client');
    const storage = getFirebaseStorage();
    if (!storage) throw new Error('Firebase Storage не е конфигуриран за тази среда.');
    return getDownloadURL(ref(storage, path));
  }
}
