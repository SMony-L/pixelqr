import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { clampDark, clampLight, contrast, hexToRgb, isHexColor, oklabLightness } from '../../src/core/color';
import { PALETTES } from '../../src/core/palettes';
import { MAX_DARK_LIGHTNESS } from '../../src/core/scene';

describe('color', () => {
  it('computes WCAG contrast', () => {
    assert.equal(contrast('#000000', '#ffffff').toFixed(1), '21.0');
    assert.equal(contrast('#777777', '#ffffff').toFixed(2), '4.48');
  });

  it('accepts only #rrggbb', () => {
    assert.equal(isHexColor('#a1B2c3'), true);
    for (const bad of ['red', '#fff', '#12345g', 'url(x)', '#ffffff;', '']) assert.equal(isHexColor(bad), false);
    assert.throws(() => hexToRgb('javascript:1'));
  });

  it('clamps colors toward dark or light while keeping them valid', () => {
    for (const input of ['#ffff00', '#ffffff', '#00ffff', '#ff00ff', '#c0c0c0']) {
      const dark = clampDark(input, MAX_DARK_LIGHTNESS);
      assert.ok(isHexColor(dark));
      assert.ok(oklabLightness(dark) <= MAX_DARK_LIGHTNESS + 0.01, `${input} -> ${dark}`);
      assert.ok(contrast(dark, '#ffffff') >= 4.5, `${input} -> ${dark} contrast`);
    }
    assert.equal(clampDark('#101010', MAX_DARK_LIGHTNESS), '#101010');
    assert.ok(oklabLightness(clampLight('#202020', 0.9)) >= 0.89);
  });
});

describe('palettes', () => {
  for (const palette of PALETTES) {
    it(`${palette.name}: every dark color has at least 4.5:1 contrast on the light plate`, () => {
      assert.ok(isHexColor(palette.light) && isHexColor(palette.accent) && isHexColor(palette.accent2));
      for (const dark of palette.dark) {
        assert.ok(isHexColor(dark));
        assert.ok(contrast(dark, palette.light) >= 4.5, `${dark} on ${palette.light} = ${contrast(dark, palette.light).toFixed(2)}`);
      }
    });

    it(`${palette.name}: the first dark color is the darkest`, () => {
      const first = oklabLightness(palette.dark[0] as string);
      for (const dark of palette.dark) assert.ok(first <= oklabLightness(dark) + 1e-6);
    });
  }
});
