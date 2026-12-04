import type { Scene, Style } from './scene';
import { verifyScene, type RasterPlatform, type Verification } from './verify';

export interface Fix {
  style: Style;
  /** What changed, in plain words. */
  changes: string[];
  verification: Verification;
}

/** True when the code survives every stress test the platform can run, not only the clean one. */
export function isRobust(v: Verification): boolean {
  return v.crisp.ok && v.small.ok && v.blurred.ok && (v.compressed?.ok ?? true);
}

/** A clean decode counts most, then each stress test. */
export function score(v: Verification): number {
  return (v.crisp.ok ? 100 : 0) + (v.small.ok ? 1 : 0) + (v.blurred.ok ? 1 : 0) + (v.compressed?.ok ? 1 : 0);
}

/**
 * Try progressively simpler looks until one scans. Each step keeps the earlier ones, so the result
 * stays as close to what the user picked as possible. Returns null when nothing beats the start.
 * `makeScene` may throw when a look does not fit the link; that step is skipped.
 */
export async function findScannableStyle(
  url: string,
  start: Style,
  makeScene: (style: Style) => Scene,
  platform: RasterPlatform,
  signal?: AbortSignal,
  startVerification?: Verification,
): Promise<Fix | null> {
  const steps: Array<{ note: string; apply: (s: Style) => Style | null }> = [
    { note: 'rounded tiles instead of beads', apply: (s) => (s.shape === 'bead' ? { ...s, shape: 'tile' } : null) },
    { note: 'square pixels', apply: (s) => (s.shape !== 'pixel' ? { ...s, shape: 'pixel' } : null) },
    { note: 'one solid color', apply: (s) => (s.mode !== 'solid' ? { ...s, mode: 'solid' } : null) },
    { note: 'no center picture', apply: (s) => (s.sprite !== 'none' ? { ...s, sprite: 'none' } : null) },
    { note: 'maximum error correction', apply: (s) => (s.ecc !== 'H' ? { ...s, ecc: 'H' } : null) },
  ];

  const baseline = startVerification ?? (await verifyScene(makeScene(start), url, platform, signal));
  if (isRobust(baseline)) return null;
  let best: Fix | null = null;
  let bestScore = score(baseline);
  let style = start;
  const changes: string[] = [];

  for (const step of steps) {
    const next = step.apply(style);
    if (!next) continue;
    let verification: Verification;
    try {
      verification = await verifyScene(makeScene(next), url, platform, signal);
    } catch (error) {
      if (signal?.aborted) throw error;
      continue;
    }
    style = next;
    changes.push(step.note);
    const s = score(verification);
    if (s > bestScore) {
      bestScore = s;
      best = { style, changes: [...changes], verification };
    }
    if (isRobust(verification)) return { style, changes: [...changes], verification };
  }
  return best;
}
