/**
 * Single source of truth for the response headers. vite.config.ts uses it to emit `dist/_headers`
 * and the CSP meta tag, and tests/unit/security.test.ts checks that vercel.json has not drifted from it.
 */

const CSP_DIRECTIVES: ReadonlyArray<readonly [string, string]> = [
  ['default-src', "'none'"],
  ['script-src', "'self'"],
  ['style-src', "'self'"],
  ['img-src', "'self'"],
  ['font-src', "'self'"],
  ['connect-src', "'none'"],
  ['base-uri', "'none'"],
  ['form-action', "'none'"],
  ['frame-ancestors', "'none'"],
  ['object-src', "'none'"],
  ['require-trusted-types-for', "'script'"],
  ['upgrade-insecure-requests', ''],
];

/** Directives a <meta http-equiv> tag cannot carry. */
const META_UNSUPPORTED = new Set(['frame-ancestors']);

export function buildCsp({ forMeta = false }: { forMeta?: boolean } = {}): string {
  return CSP_DIRECTIVES.filter(([name]) => !(forMeta && META_UNSUPPORTED.has(name)))
    .map(([name, value]) => (value ? `${name} ${value}` : name))
    .join('; ');
}

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy': buildCsp(),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), microphone=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'X-Frame-Options': 'DENY',
};

export const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';

/** Contents of dist/_headers, understood by Cloudflare Pages and Netlify. */
export function headersFile(): string {
  const lines = ['/*', ...Object.entries(SECURITY_HEADERS).map(([k, v]) => `  ${k}: ${v}`), '', '/assets/*', `  Cache-Control: ${IMMUTABLE_CACHE}`, ''];
  return lines.join('\n');
}
