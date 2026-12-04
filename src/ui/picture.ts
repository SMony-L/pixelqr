import { MAX_UPLOAD_BYTES, sniffImage } from '../core/upload';
import { spriteFromSource, type PixelSource, type SpritePixels } from '../core/sprites';

const SOURCE_SIDE = 128;

export interface Picture {
  source: PixelSource;
  sprite: SpritePixels;
  name: string;
}

export type PictureResult = { ok: true; picture: Picture } | { ok: false; error: string };

/**
 * Read an image the user picked. The file is identified from its bytes, size-checked, decoded with the
 * browser's own decoder, and reduced to 128x128 pixels. Nothing is uploaded and nothing is kept but those pixels.
 */
export async function readPicture(file: File): Promise<PictureResult> {
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: 'That image is over 5 MB. Pick a smaller one.' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const sniffed = sniffImage(bytes);
  if (!sniffed.ok) return { ok: false, error: sniffed.error };

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes], { type: sniffed.mime }));
  } catch {
    return { ok: false, error: 'This browser could not open that image.' };
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = SOURCE_SIDE;
    canvas.height = SOURCE_SIDE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return { ok: false, error: 'Canvas is not available in this browser.' };
    // Cover-crop to a square so the picture fills the center.
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, SOURCE_SIDE, SOURCE_SIDE);
    const pixels = ctx.getImageData(0, 0, SOURCE_SIDE, SOURCE_SIDE);
    const source: PixelSource = { width: SOURCE_SIDE, height: SOURCE_SIDE, data: pixels.data };
    return { ok: true, picture: { source, sprite: spriteFromSource(source), name: file.name.slice(0, 60) } };
  } finally {
    bitmap.close();
  }
}
