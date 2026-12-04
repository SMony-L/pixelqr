import { totalModules } from '../render/canvas';
import { sceneToSvg } from '../render/svg';
import { decodeRaster } from '../core/verify';
import type { Scene } from '../core/scene';
import { renderToCanvas } from './platform';

export const EXPORT_SIZES = [
  { id: 512, label: 'Small', note: 'Chat, web' },
  { id: 1024, label: 'Medium', note: 'Slides, video' },
  { id: 2048, label: 'Large', note: 'Print' },
] as const;

/** Never go below this many pixels per module, even for dense codes, so every module stays readable. */
const MIN_EXPORT_PX = 4;

/** Whole pixels per module, so square modules stay sharp. Returns the real file size, which can differ from the target. */
export function exportDimensions(scene: Scene, target: number): { pxPerModule: number; side: number } {
  const total = totalModules(scene);
  const pxPerModule = Math.max(MIN_EXPORT_PX, Math.floor(target / total));
  return { pxPerModule, side: pxPerModule * total };
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the image file.'))), type);
  });
}

/** Render the PNG and decode it once more before handing it over, so the file itself is proven to scan. */
export async function makePng(scene: Scene, url: string, target: number): Promise<Blob> {
  const { pxPerModule } = exportDimensions(scene, target);
  const canvas = renderToCanvas(scene, pxPerModule);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  if (!decodeRaster({ width: canvas.width, height: canvas.height, data: pixels.data }, url).ok) {
    throw new Error('The saved image did not scan, so it was not downloaded. Try the SVG or a different look.');
  }
  return toBlob(canvas, 'image/png');
}

export function makeSvg(scene: Scene, url: string, target: number): Blob {
  const { side } = exportDimensions(scene, target);
  return new Blob([sceneToSvg(scene, { pixels: side, title: `Pixel code for ${url}` })], { type: 'image/svg+xml' });
}

export function fileStem(host: string): string {
  const safe = host.toLowerCase().replace(/[^a-z0-9.-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
  return `pixelcode-${safe || 'link'}`;
}

export function download(blob: Blob, filename: string): void {
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30_000);
}
