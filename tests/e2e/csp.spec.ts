import { expect, test, type Page } from '@playwright/test';

/**
 * Playwright's evaluate() runs over CDP, which skips the eval check, so the probe must run as part of the page's own
 * script load: it is appended to the real bundle and reports through a data attribute.
 */
async function evalProbe(page: Page): Promise<string | null> {
  await page.route('**/assets/index-*.js', async (route) => {
    const response = await route.fetch();
    const probe = ";document.documentElement.dataset.evalProbe=(()=>{try{return String(eval('1+1'))}catch(e){return e.name}})();";
    await route.fulfill({ response, body: (await response.text()) + probe });
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pixelcode' })).toBeVisible();
  return page.locator('html').getAttribute('data-eval-probe');
}

test.describe('control: the eval probe can tell the difference', () => {
  test.use({ bypassCSP: true });
  test('with the CSP bypassed, eval works', async ({ page }) => {
    await page.goto('/');
    expect(await evalProbe(page)).toBe('2');
  });
});

// Negative controls: prove the shipped CSP actually blocks the attacks it exists for.
test.describe('the shipped CSP is enforced in a real browser', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Pixelcode' })).toBeVisible();
  });

  test('ships the policy in the page', async ({ page }) => {
    const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    expect(policy).toContain("script-src 'self'");
    expect(policy).toContain("require-trusted-types-for 'script'");
    expect(policy).not.toContain('unsafe-inline');
  });

  test('HTML-string sinks are refused (Trusted Types)', async ({ page }) => {
    const message = await page.evaluate(() => {
      try {
        document.body.innerHTML = '<img src=x>';
        return 'allowed';
      } catch (error) {
        return error instanceof Error ? error.name : String(error);
      }
    });
    expect(message).toBe('TypeError');
  });

  test('eval is refused for the page\'s own scripts', async ({ page }) => {
    expect(await evalProbe(page)).toBe('EvalError');
  });

  test('inline script text is refused', async ({ page }) => {
    const outcome = await page.evaluate(() => {
      try {
        const script = document.createElement('script');
        script.textContent = 'window.pwned = true';
        document.head.append(script);
        return 'allowed';
      } catch (error) {
        return error instanceof Error ? error.name : 'blocked';
      }
    });
    expect(outcome).toBe('TypeError');
    expect(await page.evaluate(() => (window as unknown as { pwned?: boolean }).pwned)).toBeUndefined();
  });

  test('nothing can phone home', async ({ page }) => {
    const outcome = await page.evaluate(async () => {
      try {
        await fetch('https://example.com/collect', { mode: 'no-cors' });
        return 'sent';
      } catch {
        return 'blocked';
      }
    });
    expect(outcome).toBe('blocked');
  });
});
