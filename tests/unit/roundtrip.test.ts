import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readBarcodes } from 'zxing-wasm/reader';
import { PALETTES } from '../../src/core/palettes';
import { DEFAULT_STYLE, makeCode, type ColorMode, type Shape, type Style } from '../../src/core/scene';
import { SPRITES, spriteFromSource, type PixelSource } from '../../src/core/sprites';
import { QrCapacityError } from '../../src/core/qr';
import { decodeRaster, verifyScene, type Raster } from '../../src/core/verify';
import { sceneToSvg } from '../../src/render/svg';
import { nodePlatform } from '../helpers/node-platform';

const URLS = [
  'https://a.co/',
  'https://example.com/hello',
  'https://www.example.org/products/summer-collection-2026?utm_source=poster&utm_medium=print&ref=qr#details',
  `https://example.com/${'long-path-segment/'.repeat(14)}`,
];
const SHAPES: Shape[] = ['pixel', 'tile', 'bead'];
const MODES: ColorMode[] = ['solid', 'speckle', 'bands'];

type Verification = Awaited<ReturnType<typeof verifyScene>>;
type CheckName = 'crisp' | 'small' | 'blurred' | 'compressed';

/**
 * The contract. A clean render must always decode, because that is the download gate.
 * Blur and JPEG damage must not break ordinary links (up to ~105 chars). jsQR is a weaker decoder than a phone's,
 * so the 4px-per-module check is only required for the square shapes; ZXing covers it for every shape below.
 */
function required(url: string, shape: Shape): CheckName[] {
  const names: CheckName[] = ['crisp'];
  if (url.length <= 105) names.push('blurred', 'compressed');
  if (url.length <= 105 && shape !== 'bead') names.push('small');
  return names;
}

function describeFailure(label: string, v: Verification, names: CheckName[]): string | null {
  const bad = names.filter((k) => v[k] && !v[k]!.ok);
  return bad.length ? `${label}: ${bad.join(', ')}` : null;
}

async function zxing(raster: Raster): Promise<string | null> {
  const results = await readBarcodes(
    { data: raster.data, width: raster.width, height: raster.height, colorSpace: 'srgb' } as ImageData,
    { formats: ['QRCode'], tryHarder: false, tryRotate: false, tryInvert: false },
  );
  return results[0]?.text ?? null;
}

describe('rendered codes decode', () => {
  for (const palette of PALETTES) {
    it(`${palette.name}: every shape, color mode, centerpiece and link length scans (jsQR: clean, small, blurred, JPEG)`, async () => {
      const failures: string[] = [];
      const urls = palette.id === 'licorice' ? URLS : [URLS[1] as string, URLS[2] as string];
      for (const url of urls) {
        for (const shape of SHAPES) {
          for (const mode of MODES) {
            for (const sprite of ['none', 'heart']) {
              const style: Style = { ...DEFAULT_STYLE, paletteId: palette.id, shape, mode, sprite };
              const { scene } = makeCode(url, style);
              const v = await verifyScene(scene, url, nodePlatform);
              const fail = describeFailure(`${url.length}ch ${shape} ${mode} ${sprite}`, v, required(url, shape));
              if (fail) failures.push(fail);
            }
          }
        }
      }
      assert.deepEqual(failures, []);
    });
  }

  it('every built-in centerpiece scans in every shape', async () => {
    const failures: string[] = [];
    for (const sprite of SPRITES) {
      for (const shape of SHAPES) {
        for (const paletteId of ['licorice', 'blueberry', 'tomato', 'confetti']) {
          const url = 'https://example.com/hello';
          const { scene } = makeCode(url, { ...DEFAULT_STYLE, paletteId, shape, sprite: sprite.id });
          const v = await verifyScene(scene, url, nodePlatform);
          const fail = describeFailure(`${sprite.id} ${shape} ${paletteId}`, v, required(url, shape));
          if (fail) failures.push(fail);
        }
      }
    }
    assert.deepEqual(failures, []);
  });

  it('picture-tinted codes and picture centerpieces scan', async () => {
    const width = 64;
    const height = 64;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        // Loud, light colors on purpose: the tint must still end up dark enough to scan.
        data[i] = 255;
        data[i + 1] = x * 4;
        data[i + 2] = 255 - y * 4;
        data[i + 3] = 255;
      }
    }
    const image: PixelSource = { width, height, data };
    const failures: string[] = [];
    for (const shape of SHAPES) {
      const url = 'https://example.com/hello';
      const style: Style = { ...DEFAULT_STYLE, shape, mode: 'image', image, sprite: 'custom', customSprite: spriteFromSource(image) };
      const { scene } = makeCode(url, style);
      const v = await verifyScene(scene, url, nodePlatform);
      const fail = describeFailure(shape, v, required(url, shape));
      if (fail) failures.push(fail);
    }
    assert.deepEqual(failures, []);
  });

  it('an independent decoder (ZXing) reads the same codes', async () => {
    const failures: string[] = [];
    for (const palette of PALETTES) {
      for (const shape of SHAPES) {
        for (const sprite of ['none', 'star']) {
          for (const url of [URLS[1] as string, URLS[2] as string]) {
            const { scene } = makeCode(url, { ...DEFAULT_STYLE, paletteId: palette.id, shape, mode: 'speckle', sprite });
            for (const ppm of [4, 10]) {
              const text = await zxing(nodePlatform.renderScene(scene, ppm));
              if (text !== url) failures.push(`${palette.id} ${shape} ${sprite} ${url.length}ch @${ppm}px -> ${text}`);
            }
          }
        }
      }
    }
    assert.deepEqual(failures, []);
  });

  it('the SVG export decodes too', async () => {
    const failures: string[] = [];
    for (const shape of SHAPES) {
      for (const sprite of ['none', 'crown']) {
        const url = 'https://example.com/hello';
        const { scene } = makeCode(url, { ...DEFAULT_STYLE, shape, sprite });
        const side = (scene.size + scene.quiet * 2) * 8;
        const svg = sceneToSvg(scene, { pixels: side, title: url });
        const image = await loadImage(Buffer.from(svg));
        const canvas = createCanvas(side, side);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0, side, side);
        const px = ctx.getImageData(0, 0, side, side);
        const raster: Raster = { width: side, height: side, data: new Uint8ClampedArray(px.data) };
        if (!decodeRaster(raster, url).ok) failures.push(`jsQR ${shape} ${sprite}`);
        if ((await zxing(raster)) !== url) failures.push(`zxing ${shape} ${sprite}`);
      }
    }
    assert.deepEqual(failures, []);
  });

  it('refuses a link that cannot fit instead of producing a broken code', () => {
    assert.throws(() => makeCode(`https://example.com/${'a'.repeat(2000)}`, { ...DEFAULT_STYLE, sprite: 'heart' }), QrCapacityError);
  });
});
