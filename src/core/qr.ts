import qrcode from 'qrcode-generator';
import { sizeOf, type Ecc } from './layout';

export type { Ecc } from './layout';

export interface QrMatrix {
  version: number;
  size: number;
  ecc: Ecc;
  /** Row-major, 1 = dark module. */
  dark: Uint8Array;
  text: string;
}

export class QrCapacityError extends Error {
  constructor() {
    super('That link is too long to fit in a QR code at this error-correction level. Use a shorter link.');
    this.name = 'QrCapacityError';
  }
}

function build(text: string, ecc: Ecc, version: number) {
  const qr = qrcode(version as Parameters<typeof qrcode>[0], ecc);
  qr.addData(text, 'Byte');
  qr.make();
  return qr;
}

/** Encode ASCII text as a standard QR symbol (byte mode). `minVersion` lets callers reserve room for a centerpiece. */
export function encodeQr(text: string, ecc: Ecc, minVersion = 1): QrMatrix {
  let qr;
  try {
    qr = build(text, ecc, 0);
    if ((qr.getModuleCount() - 17) / 4 < minVersion) qr = build(text, ecc, Math.min(40, minVersion));
  } catch {
    throw new QrCapacityError();
  }
  const size = qr.getModuleCount();
  const dark = new Uint8Array(size * size);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) dark[r * size + c] = qr.isDark(r, c) ? 1 : 0;
  }
  const version = (size - 17) / 4;
  if (sizeOf(version) !== size) throw new QrCapacityError();
  return { version, size, ecc, dark, text };
}
