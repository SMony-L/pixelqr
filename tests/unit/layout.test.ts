import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { alignmentCenters, isFunctionModule, sizeOf } from '../../src/core/layout';

/** Number of data and error-correction modules in a symbol, from ISO/IEC 18004 (as in the Nayuki reference). */
function numRawDataModules(version: number): number {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const align = Math.floor(version / 7) + 2;
    result -= (25 * align - 10) * align - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}

describe('QR layout', () => {
  it('knows exactly which modules are function patterns for all 40 versions', () => {
    for (let version = 1; version <= 40; version++) {
      const size = sizeOf(version);
      let data = 0;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) if (!isFunctionModule(version, r, c)) data++;
      }
      assert.equal(data, numRawDataModules(version), `version ${version}`);
    }
  });

  it('matches the alignment pattern positions in the standard', () => {
    assert.deepEqual(alignmentCenters(1), []);
    assert.deepEqual(alignmentCenters(2), [6, 18]);
    assert.deepEqual(alignmentCenters(7), [6, 22, 38]);
    assert.deepEqual(alignmentCenters(32), [6, 34, 60, 86, 112, 138]);
    assert.deepEqual(alignmentCenters(40), [6, 30, 58, 86, 114, 142, 170]);
  });
});
