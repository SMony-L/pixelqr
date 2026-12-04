import type { Scene } from '../core/scene';
import { buildLayers, type Layer } from './geometry';

/** The slice of CanvasRenderingContext2D the renderer needs, so Node canvases work in tests. */
export interface Ctx2D {
  fillStyle: string | CanvasGradient | CanvasPattern;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  bezierCurveTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void;
  closePath(): void;
  fill(rule?: 'evenodd' | 'nonzero'): void;
}

export function totalModules(scene: Scene): number {
  return scene.size + scene.quiet * 2;
}

export function drawLayers(ctx: Ctx2D, layers: Layer[], pxPerModule: number): void {
  const s = pxPerModule;
  for (const layer of layers) {
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    for (const [kind, ...n] of layer.ops) {
      if (kind === 'M') ctx.moveTo(n[0]! * s, n[1]! * s);
      else if (kind === 'L') ctx.lineTo(n[0]! * s, n[1]! * s);
      else if (kind === 'C') ctx.bezierCurveTo(n[0]! * s, n[1]! * s, n[2]! * s, n[3]! * s, n[4]! * s, n[5]! * s);
      else ctx.closePath();
    }
    ctx.fill('evenodd');
  }
}

/**
 * Paint a scene. Use a whole number of pixels per module so pixel-shape edges stay crisp.
 * The canvas must be totalModules(scene) * pxPerModule pixels on each side.
 */
export function drawScene(ctx: Ctx2D, scene: Scene, pxPerModule: number): void {
  drawLayers(ctx, buildLayers(scene), pxPerModule);
}
