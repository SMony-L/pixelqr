export type UrlWarningKind = 'idn' | 'local' | 'http' | 'long';

export interface UrlWarning {
  kind: UrlWarningKind;
  message: string;
}

export type UrlResult =
  | { ok: true; url: string; host: string; warnings: UrlWarning[] }
  | { ok: false; error: string };

export const MAX_URL_LENGTH = 2048;
const LONG_URL = 100;

// C0/C1 controls, soft hyphen, zero-width and bidi formatting characters, BOM.
const INVISIBLE = /[\u0000-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u2028-\u202F\u2060-\u206F\uFEFF]/;
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const HOST_PORT = /^[^/:?#\s]+:\d+(?:[/?#]|$)/;

function isPrivateHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (h === '[::1]' || h.startsWith('[fe80:') || h.startsWith('[fc') || h.startsWith('[fd')) return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return a === 10 || a === 127 || a === 0 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254);
}

function looksLikeHost(host: string): boolean {
  if (host.startsWith('[')) return true; // IPv6 literal, already validated by URL()
  if (host === 'localhost') return true;
  return host.includes('.') && !host.startsWith('.') && !host.endsWith('..');
}

/**
 * Turns whatever the user typed into one safe, canonical http(s) URL, or explains why not.
 * The result is pure ASCII (hosts are punycode, everything else percent-encoded).
 */
export function normalizeUrl(input: string): UrlResult {
  const raw = input.trim();
  if (raw === '') return { ok: false, error: 'Paste a link to begin.' };
  if (raw.length > MAX_URL_LENGTH) return { ok: false, error: 'That link is too long. Use a shorter one.' };
  if (INVISIBLE.test(raw)) return { ok: false, error: 'That link has hidden characters. Retype it by hand.' };
  if (/\s/.test(raw)) return { ok: false, error: "Links can't contain spaces." };

  let candidate = raw;
  if (/^https?:\/\//i.test(raw)) {
    candidate = raw;
  } else if (raw.startsWith('//')) {
    candidate = `https:${raw}`;
  } else if (HAS_SCHEME.test(raw) && !HOST_PORT.test(raw)) {
    return { ok: false, error: 'Only web links (http or https) are supported.' };
  } else {
    candidate = `https://${raw}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: "That doesn't look like a web address." };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only web links (http or https) are supported.' };
  }
  if (parsed.username !== '' || parsed.password !== '') {
    return { ok: false, error: "Links with a username or password aren't allowed. They are a common phishing trick." };
  }
  if (!looksLikeHost(parsed.hostname)) {
    return { ok: false, error: "That doesn't look like a web address. Is the .com (or similar) missing?" };
  }

  const url = parsed.href;
  if (!/^[\x21-\x7E]+$/.test(url)) {
    return { ok: false, error: "That link couldn't be made safe to encode. Remove unusual characters." };
  }

  const warnings: UrlWarning[] = [];
  const host = parsed.hostname;
  if (host.split('.').some((label) => label.startsWith('xn--'))) {
    warnings.push({
      kind: 'idn',
      message: `This domain uses international characters (${host}). Check it carefully before you share it.`,
    });
  }
  if (isPrivateHost(host)) {
    warnings.push({ kind: 'local', message: 'This address only works on your own device or network.' });
  }
  if (parsed.protocol === 'http:') {
    warnings.push({ kind: 'http', message: "This link isn't encrypted (http). Use https if the site supports it." });
  }
  if (url.length > LONG_URL) {
    warnings.push({ kind: 'long', message: 'Long links make busier codes that are harder to scan. A shorter link scans better.' });
  }

  return { ok: true, url, host: parsed.host, warnings };
}
