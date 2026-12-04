import type { Palette } from './palettes';
import { rgbToHex } from './color';

export const SPRITE_SIZE = 9;

export interface SpriteDef {
  id: string;
  name: string;
  /** 9 rows of 9 characters. o = outline, a = accent, b = accent 2, w = highlight, . = empty. */
  rows: readonly string[];
}

export const SPRITES: readonly SpriteDef[] = [
  {
    id: 'heart',
    name: 'Heart',
    rows: ['.........', '.aaa.aaa.', 'aawaaaaaa', 'aaaaaaaaa', 'aaaaaaaaa', '.aaaaaaa.', '..aaaaa..', '...aaa...', '....a....'],
  },
  {
    id: 'star',
    name: 'Star',
    rows: ['....b....', '....b....', '...bbb...', 'bbbbwbbbb', '.bbbbbbb.', '..bbbbb..', '..bbbbb..', '.bbb.bbb.', '.bb...bb.'],
  },
  {
    id: 'play',
    name: 'Play',
    rows: ['.ooooooo.', 'oaaaaaaao', 'oawaaaaao', 'oawwaaaao', 'oawwwaaao', 'oawwaaaao', 'oawaaaaao', 'oaaaaaaao', '.ooooooo.'],
  },
  {
    id: 'bolt',
    name: 'Bolt',
    rows: ['......bb.', '.....bb..', '....bb...', '...bbbbb.', '.....bb..', '....bb...', '...bb....', '..bb.....', '..b......'],
  },
  {
    id: 'smile',
    name: 'Smile',
    rows: ['..ooooo..', '.obbbbbo.', 'obbbbbbbo', 'obobbbobo', 'obbbbbbbo', 'obobbbobo', 'obboooboo', '.obbbbbo.', '..ooooo..'],
  },
  {
    id: 'crown',
    name: 'Crown',
    rows: ['.........', 'b...b...b', 'bb.bbb.bb', 'bbbbbbbbb', 'bbabbbabb', 'bbbbbbbbb', '.ooooooo.', '.........', '.........'],
  },
];

export function spriteById(id: string): SpriteDef {
  return SPRITES.find((s) => s.id === id) ?? (SPRITES[0] as SpriteDef);
}

export type SpritePixels = Array<string | null>;

/** Resolve a sprite's roles into colors for a palette. */
export function spritePixels(def: SpriteDef, palette: Palette): SpritePixels {
  const colors: Record<string, string> = {
    o: palette.dark[0] as string,
    a: palette.accent,
    b: palette.accent2,
    w: '#ffffff',
  };
  const out: SpritePixels = [];
  for (const row of def.rows) {
    for (const ch of row) out.push(colors[ch] ?? null);
  }
  return out;
}

/** RGBA pixels, row-major, as produced by canvas getImageData. */
export interface PixelSource {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** Average the pixels under one cell of a coarse grid. Returns null when the cell is mostly transparent. */
export function sampleCell(src: PixelSource, u0: number, v0: number, u1: number, v1: number): [number, number, number] | null {
  const x0 = Math.max(0, Math.min(src.width - 1, Math.floor(u0 * src.width)));
  const y0 = Math.max(0, Math.min(src.height - 1, Math.floor(v0 * src.height)));
  const x1 = Math.max(x0 + 1, Math.min(src.width, Math.ceil(u1 * src.width)));
  const y1 = Math.max(y0 + 1, Math.min(src.height, Math.ceil(v1 * src.height)));
  let r = 0;
  let g = 0;
  let b = 0;
  let weight = 0;
  let total = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * src.width + x) * 4;
      const a = (src.data[i + 3] as number) / 255;
      total += 1;
      weight += a;
      r += (src.data[i] as number) * a;
      g += (src.data[i + 1] as number) * a;
      b += (src.data[i + 2] as number) * a;
    }
  }
  if (weight === 0 || weight / total < 0.5) return null;
  return [r / weight, g / weight, b / weight];
}

const LEVELS = 4;
const posterize = (v: number) => Math.round((Math.round((v / 255) * (LEVELS - 1)) / (LEVELS - 1)) * 255);

/** Turn any picture into a 9x9, 64-color sprite. */
export function spriteFromSource(src: PixelSource): SpritePixels {
  const out: SpritePixels = [];
  for (let y = 0; y < SPRITE_SIZE; y++) {
    for (let x = 0; x < SPRITE_SIZE; x++) {
      const px = sampleCell(src, x / SPRITE_SIZE, y / SPRITE_SIZE, (x + 1) / SPRITE_SIZE, (y + 1) / SPRITE_SIZE);
      out.push(px ? rgbToHex([posterize(px[0]), posterize(px[1]), posterize(px[2])]) : null);
    }
  }
  return out;
}
