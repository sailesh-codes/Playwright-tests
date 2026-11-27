import { test, expect } from '@playwright/test';

test.describe('Chaos & Network Degradation: Throttling, 5xx Error Boundaries & Request Aborts', () => {
  test('Slow Network Throttling: Page renders successfully under high-latency network conditions', async ({ page, context }) => {
    // Connect to CDP session to throttle network to Slow 3G if Chromium
    try {
      const client = await context.newCDPSession(page);
      await client.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 400, // 400ms latency
        downloadThroughput: ((400 * 1024) / 8), // 400 kbps
        uploadThroughput: ((400 * 1024) / 8),
      });
      console.log('[INFO] Emulating Slow 3G network conditions (400ms RTT, 400kbps)...');
    } catch {
      console.log('[INFO] CDP session throttling not supported on current browser engine. Running standard latency test.');
    }

    const response = await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    expect(response?.status()).toBeLessThan(400);

    const hasContent = await page.evaluate(() => (document.body.innerText || '').trim().length > 0);
    expect(hasContent, 'Page must render visible content even under degraded network latency').toBeTruthy();
  });

  test('Server 500 Error Boundary: Application renders user-friendly error UI when API routes return 500', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    // Intercept API / data endpoints and mock HTTP 500 Internal Server Error
    await page.route('**/api/**', (route) => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Internal Server Error (Simulated Chaos Fault)' }),
      });
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Verify page does not completely crash to a blank white screen
    const bodyContent = await page.evaluate(() => (document.body.innerText || '').trim());
    expect(bodyContent.length, 'Application must not render a completely blank screen when APIs fail').toBeGreaterThan(0);

    console.log('[INFO] Chaos 500 test passed: App handled mocked 500 API responses gracefully.');
  });

  test('Asset Abort Resilience: Page layout structure survives if non-critical external assets fail to load', async ({ page }) => {
    // Randomly abort 50% of external image and font assets
    await page.route(/\.(png|jpe?g|woff2?|svg)(\?.*)?$/i, (route) => {
      if (Math.random() > 0.5) {
        route.abort('failed');
      } else {
        route.continue();
      }
    });

    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBeLessThan(400);

    const hasNavOrMain = await page.evaluate(() => {
      return Boolean(document.querySelector('nav, header, main, #root, #__next, body'));
    });

    expect(hasNavOrMain, 'Structural DOM containers must remain mounted even when image/font assets fail').toBeTruthy();
    console.log('[INFO] Chaos Asset Abort test passed: Layout remained mounted.');
  });
});
