import jsQR from 'jsqr';
import type { Scene } from './scene';

export interface Raster {
  width: number;
  height: number;
  /** RGBA, row-major. */
  data: Uint8ClampedArray;
}

/** Everything that needs a real canvas lives behind this, so the checks run in the browser and in Node tests. */
export interface RasterPlatform {
  renderScene(scene: Scene, pxPerModule: number): Raster;
  /** Optional. Encode as JPEG and decode again, to mimic a compressed photo or chat upload. */
  jpegRoundTrip?(raster: Raster, quality: number): Promise<Raster>;
}

export interface Check {
  ok: boolean;
  /** What a scanner read, or null when it read nothing. */
  decoded: string | null;
}

export interface Verification {
  /** Clean render at a comfortable size. This is the gate for downloading. */
  crisp: Check;
  /** The code shrunk to roughly what a small print or a far-away screen gives a camera. */
  small: Check;
  /** Soft focus. */
  blurred: Check;
  /** Heavy JPEG compression. null when the platform cannot do it. */
  compressed: Check | null;
}

export const CRISP_PX = 10;
export const SMALL_PX = 4;
const BLUR_PX = 8;
const JPEG_PX = 6;
const JPEG_QUALITY = 0.3;

export function decodeRaster(raster: Raster, expected: string): Check {
  const hit = jsQR(raster.data, raster.width, raster.height, { inversionAttempts: 'dontInvert' });
  const decoded = hit ? hit.data : null;
  return { ok: decoded === expected, decoded };
}

/** One 3x3 box blur pass with clamped edges. */
export function boxBlur(src: Raster): Raster {
  const { width, height } = src;
  const out = new Uint8ClampedArray(src.data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = Math.min(height - 1, Math.max(0, y + dy));
        for (let dx = -1; dx <= 1; dx++) {
          const xx = Math.min(width - 1, Math.max(0, x + dx));
          const i = (yy * width + xx) * 4;
          r += src.data[i] as number;
          g += src.data[i + 1] as number;
          b += src.data[i + 2] as number;
        }
      }
      const o = (y * width + x) * 4;
      out[o] = r / 9;
      out[o + 1] = g / 9;
      out[o + 2] = b / 9;
      out[o + 3] = 255;
    }
  }
  return { width, height, data: out };
}

const nextTick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Decode the rendered code the way a scanner would. `expected` is the exact link that must come back.
 * Pass an AbortSignal to stop early when the design changes again.
 */
export async function verifyScene(
  scene: Scene,
  expected: string,
  platform: RasterPlatform,
  signal?: AbortSignal,
): Promise<Verification> {
  const crisp = decodeRaster(platform.renderScene(scene, CRISP_PX), expected);
  await nextTick();
  signal?.throwIfAborted();

  const small = decodeRaster(platform.renderScene(scene, SMALL_PX), expected);
  await nextTick();
  signal?.throwIfAborted();

  const blurred = decodeRaster(boxBlur(platform.renderScene(scene, BLUR_PX)), expected);
  await nextTick();
  signal?.throwIfAborted();

  let compressed: Check | null = null;
  if (platform.jpegRoundTrip) {
    compressed = decodeRaster(await platform.jpegRoundTrip(platform.renderScene(scene, JPEG_PX), JPEG_QUALITY), expected);
    signal?.throwIfAborted();
  }
  return { crisp, small, blurred, compressed };
}
