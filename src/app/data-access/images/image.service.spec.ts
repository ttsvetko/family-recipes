import { afterEach, expect, it, vi } from 'vitest';
import { ImageService } from './image.service';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  ['image/jpeg', 'image/webp', 'image/webp'],
  ['image/jpeg', 'image/png', 'image/jpeg'],
  ['image/png', 'image/png', 'image/png'],
  ['image/jpeg', null, 'image/jpeg'],
])('processes %s when WebP encoding returns %s', async (input, response, expected) => {
  vi.stubGlobal('createImageBitmap', async () => ({ width: 2400, height: 1600, close: vi.fn() }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback, format) => {
    const type = format === 'image/webp' ? response : format;
    callback(type ? new Blob(['photo'], { type }) : null);
  });
  const result = await new ImageService().process(new File(['photo'], 'photo', { type: input }));
  expect(result.blob.type).toBe(expected);
  expect([result.width, result.height]).toEqual([1200, 800]);
});
