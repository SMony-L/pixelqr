import { drawScene, type Ctx2D } from '../render/canvas';
import { mix } from '../core/color';
import type { Palette } from '../core/palettes';
import type { Scene, Shape } from '../core/scene';
import type { SpritePixels } from '../core/sprites';
import { SPRITE_SIZE } from '../core/sprites';
import { h, type Child } from './dom';

export interface Option<T extends string> {
  value: T;
  /** Spoken name. Visible too unless `face` replaces it. */
  label: string;
  face?: Child;
  note?: string;
  disabled?: boolean;
}

export interface Group<T extends string> {
  root: HTMLFieldSetElement;
  set(value: T): void;
  setDisabled(value: T, disabled: boolean): void;
}

/**
 * A fieldset of native radio buttons. The browser provides arrow-key movement, grouping and
 * screen-reader semantics, so there is no custom keyboard handling to get wrong.
 */
export function radioGroup<T extends string>(
  name: string,
  legend: string,
  options: Array<Option<T>>,
  onChange: (value: T) => void,
  className = '',
): Group<T> {
  const inputs = new Map<T, HTMLInputElement>();
  const items = options.map((option) => {
    const input = h('input', {
      type: 'radio',
      name,
      value: option.value,
      class: 'choice-input',
      disabled: option.disabled,
      on: { change: () => input.checked && onChange(option.value) },
    });
    inputs.set(option.value, input);
    return h(
      'label',
      { class: 'choice' },
      input,
      h(
        'span',
        { class: 'choice-face' },
        option.face ?? null,
        h('span', { class: option.face ? 'choice-name' : 'choice-text' }, option.label),
        option.note ? h('span', { class: 'choice-note' }, option.note) : null,
      ),
    );
  });
  const root = h('fieldset', { class: `compartment ${className}`.trim() }, h('legend', {}, legend), h('div', { class: 'choices' }, ...items));
  return {
    root,
    set(value) {
      for (const [v, input] of inputs) input.checked = v === value;
    },
    setDisabled(value, disabled) {
      const input = inputs.get(value);
      if (input) input.disabled = disabled;
    },
  };
}

/** A small pile of the palette's own colors. */
export function heap(palette: Palette): HTMLElement {
  const colors = [...palette.dark.slice(0, 3), palette.accent, palette.accent2, palette.light];
  const dots = colors.map((color) => {
    const dot = h('i', { class: 'bead-dot' });
    dot.style.setProperty('background-color', color);
    return dot;
  });
  return h('span', { class: 'heap', 'aria-hidden': 'true' }, ...dots);
}

/** Draw a real 4x4 sample with the same renderer the code uses, so the swatch matches what you get. */
export function drawShapeGlyph(canvas: HTMLCanvasElement, shape: Shape, palette: Palette): void {
  const size = 4;
  const fills: Scene['fills'] = [];
  const pegs: Scene['pegs'] = [];
  const finderColor = palette.dark[0] ?? '#000000';
  const dark = palette.dark[1] ?? finderColor;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if ((row + col) % 2 === 0 || (row === 1 && col === 1)) fills.push({ row, col, color: dark });
      else if (shape === 'bead') pegs.push({ row, col });
    }
  }
  const scene: Scene = {
    size,
    quiet: 0,
    shape,
    plate: palette.light,
    peg: shape === 'bead' ? mix(palette.light, finderColor, 0.18) : null,
    fills,
    pegs,
    finders: [],
    finderColor,
    sprite: null,
  };
  const ppm = canvas.width / size;
  const ctx = canvas.getContext('2d');
  if (ctx) drawScene(ctx as unknown as Ctx2D, scene, ppm);
}

/** One pixel per sprite cell. CSS scales it up with nearest-neighbour sampling. */
export function drawSpriteThumb(canvas: HTMLCanvasElement, pixels: SpritePixels | null, plate: string): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = plate;
  ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  if (!pixels) return;
  pixels.forEach((color, index) => {
    if (!color) return;
    ctx.fillStyle = color;
    ctx.fillRect(index % SPRITE_SIZE, Math.floor(index / SPRITE_SIZE), 1, 1);
  });
}
