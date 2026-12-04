import { isHexColor } from '../core/color';
import type { Scene } from '../core/scene';
import { buildLayers, type Op } from './geometry';

const num = (v: number) => String(Math.round(v * 1000) / 1000);

function pathData(ops: Op[]): string {
  const parts: string[] = [];
  for (const [kind, ...n] of ops) {
    parts.push(kind === 'Z' ? 'Z' : `${kind}${n.map(num).join(' ')}`);
  }
  return parts.join('');
}

function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&apos;';
    }
  });
}

export interface SvgOptions {
  /** Output width and height in CSS pixels. */
  pixels: number;
  /** Accessible title, usually the encoded link. */
  title: string;
}

/** Serialize a scene as a standalone SVG. Only numbers and validated #rrggbb colors reach the markup. */
export function sceneToSvg(scene: Scene, { pixels, title }: SvgOptions): string {
  const total = scene.size + scene.quiet * 2;
  const px = Math.max(1, Math.floor(pixels));
  const crisp = scene.shape === 'pixel' ? ' shape-rendering="crispEdges"' : '';
  const paths = buildLayers(scene).map((layer) => {
    if (!isHexColor(layer.color)) throw new Error(`Unsafe color in scene: ${layer.color}`);
    return `<path fill="${layer.color.toLowerCase()}" fill-rule="evenodd" d="${pathData(layer.ops)}"/>`;
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" role="img"${crisp}>` +
    `<title>${escapeXml(title)}</title>${paths.join('')}</svg>`
  );
}
