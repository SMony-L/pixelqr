import { drawScene, totalModules, type Ctx2D } from '../render/canvas';
import type { Raster, RasterPlatform } from '../core/verify';
import type { Scene } from '../core/scene';

function canvasOf(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function readPixels(ctx: CanvasRenderingContext2D, width: number, height: number): Raster {
  return { width, height, data: ctx.getImageData(0, 0, width, height).data };
}

/** Rasterize with a real canvas, the same path the PNG export uses. */
export function renderToCanvas(scene: Scene, pxPerModule: number): HTMLCanvasElement {
  const side = totalModules(scene) * pxPerModule;
  const canvas = canvasOf(side, side);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas is not available in this browser.');
  drawScene(ctx as unknown as Ctx2D, scene, pxPerModule);
  return canvas;
}

export const browserPlatform: RasterPlatform = {
  renderScene(scene, pxPerModule) {
    const canvas = renderToCanvas(scene, pxPerModule);
    const ctx = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
    return readPixels(ctx, canvas.width, canvas.height);
  },

  async jpegRoundTrip(raster, quality) {
    const canvas = canvasOf(raster.width, raster.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas is not available in this browser.');
    ctx.putImageData(new ImageData(new Uint8ClampedArray(raster.data), raster.width, raster.height), 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) throw new Error('JPEG encoding is not available in this browser.');
    const bitmap = await createImageBitmap(blob);
    try {
      ctx.drawImage(bitmap, 0, 0);
    } finally {
      bitmap.close();
    }
    return readPixels(ctx, raster.width, raster.height);
  },
};
