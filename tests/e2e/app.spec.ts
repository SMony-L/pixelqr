import { readFileSync } from 'node:fs';
import { expect, test as base } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readBarcodes } from 'zxing-wasm/reader';

const URL_UNDER_TEST = 'https://example.com/hello?utm_source=poster';

/** Every test fails on any console error, CSP violation, uncaught error or failed request. */
const test = base.extend<{ quiet: void }>({
  quiet: [
    async ({ page }, use) => {
      const problems: string[] = [];
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          console.error(`CSP violation: ${event.violatedDirective} blocked ${event.blockedURI || event.sample}`);
        });
      });
      page.on('console', (message) => {
        if (message.type() === 'error' || message.type() === 'warning') problems.push(`console.${message.type()}: ${message.text()}`);
      });
      page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
      page.on('requestfailed', (request) => problems.push(`request failed: ${request.url()}`));
      await use();
      expect(problems, 'no console errors, CSP violations or failed requests').toEqual([]);
    },
    { auto: true },
  ],
});

/** Reads a saved file the way an outside scanner would: not with the app's own decoder. */
async function decodeFile(path: string): Promise<string | null> {
  const image = await loadImage(readFileSync(path));
  const size = 800;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(image, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  const results = await readBarcodes({ data, width: size, height: size, colorSpace: 'srgb' } as ImageData, { formats: ['QRCode'] });
  return results[0]?.text ?? null;
}

test('opens on an example and refuses to save it', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pixelcode' })).toBeVisible();
  await expect(page.getByText('Paste a link to begin')).toBeVisible();
  await expect(page.getByText('Example', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save PNG' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Save SVG' })).toBeDisabled();
});

test('asset URLs are relative so the build works under a GitHub Pages sub-path', async ({ page }) => {
  await page.goto('/');
  const refs = await page.evaluate(() =>
    [...document.querySelectorAll('script[src], link[href]')].map((el) => el.getAttribute('src') ?? el.getAttribute('href') ?? ''),
  );
  expect(refs.length).toBeGreaterThan(2);
  for (const ref of refs) expect(ref, `${ref} must not be root-absolute`).toMatch(/^\.\//);
});

test('the footer states the QR Code trademark and links to the third-party licenses the site serves', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('footer')).toContainText('QR Code is a registered trademark of DENSO WAVE INCORPORATED.');
  const licenses = page.getByRole('link', { name: 'Licenses' });
  await expect(licenses).toHaveAttribute('href', './THIRD-PARTY-NOTICES.txt');
  await licenses.click();
  await expect(page).toHaveURL(/\/THIRD-PARTY-NOTICES\.txt$/);
  await expect(page.locator('body')).toContainText('THIRD-PARTY NOTICES');
  await expect(page.locator('body')).toContainText('Apache License');
});

test('a typed link is scan-verified, then saves a PNG and an SVG that decode outside the app', async ({ page }, info) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Your link' }).fill(URL_UNDER_TEST);
  await expect(page.getByText('Scan verified')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.decoded-url')).toHaveText(URL_UNDER_TEST);

  for (const kind of ['png', 'svg'] as const) {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: kind === 'png' ? 'Save PNG' : 'Save SVG' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe(`pixelcode-example.com.${kind}`);
    const path = info.outputPath(file.suggestedFilename());
    await file.saveAs(path);
    expect(await decodeFile(path)).toBe(URL_UNDER_TEST);
  }
});

test('adds a missing scheme and warns about plain http', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Your link' }).fill('example.com/menu');
  await expect(page.getByText('Encoding')).toContainText('https://example.com/menu');
  await page.getByRole('textbox', { name: 'Your link' }).fill('http://example.com/menu');
  await expect(page.locator('.caution')).toBeVisible();
});

test('rejects dangerous links and keeps saving off', async ({ page }) => {
  await page.goto('/');
  const input = page.getByRole('textbox', { name: 'Your link' });
  for (const bad of ['javascript:alert(1)', 'data:text/html,<b>x</b>', 'https://user:pass@example.com/']) {
    await input.fill(bad);
    await expect(page.getByText('Fix the link to continue')).toBeVisible();
    await expect(page.locator('.problem')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save PNG' })).toBeDisabled();
  }
});

test('keeps the last valid code, clearly marked, while the link is broken', async ({ page }) => {
  await page.goto('/');
  const input = page.getByRole('textbox', { name: 'Your link' });
  await input.fill(URL_UNDER_TEST);
  await expect(page.getByText('Scan verified')).toBeVisible({ timeout: 20_000 });
  await input.fill('javascript:alert(1)');
  await expect(page.getByText('Last valid link')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save PNG' })).toBeDisabled();
});

test('a link too long for any code says so instead of crashing', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Your link' }).fill(`https://example.com/${'a'.repeat(1900)}`);
  await expect(page.getByText("This link doesn't fit")).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save PNG' })).toBeDisabled();
});

test('changing the look re-verifies the code', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Your link' }).fill(URL_UNDER_TEST);
  await expect(page.getByText('Scan verified')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('radio', { name: 'Tomato' }).check({ force: true });
  await page.getByRole('radio', { name: 'Pixel', exact: true }).check({ force: true });
  await expect(page.getByText('Scan verified')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Save PNG' })).toBeEnabled();
});

test('a picture upload stays on the device and is used for the center', async ({ page }, info) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Your link' }).fill(URL_UNDER_TEST);
  await expect(page.getByText('Scan verified')).toBeVisible({ timeout: 20_000 });

  const side = 64;
  const canvas = createCanvas(side, side);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e03030';
  ctx.fillRect(0, 0, side, side);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(16, 16, 32, 32);
  const png = canvas.toBuffer('image/png');

  await page.locator('input[type=file]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('logo.png')).toBeVisible();
  await expect(page.getByText('Scan verified').or(page.getByText('Scans, with limits'))).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('logo.png')).toBeHidden();

  // Files that only pretend to be images are refused.
  await page.locator('input[type=file]').setInputFiles({ name: 'evil.png', mimeType: 'image/png', buffer: Buffer.from('<svg onload=alert(1)>') });
  await expect(page.locator('.notice')).toBeVisible();
  info.annotations.push({ type: 'note', description: 'non-image upload rejected' });
});

test('is usable at this viewport: no horizontal scroll, controls reachable', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Your link' }).fill(URL_UNDER_TEST);
  await expect(page.getByText('Scan verified')).toBeVisible({ timeout: 20_000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, .choice-face, .link-input')]
      .map((el) => ({ w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height, name: el.textContent?.trim() || el.className }))
      .filter((r) => r.w > 0 && r.h < 40),
  );
  expect(small).toEqual([]);
});
