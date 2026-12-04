import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MAX_URL_LENGTH, normalizeUrl } from '../../src/core/url';

function ok(input: string) {
  const r = normalizeUrl(input);
  assert.equal(r.ok, true, `expected ${JSON.stringify(input)} to be accepted`);
  return r.ok ? r : (undefined as never);
}

function bad(input: string) {
  const r = normalizeUrl(input);
  assert.equal(r.ok, false, `expected ${JSON.stringify(input)} to be rejected`);
}

describe('normalizeUrl', () => {
  it('adds https to bare hosts and keeps https links as they are', () => {
    assert.equal(ok('example.com').url, 'https://example.com/');
    assert.equal(ok('  https://example.com/a?b=1#c ').url, 'https://example.com/a?b=1#c');
    assert.equal(ok('//example.com/x').url, 'https://example.com/x');
    assert.equal(ok('localhost:3000/app').url, 'https://localhost:3000/app');
  });

  it('rejects every non-web scheme', () => {
    for (const input of [
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'file:///etc/passwd',
      'ftp://example.com',
      'mailto:a@b.co',
      'tel:+15555555',
      'vbscript:msgbox(1)',
      'blob:https://example.com/abc',
      'user:pass@example.com',
    ]) {
      bad(input);
    }
  });

  it('rejects hidden and bidirectional characters, spaces and empty input', () => {
    bad('');
    bad('   ');
    bad('https://exa\u200Bmple.com');
    bad('https://example.com/\u202Egpj.exe');
    bad('https://example.com/\u0000');
    bad('https://example.com/a b');
    bad('https://example.com/a\nb');
  });

  it('rejects credentials in the link', () => {
    bad('https://google.com@evil.example/');
    bad('https://user:pw@example.com');
  });

  it('rejects hosts that are not web addresses', () => {
    bad('hello');
    bad('https://hello');
    bad('https://.com');
    bad('https://');
    bad('http://exa mple.com');
  });

  it(`rejects links over ${MAX_URL_LENGTH} characters`, () => {
    bad(`https://example.com/${'a'.repeat(MAX_URL_LENGTH)}`);
  });

  it('always returns pure ASCII', () => {
    const r = ok('https://bücher.example/straße?q=é');
    assert.match(r.url, /^[\x21-\x7E]+$/);
    assert.ok(r.url.includes('xn--'));
  });

  it('warns about lookalike domains, private hosts, plain http and long links', () => {
    const kinds = (input: string) => ok(input).warnings.map((w) => w.kind);
    assert.deepEqual(kinds('https://bücher.example'), ['idn']);
    assert.deepEqual(kinds('http://192.168.1.10/'), ['local', 'http']);
    assert.deepEqual(kinds('https://127.0.0.1:8080'), ['local']);
    assert.deepEqual(kinds('https://[::1]/'), ['local']);
    assert.deepEqual(kinds('http://example.com'), ['http']);
    assert.deepEqual(kinds(`https://example.com/${'a'.repeat(120)}`), ['long']);
    assert.deepEqual(kinds('https://example.com'), []);
  });
});
