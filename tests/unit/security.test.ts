import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { IMMUTABLE_CACHE, SECURITY_HEADERS, buildCsp, headersFile } from '../../src/security/csp';

const root = new URL('../../', import.meta.url).pathname;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : /\.(ts|js|html)$/.test(name) ? [path] : [];
  });
}

describe('security headers', () => {
  it('vercel.json carries exactly the headers defined in src/security/csp.ts', () => {
    const config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')) as {
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    const all = config.headers.find((h) => h.source === '/(.*)');
    assert.ok(all, 'vercel.json needs a catch-all header rule');
    assert.deepEqual(Object.fromEntries(all.headers.map((h) => [h.key, h.value])), SECURITY_HEADERS);
    const assets = config.headers.find((h) => h.source === '/assets/(.*)');
    assert.equal(assets?.headers[0]?.value, IMMUTABLE_CACHE);
  });

  it('the CSP denies everything it does not need', () => {
    const csp = buildCsp();
    for (const required of [
      "default-src 'none'",
      "script-src 'self'",
      "connect-src 'none'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      "frame-ancestors 'none'",
      "require-trusted-types-for 'script'",
    ]) {
      assert.ok(csp.includes(required), `missing ${required}`);
    }
    assert.ok(!/unsafe-inline|unsafe-eval|\*|data:|http:/.test(csp), 'CSP must not allow inline code, eval, wildcards or data: URIs');
  });

  it('the meta variant leaves out frame-ancestors, which meta tags cannot carry', () => {
    assert.ok(!buildCsp({ forMeta: true }).includes('frame-ancestors'));
  });

  it('the generated _headers file lists every header once', () => {
    const file = headersFile();
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) assert.ok(file.includes(`  ${key}: ${value}\n`), key);
  });
});

describe('source hygiene', () => {
  const files = [...sourceFiles(join(root, 'src')), join(root, 'index.html')];
  const banned: Array<[RegExp, string]> = [
    [/\.innerHTML\b/, 'innerHTML'],
    [/\.outerHTML\b/, 'outerHTML'],
    [/insertAdjacentHTML/, 'insertAdjacentHTML'],
    [/document\.write/, 'document.write'],
    [/\beval\s*\(/, 'eval'],
    [/new\s+Function\s*\(/, 'new Function'],
    [/\bsetTimeout\s*\(\s*['"`]/, 'string setTimeout'],
    [/dangerouslySetInnerHTML/, 'dangerouslySetInnerHTML'],
  ];
  // Markup rules only make sense for HTML; in TypeScript they would match ordinary code.
  const bannedMarkup: Array<[RegExp, string]> = [
    [/\s on[a-z]+\s*=\s*["']/i, 'inline event handler'],
    [/<script(?![^>]*\bsrc=)[^>]*>/i, 'inline <script>'],
    [/\sstyle\s*=\s*["']/i, 'inline style attribute'],
  ];

  it('never uses HTML-string sinks, eval or inline code', () => {
    const hits: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const [pattern, name] of banned) if (pattern.test(text)) hits.push(`${file.replace(root, '')}: ${name}`);
    }
    const html = readFileSync(join(root, 'index.html'), 'utf8');
    for (const [pattern, name] of bannedMarkup) if (pattern.test(html)) hits.push(`/index.html: ${name}`);
    assert.deepEqual(hits, []);
  });

  it('makes no network requests', () => {
    const hits: string[] = [];
    for (const file of sourceFiles(join(root, 'src'))) {
      const text = readFileSync(file, 'utf8');
      if (/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bimport\s*\(\s*['"]https?:/.test(text)) hits.push(file.replace(root, ''));
    }
    assert.deepEqual(hits, []);
  });
});
