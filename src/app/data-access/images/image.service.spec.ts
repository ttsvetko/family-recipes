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

vi.mock('../../core/firebase/storage.client', () => ({
  getFirebaseStorage: () => ({}),
  ref: (_storage: unknown, fullPath: string) => ({ fullPath }),
  getDownloadURL: vi.fn(),
  uploadBytes: vi.fn(),
  deleteObject: vi.fn(),
}));

it('encodes three bounded variants and reports the total upload size', async () => {
  vi.stubGlobal('createImageBitmap', async () => ({width: 2400, height: 1600, close: vi.fn()}));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    {drawImage: vi.fn()} as unknown as CanvasRenderingContext2D
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function(this: HTMLCanvasElement, done, type) {
    done(new Blob([new Uint8Array(this.width)], {type}));
  });
  const result = await new ImageService().process(new File(['photo'], 'photo', {type:'image/jpeg'}));
  expect([result.blob.size, result.card?.size, result.thumb?.size]).toEqual([1200,640,320]);
  expect(result.optimizedSize).toBe(2160);
});

it('shares pending and successful URL lookups and retries after a failure', async () => {
  const {getDownloadURL} = await import('../../core/firebase/storage.client');
  vi.mocked(getDownloadURL).mockRejectedValueOnce(new Error('offline')).mockResolvedValue('url');
  const service = new ImageService();
  await expect(service.downloadUrl('photo')).rejects.toThrow('offline');
  const first = service.downloadUrl('photo');
  expect(service.downloadUrl('photo')).toBe(first);
  await first;
  expect(await service.downloadUrl('photo')).toBe('url');
  expect(getDownloadURL).toHaveBeenCalledTimes(2);
});

it('cleans up partial uploads and sets cache headers on versioned files', async () => {
  const {uploadBytes, deleteObject} = await import('../../core/firebase/storage.client');
  vi.mocked(uploadBytes).mockResolvedValueOnce({} as Awaited<ReturnType<typeof uploadBytes>>)
    .mockRejectedValueOnce(new Error('offline'));
  const blob = new Blob(['image'], {type:'image/webp'});
  await expect(new ImageService().upload('a', {blob, card:blob, width:800,height:800,originalSize:12,optimizedSize:10}))
    .rejects.toThrow('offline');
  const [main,,metadata] = vi.mocked(uploadBytes).mock.calls[0]!;
  expect(metadata?.cacheControl).toContain('immutable');
  expect(main.fullPath).toMatch(/^recipe-images\/a\/main-.+\.webp$/);
  expect(deleteObject).toHaveBeenCalledExactlyOnceWith(main);
});
