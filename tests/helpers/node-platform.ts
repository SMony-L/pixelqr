import { createCanvas, ImageData, loadImage } from '@napi-rs/canvas';
import { drawScene, totalModules, type Ctx2D } from '../../src/render/canvas';
import type { Raster, RasterPlatform } from '../../src/core/verify';
import type { Scene } from '../../src/core/scene';

/** Real canvas rasterizer for Node, backed by Skia. */
export const nodePlatform: RasterPlatform = {
  renderScene(scene: Scene, pxPerModule: number): Raster {
    const side = totalModules(scene) * pxPerModule;
    const canvas = createCanvas(side, side);
    const ctx = canvas.getContext('2d');
    drawScene(ctx as unknown as Ctx2D, scene, pxPerModule);
    const img = ctx.getImageData(0, 0, side, side);
    return { width: side, height: side, data: new Uint8ClampedArray(img.data) };
  },
  async jpegRoundTrip(raster: Raster, quality: number): Promise<Raster> {
    const canvas = createCanvas(raster.width, raster.height);
    const ctx = canvas.getContext('2d');
    ctx.putImageData(new ImageData(new Uint8ClampedArray(raster.data), raster.width, raster.height), 0, 0);
    const jpeg = canvas.toBuffer('image/jpeg', Math.round(quality * 100));
    const image = await loadImage(jpeg);
    const out = createCanvas(raster.width, raster.height);
    const octx = out.getContext('2d');
    octx.drawImage(image, 0, 0);
    const data = octx.getImageData(0, 0, raster.width, raster.height);
    return { width: raster.width, height: raster.height, data: new Uint8ClampedArray(data.data) };
  },
};
