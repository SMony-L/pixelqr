import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const root = new URL('../../', import.meta.url).pathname;
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const pkg = JSON.parse(read('package.json')) as { dependencies: Record<string, string> };
const lock = JSON.parse(read('package-lock.json')) as { packages: Record<string, { license?: string }> };
const notices = read('public/THIRD-PARTY-NOTICES.txt');

/** The minifier drops license comments, so the site ships this file instead. Each runtime dependency needs a heading in it. */
describe('third-party notices', () => {
  for (const name of Object.keys(pkg.dependencies)) {
    it(`${name} is listed with its license in public/THIRD-PARTY-NOTICES.txt`, () => {
      const license = lock.packages[`node_modules/${name}`]?.license;
      assert.ok(license, `package-lock.json records no license for ${name}`);
      const heading = new RegExp(`^\\d+\\. ${escapeRegExp(name)} - ${escapeRegExp(license)}$`, 'm');
      assert.match(notices, heading, `add "N. ${name} - ${license}" and the full license text to public/THIRD-PARTY-NOTICES.txt`);
    });
  }
});
