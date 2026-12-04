import { PALETTES } from '../src/core/palettes';
import { DEFAULT_STYLE, makeCode, type Style } from '../src/core/scene';
import { SPRITES } from '../src/core/sprites';
import { verifyScene } from '../src/core/verify';
import { nodePlatform } from '../tests/helpers/node-platform';

const url = process.argv[2] ?? 'https://example.com/hello';
const rows: string[] = [];
let fail = 0;
for (const palette of PALETTES) {
  for (const shape of ['pixel', 'tile', 'bead'] as const) {
    for (const mode of ['solid', 'speckle', 'bands'] as const) {
      for (const sprite of ['none', 'heart']) {
        const style: Style = { ...DEFAULT_STYLE, paletteId: palette.id, shape, mode, sprite };
        const { scene } = makeCode(url, style);
        const v = await verifyScene(scene, url, nodePlatform);
        const flags = [v.crisp.ok, v.small.ok, v.blurred.ok, v.compressed?.ok].map((x) => (x ? '1' : '0')).join('');
        if (!v.crisp.ok) fail++;
        if (flags !== '1111') rows.push(`${palette.id} ${shape} ${mode} ${sprite} ${flags}`);
      }
    }
  }
}
console.log(rows.join('\n'));
console.log('crisp failures:', fail, 'sprites:', SPRITES.length);
