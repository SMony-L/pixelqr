import { clampDark, mix, rgbToHex } from './color';
import { encodeQr, type Ecc, type QrMatrix } from './qr';
import { isFinderModule, isFunctionModule, finderOrigins } from './layout';
import { paletteById, type Palette } from './palettes';
import { SPRITE_SIZE, sampleCell, spriteById, spritePixels, type PixelSource, type SpritePixels } from './sprites';

export type Shape = 'pixel' | 'tile' | 'bead';
export type ColorMode = 'solid' | 'speckle' | 'bands' | 'image';

export interface Style {
  paletteId: string;
  shape: Shape;
  mode: ColorMode;
  ecc: Ecc | 'auto';
  /** 'none', 'custom', or a preset sprite id. */
  sprite: string;
  customSprite: SpritePixels | null;
  image: PixelSource | null;
}

export const DEFAULT_STYLE: Style = {
  paletteId: 'blueberry',
  shape: 'bead',
  mode: 'speckle',
  ecc: 'auto',
  sprite: 'heart',
  customSprite: null,
  image: null,
};

/** Quiet zone, in modules. The QR spec asks for 4. */
export const QUIET = 4;
/** The sprite sits inside a one-module light margin. */
export const SPRITE_MARGIN = 1;
export const CLEAR_SIZE = SPRITE_SIZE + SPRITE_MARGIN * 2;
/** Smallest symbol that can hold the cleared centre without exceeding ~12.5% of its modules. */
export const MIN_VERSION_WITH_SPRITE = 4;
/** Dark modules are clamped to this OKLab lightness so contrast against the light plate stays above 4.5:1. */
export const MAX_DARK_LIGHTNESS = 0.42;

export interface Fill {
  row: number;
  col: number;
  color: string;
}

export interface Scene {
  /** Modules per side, without the quiet zone. */
  size: number;
  quiet: number;
  shape: Shape;
  plate: string;
  /** Faint dot drawn in light modules, bead shape only. */
  peg: string | null;
  fills: Fill[];
  pegs: Array<{ row: number; col: number }>;
  finders: Array<{ row: number; col: number }>;
  finderColor: string;
  sprite: { row: number; col: number; size: number; pixels: SpritePixels } | null;
}

export interface Built {
  matrix: QrMatrix;
  scene: Scene;
  palette: Palette;
}

export function activeSprite(style: Style, palette: Palette): SpritePixels | null {
  if (style.sprite === 'none') return null;
  if (style.sprite === 'custom') return style.customSprite;
  return spritePixels(spriteById(style.sprite), palette);
}

/** Resolve the error-correction level. A centerpiece needs at least Q; 'auto' picks H for it and Q otherwise. */
export function resolveEcc(style: Style, hasSprite: boolean): Ecc {
  if (style.ecc === 'auto') return hasSprite ? 'H' : 'Q';
  if (hasSprite && (style.ecc === 'L' || style.ecc === 'M')) return 'Q';
  return style.ecc;
}

function hash(row: number, col: number): number {
  let h = Math.imul(row + 1, 73856093) ^ Math.imul(col + 1, 19349663);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function darkColor(style: Style, palette: Palette, row: number, col: number, size: number): string {
  const darks = palette.dark;
  const base = darks[0] as string;
  switch (style.mode) {
    case 'speckle':
      return darks[hash(row, col) % darks.length] as string;
    case 'bands':
      return darks[Math.floor((row + col) / 5) % darks.length] as string;
    case 'image': {
      if (!style.image) return base;
      const px = sampleCell(style.image, col / size, row / size, (col + 1) / size, (row + 1) / size);
      return px ? clampDark(rgbToHex(px), MAX_DARK_LIGHTNESS) : base;
    }
    default:
      return base;
  }
}

export function buildScene(matrix: QrMatrix, style: Style, palette: Palette, sprite: SpritePixels | null): Scene {
  const { size, version } = matrix;
  const origin = sprite ? (size - CLEAR_SIZE) / 2 : -1;
  const cleared = (r: number, c: number) =>
    sprite !== null && r >= origin && r < origin + CLEAR_SIZE && c >= origin && c < origin + CLEAR_SIZE;

  const finderColor = palette.dark[0] as string;
  const fills: Fill[] = [];
  const pegs: Array<{ row: number; col: number }> = [];

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (isFinderModule(version, row, col) || cleared(row, col)) continue;
      if (matrix.dark[row * size + col]) {
        const color = isFunctionModule(version, row, col) ? finderColor : darkColor(style, palette, row, col, size);
        fills.push({ row, col, color });
      } else if (style.shape === 'bead') {
        pegs.push({ row, col });
      }
    }
  }

  return {
    size,
    quiet: QUIET,
    shape: style.shape,
    plate: palette.light,
    peg: style.shape === 'bead' ? mix(palette.light, finderColor, 0.1) : null,
    fills,
    pegs,
    finders: finderOrigins(version),
    finderColor,
    sprite: sprite ? { row: origin + SPRITE_MARGIN, col: origin + SPRITE_MARGIN, size: SPRITE_SIZE, pixels: sprite } : null,
  };
}

/** Encode `text` and turn it into a drawable scene. Throws QrCapacityError when it does not fit. */
export function makeCode(text: string, style: Style): Built {
  const palette = paletteById(style.paletteId);
  const sprite = activeSprite(style, palette);
  const ecc = resolveEcc(style, sprite !== null);
  const matrix = encodeQr(text, ecc, sprite ? MIN_VERSION_WITH_SPRITE : 1);
  return { matrix, scene: buildScene(matrix, style, palette, sprite), palette };
}
