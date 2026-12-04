import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findScannableStyle, isRobust } from '../../src/core/autofix';
import { DEFAULT_STYLE, makeCode, type Style } from '../../src/core/scene';
import { verifyScene } from '../../src/core/verify';
import { nodePlatform } from '../helpers/node-platform';

const LONG = `https://example.com/${'long-path-segment/'.repeat(30)}`;
const START: Style = { ...DEFAULT_STYLE, shape: 'bead', mode: 'speckle', sprite: 'heart' };

describe('findScannableStyle', () => {
  it('leaves a code alone when it already survives every stress test', async () => {
    const url = 'https://example.com/hello';
    const fix = await findScannableStyle(url, START, (s) => makeCode(url, s).scene, nodePlatform);
    assert.equal(fix, null);
  });

  it('steps a fragile code toward a robust look and says what changed', async () => {
    const make = (s: Style) => makeCode(LONG, s).scene;
    const before = await verifyScene(make(START), LONG, nodePlatform);
    assert.equal(isRobust(before), false, 'fixture must start out fragile');

    const fix = await findScannableStyle(LONG, START, make, nodePlatform, undefined, before);
    assert.ok(fix, 'a fix exists');
    assert.ok(isRobust(fix.verification));
    assert.notEqual(fix.style.shape, 'bead');
    assert.ok(fix.changes.length > 0);
  });

  it('skips a step whose look does not fit the link instead of failing', async () => {
    const make = (s: Style) => {
      if (s.shape === 'tile') throw new Error('does not fit');
      return makeCode(LONG, s).scene;
    };
    const fix = await findScannableStyle(LONG, START, make, nodePlatform);
    assert.ok(fix);
    assert.equal(fix.style.shape, 'pixel');
  });

  it('stops when the caller aborts', async () => {
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(findScannableStyle(LONG, START, (s) => makeCode(LONG, s).scene, nodePlatform, controller.signal));
  });
});
