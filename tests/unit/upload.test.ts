import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MAX_PIXELS, MAX_UPLOAD_BYTES, sniffImage } from '../../src/core/upload';

const bytes = (...parts: Array<number[] | string>) =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const le16 = (n: number) => [n & 255, (n >> 8) & 255];

const png = (w: number, h: number) =>
  bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], be32(13), 'IHDR', be32(w), be32(h), [8, 6, 0, 0, 0]);

describe('sniffImage', () => {
  it('reads PNG, JPEG, GIF and WebP headers', () => {
    assert.deepEqual(sniffImage(png(640, 480)), { ok: true, mime: 'image/png', width: 640, height: 480 });

    const jpeg = bytes([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00], [0xff, 0xc0, 0x00, 0x11, 8, 0x01, 0xe0, 0x02, 0x80, 3], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    assert.deepEqual(sniffImage(jpeg), { ok: true, mime: 'image/jpeg', width: 640, height: 480 });

    const gif = bytes('GIF89a', le16(320), le16(200), [0, 0, 0]);
    assert.deepEqual(sniffImage(gif), { ok: true, mime: 'image/gif', width: 320, height: 200 });

    const vp8x = bytes('RIFF', [0, 0, 0, 0], 'WEBP', 'VP8X', [10, 0, 0, 0], [0, 0, 0, 0], [0x7f, 0x02, 0x00], [0xdf, 0x01, 0x00]);
    assert.deepEqual(sniffImage(vp8x), { ok: true, mime: 'image/webp', width: 640, height: 480 });

    const vp8l = bytes('RIFF', [0, 0, 0, 0], 'WEBP', 'VP8L', [5, 0, 0, 0], [0x2f], le16(0), le16(0), [0, 0, 0, 0, 0]);
    const v = sniffImage(vp8l);
    assert.equal(v.ok, true);
  });

  it('refuses SVG, HTML, scripts and unknown bytes whatever they claim to be', () => {
    for (const text of ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', '<!doctype html><html>', 'GIF', '%PDF-1.7 xxxxxxxx']) {
      assert.equal(sniffImage(bytes(text)).ok, false, text);
    }
    assert.equal(sniffImage(new Uint8Array(0)).ok, false);
  });

  it('refuses oversized files and images', () => {
    assert.equal(sniffImage(png(9000, 10)).ok, false);
    assert.equal(sniffImage(png(10, 9000)).ok, false);
    assert.equal(sniffImage(png(8000, 8000)).ok, false);
    assert.ok(8000 * 8000 > MAX_PIXELS);
    assert.equal(sniffImage(png(0, 10)).ok, false);
    assert.equal(sniffImage(new Uint8Array(MAX_UPLOAD_BYTES + 1)).ok, false);
  });

  it('refuses a truncated header', () => {
    assert.equal(sniffImage(png(10, 10).slice(0, 12)).ok, false);
    assert.equal(sniffImage(bytes([0xff, 0xd8, 0xff, 0xe0, 0, 4])).ok, false);
  });
});
