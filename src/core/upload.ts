export type ImageMime = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_SIDE = 8192;
export const MAX_PIXELS = 50_000_000;

export type Sniffed = { ok: true; mime: ImageMime; width: number; height: number } | { ok: false; error: string };

const u16be = (b: Uint8Array, i: number) => ((b[i] as number) << 8) | (b[i + 1] as number);
const u16le = (b: Uint8Array, i: number) => (b[i] as number) | ((b[i + 1] as number) << 8);
const u24le = (b: Uint8Array, i: number) => u16le(b, i) | ((b[i + 2] as number) << 16);
const u32be = (b: Uint8Array, i: number) => ((u16be(b, i) << 16) | u16be(b, i + 2)) >>> 0;
const u32le = (b: Uint8Array, i: number) => (u16le(b, i) | (u16le(b, i + 2) << 16)) >>> 0;

const startsWith = (b: Uint8Array, bytes: number[], at = 0) => bytes.every((v, i) => b[at + i] === v);
const ascii = (b: Uint8Array, at: number, text: string) => [...text].every((ch, i) => b[at + i] === ch.charCodeAt(0));

function jpegSize(b: Uint8Array): { width: number; height: number } | null {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = b[i + 1] as number;
    if (marker === 0xff) {
      i += 1;
      continue;
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const length = u16be(b, i + 2);
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) return { height: u16be(b, i + 5), width: u16be(b, i + 7) };
    if (length < 2) return null;
    i += 2 + length;
  }
  return null;
}

function webpSize(b: Uint8Array): { width: number; height: number } | null {
  if (b.length < 30) return null;
  if (ascii(b, 12, 'VP8 ')) {
    if (!startsWith(b, [0x9d, 0x01, 0x2a], 23)) return null;
    return { width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff };
  }
  if (ascii(b, 12, 'VP8L')) {
    if (b[20] !== 0x2f) return null;
    const bits = u32le(b, 21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (ascii(b, 12, 'VP8X')) return { width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 };
  return null;
}

/**
 * Identify an upload from its first bytes, never from its filename or declared type.
 * Only PNG, JPEG, WebP and GIF pass. SVG is refused on purpose because it can carry script.
 */
export function sniffImage(bytes: Uint8Array): Sniffed {
  if (bytes.length === 0) return { ok: false, error: 'That file is empty.' };
  if (bytes.length > MAX_UPLOAD_BYTES) return { ok: false, error: 'That image is over 5 MB. Pick a smaller one.' };

  let mime: ImageMime | null = null;
  let dims: { width: number; height: number } | null = null;

  if (bytes.length >= 24 && startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) && ascii(bytes, 12, 'IHDR')) {
    mime = 'image/png';
    dims = { width: u32be(bytes, 16), height: u32be(bytes, 20) };
  } else if (bytes.length >= 4 && startsWith(bytes, [0xff, 0xd8, 0xff])) {
    mime = 'image/jpeg';
    dims = jpegSize(bytes);
  } else if (bytes.length >= 12 && ascii(bytes, 0, 'RIFF') && ascii(bytes, 8, 'WEBP')) {
    mime = 'image/webp';
    dims = webpSize(bytes);
  } else if (bytes.length >= 10 && (ascii(bytes, 0, 'GIF87a') || ascii(bytes, 0, 'GIF89a'))) {
    mime = 'image/gif';
    dims = { width: u16le(bytes, 6), height: u16le(bytes, 8) };
  }

  if (!mime) return { ok: false, error: 'Use a PNG, JPEG, WebP or GIF image.' };
  if (!dims || dims.width < 1 || dims.height < 1) return { ok: false, error: 'That image looks damaged.' };
  if (dims.width > MAX_SIDE || dims.height > MAX_SIDE || dims.width * dims.height > MAX_PIXELS) {
    return { ok: false, error: 'That image is too large. Resize it below 8000 pixels per side.' };
  }
  return { ok: true, mime, width: dims.width, height: dims.height };
}
