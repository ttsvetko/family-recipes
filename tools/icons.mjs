import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

await mkdir('public/icons', { recursive: true });
const master = 'tools/basil-pot.png';
const artwork = { left: 84, top: 91, width: 1080, height: 1080 };

for (const size of [32, 180, 192, 512]) {
  await sharp(master).extract(artwork).resize(size).png({ palette: true })
    .toFile(`public/icons/app-${size}.png`);
  if (size >= 192) {
    // Preserve the full margin so the handles and steam survive circular masks.
    await sharp(master).resize(size).png({ palette: true })
      .toFile(`public/icons/mask-${size}.png`);
  }
}
