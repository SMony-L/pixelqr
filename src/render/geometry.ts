import { mix } from '../core/color';
import type { Scene } from '../core/scene';

/** Shared by the canvas and SVG renderers so both draw exactly the same shapes. */
export interface PathSink {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  cubicTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void;
  close(): void;
}

/** Control-point distance for a quarter circle drawn with one cubic curve. */
const KAPPA = 0.5522847498;

export function rect(s: PathSink, x: number, y: number, w: number, h: number): void {
  s.moveTo(x, y);
  s.lineTo(x + w, y);
  s.lineTo(x + w, y + h);
  s.lineTo(x, y + h);
  s.close();
}

export function roundRect(s: PathSink, x: number, y: number, w: number, h: number, r: number): void {
  const k = r * KAPPA;
  const x2 = x + w;
  const y2 = y + h;
  s.moveTo(x + r, y);
  s.lineTo(x2 - r, y);
  s.cubicTo(x2 - r + k, y, x2, y + r - k, x2, y + r);
  s.lineTo(x2, y2 - r);
  s.cubicTo(x2, y2 - r + k, x2 - r + k, y2, x2 - r, y2);
  s.lineTo(x + r, y2);
  s.cubicTo(x + r - k, y2, x, y2 - r + k, x, y2 - r);
  s.lineTo(x, y + r);
  s.cubicTo(x, y + r - k, x + r - k, y, x + r, y);
  s.close();
}

export function circle(s: PathSink, cx: number, cy: number, r: number): void {
  const k = r * KAPPA;
  s.moveTo(cx + r, cy);
  s.cubicTo(cx + r, cy + k, cx + k, cy + r, cx, cy + r);
  s.cubicTo(cx - k, cy + r, cx - r, cy + k, cx - r, cy);
  s.cubicTo(cx - r, cy - k, cx - k, cy - r, cx, cy - r);
  s.cubicTo(cx + k, cy - r, cx + r, cy - k, cx + r, cy);
  s.close();
}

export type Op = [kind: 'M' | 'L' | 'C' | 'Z', ...coords: number[]];

/** Records path operations in module units. */
export class PathRecorder implements PathSink {
  readonly ops: Op[] = [];
  moveTo(x: number, y: number): void {
    this.ops.push(['M', x, y]);
  }
  lineTo(x: number, y: number): void {
    this.ops.push(['L', x, y]);
  }
  cubicTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void {
    this.ops.push(['C', x1, y1, x2, y2, x, y]);
  }
  close(): void {
    this.ops.push(['Z']);
  }
}

export interface Layer {
  color: string;
  ops: Op[];
}

/**
 * Bead geometry: a round bead with a shaded hole, and a faint peg dot in empty cells.
 * Scanners read the middle of each module, so the hole stays dark and the peg stays near-white.
 */
const BEAD_R = 0.5;
const HOLE_R = 0.16;
const HOLE_SHADE = 0.45;
const PEG_R = 0.14;
/** Tile geometry: a rounded square that leaves a hairline gap. */
const TILE_INSET = 0.03;
const TILE_R = 0.2;

function drawCell(s: PathSink, shape: Scene['shape'], x: number, y: number): void {
  if (shape === 'pixel') {
    rect(s, x, y, 1, 1);
  } else if (shape === 'tile') {
    roundRect(s, x + TILE_INSET, y + TILE_INSET, 1 - TILE_INSET * 2, 1 - TILE_INSET * 2, TILE_R);
  } else {
    circle(s, x + 0.5, y + 0.5, BEAD_R);
  }
}

function drawFinder(s: PathSink, shape: Scene['shape'], x: number, y: number): void {
  if (shape === 'pixel') {
    rect(s, x, y, 7, 7);
    rect(s, x + 1, y + 1, 5, 5);
    rect(s, x + 2, y + 2, 3, 3);
  } else {
    roundRect(s, x, y, 7, 7, 1.6);
    roundRect(s, x + 1, y + 1, 5, 5, 0.9);
    roundRect(s, x + 2, y + 2, 3, 3, 0.8);
  }
}

/**
 * Turn a scene into colored layers in module units, quiet zone included.
 * Every layer is meant to be filled with the even-odd rule.
 */
export function buildLayers(scene: Scene): Layer[] {
  const q = scene.quiet;
  const total = scene.size + q * 2;
  const layers: Layer[] = [];

  const plate = new PathRecorder();
  rect(plate, 0, 0, total, total);
  layers.push({ color: scene.plate, ops: plate.ops });

  if (scene.peg && scene.pegs.length > 0) {
    const pegs = new PathRecorder();
    for (const p of scene.pegs) circle(pegs, p.col + q + 0.5, p.row + q + 0.5, PEG_R);
    layers.push({ color: scene.peg, ops: pegs.ops });
  }

  const byColor = new Map<string, PathRecorder>();
  const pathFor = (color: string) => {
    let rec = byColor.get(color);
    if (!rec) {
      rec = new PathRecorder();
      byColor.set(color, rec);
    }
    return rec;
  };

  const holes = new Map<string, PathRecorder>();
  for (const f of scene.fills) {
    drawCell(pathFor(f.color), scene.shape, f.col + q, f.row + q);
    if (scene.shape === 'bead') {
      const shade = mix(f.color, '#000000', HOLE_SHADE);
      let rec = holes.get(shade);
      if (!rec) {
        rec = new PathRecorder();
        holes.set(shade, rec);
      }
      circle(rec, f.col + q + 0.5, f.row + q + 0.5, HOLE_R);
    }
  }

  if (scene.sprite) {
    const { row, col, size, pixels } = scene.sprite;
    for (let i = 0; i < pixels.length; i++) {
      const color = pixels[i];
      if (!color) continue;
      drawCell(pathFor(color), scene.shape, col + (i % size) + q, row + Math.floor(i / size) + q);
    }
  }
  for (const [color, rec] of byColor) layers.push({ color, ops: rec.ops });
  for (const [color, rec] of holes) layers.push({ color, ops: rec.ops });

  const finders = new PathRecorder();
  for (const f of scene.finders) drawFinder(finders, scene.shape, f.col + q, f.row + q);
  layers.push({ color: scene.finderColor, ops: finders.ops });

  return layers;
}
