export interface Palette {
  id: string;
  name: string;
  /** Plate and light modules. */
  light: string;
  /** Dark module colors. The first is the darkest and is used for every function pattern. */
  dark: readonly string[];
  /** Sprite colors. They never decide what scans, so they can be bright. */
  accent: string;
  accent2: string;
}

export const PALETTES: readonly Palette[] = [
  { id: 'licorice', name: 'Licorice', light: '#ffffff', dark: ['#14141b'], accent: '#ff4d3d', accent2: '#ffc83d' },
  { id: 'blueberry', name: 'Blueberry', light: '#f3f6ff', dark: ['#17236b', '#1d3aa8', '#2b2f80'], accent: '#ff5a36', accent2: '#ffd23f' },
  { id: 'tomato', name: 'Tomato', light: '#fff5ee', dark: ['#4f0c10', '#a82219', '#6b1114'], accent: '#ffb100', accent2: '#2f7bff' },
  { id: 'fern', name: 'Fern', light: '#f2fbea', dark: ['#0d3a28', '#17583a', '#2d5f1c'], accent: '#ff6fa8', accent2: '#ffd23f' },
  { id: 'grape', name: 'Grape', light: '#faf2ff', dark: ['#34105a', '#552a96', '#701f66'], accent: '#35e0c0', accent2: '#ffd23f' },
  { id: 'teal', name: 'Lagoon', light: '#edfcfa', dark: ['#06384a', '#0a6376', '#124a43'], accent: '#ff6b4a', accent2: '#ffd23f' },
  { id: 'bubblegum', name: 'Bubblegum', light: '#fff0f6', dark: ['#4d0a28', '#9c1556', '#46186f'], accent: '#35c7ff', accent2: '#ffe14d' },
  { id: 'confetti', name: 'Confetti', light: '#ffffff', dark: ['#14213d', '#7a1417', '#0d3a28', '#34105a', '#6b3a00'], accent: '#ff4d8d', accent2: '#2fb8ff' },
];

export function paletteById(id: string): Palette {
  return PALETTES.find((p) => p.id === id) ?? (PALETTES[0] as Palette);
}
