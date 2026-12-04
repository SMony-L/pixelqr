export type Ecc = 'L' | 'M' | 'Q' | 'H';

export function sizeOf(version: number): number {
  return 17 + 4 * version;
}

/** Centre coordinates (row and column share the same list) of the alignment patterns. */
export function alignmentCenters(version: number): number[] {
  if (version === 1) return [];
  const size = sizeOf(version);
  const count = Math.floor(version / 7) + 2;
  const step = version === 32 ? 26 : Math.ceil((size - 13) / (2 * count - 2)) * 2;
  const centers = [6];
  for (let i = count - 2; i >= 0; i--) centers.push(size - 7 - i * step);
  return centers;
}

/** True for modules that belong to a QR function pattern rather than to data or error correction. */
export function isFunctionModule(version: number, row: number, col: number): boolean {
  const size = sizeOf(version);
  // Finder patterns, their separators, and the format information next to them.
  if (row < 9 && col < 9) return true;
  if (row < 9 && col >= size - 8) return true;
  if (row >= size - 8 && col < 9) return true;
  // Timing patterns.
  if (row === 6 || col === 6) return true;
  // Version information blocks.
  if (version >= 7) {
    if (row < 6 && col >= size - 11 && col < size - 8) return true;
    if (col < 6 && row >= size - 11 && row < size - 8) return true;
  }
  // Alignment patterns.
  const centers = alignmentCenters(version);
  const last = centers.length - 1;
  for (let i = 0; i <= last; i++) {
    for (let j = 0; j <= last; j++) {
      const skip = (i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0);
      if (skip) continue;
      const cr = centers[i] as number;
      const cc = centers[j] as number;
      if (Math.abs(row - cr) <= 2 && Math.abs(col - cc) <= 2) return true;
    }
  }
  return false;
}

/** The three 7x7 finder patterns, as top-left module coordinates. */
export function finderOrigins(version: number): Array<{ row: number; col: number }> {
  const size = sizeOf(version);
  return [
    { row: 0, col: 0 },
    { row: 0, col: size - 7 },
    { row: size - 7, col: 0 },
  ];
}

export function isFinderModule(version: number, row: number, col: number): boolean {
  const size = sizeOf(version);
  const inBand = (v: number) => v < 7;
  const inFar = (v: number) => v >= size - 7;
  return (inBand(row) && inBand(col)) || (inBand(row) && inFar(col)) || (inFar(row) && inBand(col));
}
