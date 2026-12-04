export type Rgb = [number, number, number];

const HEX = /^#[0-9a-f]{6}$/i;

export function isHexColor(value: string): boolean {
  return HEX.test(value);
}

export function hexToRgb(hex: string): Rgb {
  if (!HEX.test(hex)) throw new Error(`Invalid color: ${hex}`);
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

export function rgbToHex([r, g, b]: Rgb): string {
  const part = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

const toLinear = (v: number) => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (v: number) => {
  const c = Math.max(0, Math.min(1, v));
  return 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
};

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

interface Lab {
  L: number;
  a: number;
  b: number;
}

function rgbToOklab([r, g, b]: Rgb): Lab {
  const lr = toLinear(r);
  const lg = toLinear(g);
  const lb = toLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

function oklabToLinear({ L, a, b }: Lab): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = ([r, g, b]: Rgb) => [r, g, b].every((v) => v >= -0.0005 && v <= 1.0005);

function oklabToRgb(lab: Lab): Rgb {
  let k = 1;
  let lin = oklabToLinear(lab);
  // Walk chroma down until the color fits inside sRGB, keeping the requested lightness.
  for (let i = 0; i < 12 && !inGamut(lin); i++) {
    k *= 0.85;
    lin = oklabToLinear({ L: lab.L, a: lab.a * k, b: lab.b * k });
  }
  return [fromLinear(lin[0]), fromLinear(lin[1]), fromLinear(lin[2])];
}

export function oklabLightness(hex: string): number {
  return rgbToOklab(hexToRgb(hex)).L;
}

/** Keep the hue, cap the lightness so the color is always safely "dark". */
export function clampDark(hex: string, maxL: number): string {
  const lab = rgbToOklab(hexToRgb(hex));
  if (lab.L <= maxL) return hex.toLowerCase();
  return rgbToHex(oklabToRgb({ ...lab, L: maxL }));
}

/** Keep the hue, raise the lightness so the color is always safely "light". */
export function clampLight(hex: string, minL: number): string {
  const lab = rgbToOklab(hexToRgb(hex));
  if (lab.L >= minL) return hex.toLowerCase();
  return rgbToHex(oklabToRgb({ ...lab, L: minL }));
}

/** Linear mix in sRGB, t = 0 gives `a`, t = 1 gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex([ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t]);
}
