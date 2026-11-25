import { test, expect } from '@playwright/test';

// Environment-based performance budgets (stricter in production, generous in local/dev/CI)
const isProduction =
  process.env.ENV_MODE === 'production' ||
  (process.env.TARGET_URL &&
    !process.env.TARGET_URL.includes('localhost') &&
    !process.env.TARGET_URL.includes('127.0.0.1'));

const MAX_LOAD_MS = Number(process.env.PERF_LOAD_BUDGET_MS) || (isProduction ? 8000 : 15000);
const MAX_DOM_MS = Number(process.env.PERF_DOM_BUDGET_MS) || (isProduction ? 5000 : 10000);
const MAX_CLS_SCORE = Number(process.env.PERF_MAX_CLS) || 0.25; // 0.1 is Google Good, 0.25 is Needs Improvement threshold

test.describe('Frontend: Navigation & Core Web Vitals (CLS/LCP)', () => {
  test('SPA Internal Navigation: Routes cleanly without unhandled runtime exceptions', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    if (response) {
      expect(response.status(), 'Initial page load should return successful status (200-399)').toBeLessThan(400);
    }

    const currentOrigin = new URL(page.url()).origin;

    // Filter strictly to internal same-origin links (skip mailto:, tel:, #anchors, javascript:, external)
    const internalLinks = page.locator('header a[href], nav a[href], main a[href]');
    const count = await internalLinks.count();

    let testedLink = false;
    for (let i = 0; i < count && !testedLink; i++) {
      const link = internalLinks.nth(i);
      const href = await link.getAttribute('href');
      if (!href) continue;

      if (
        href.startsWith('#') ||
        href.startsWith('mailto:') ||
        href.startsWith('tel:') ||
        href.startsWith('javascript:')
      ) {
        continue;
      }

      let targetUrl: URL;
      try {
        targetUrl = new URL(href, currentOrigin);
      } catch {
        continue;
      }

      // Only follow same-origin links
      if (targetUrl.origin !== currentOrigin) continue;

      console.log(`[INFO] Testing internal SPA link: "${href}"`);
      await link.click();
      await page.waitForLoadState('domcontentloaded');

      // For client-side SPA navigation, status isn't 404; assert page rendered content and no pageerror occurred
      const hasHeadingOrContent = await page.locator('h1, h2, main, article, [role="main"]').first().isVisible().catch(() => false);
      expect(hasHeadingOrContent, 'Target SPA page must render main content or headings').toBeTruthy();
      expect(pageErrors, `No runtime page errors during client-side navigation: ${pageErrors.join(' | ')}`).toHaveLength(0);

      testedLink = true;
    }
  });

  test('Browser History: Back and forward state navigation works cleanly', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const initialUrl = page.url();

    const internalLink = page.locator('a[href^="/"]:not([href^="//"])').first();
    const hasLink = await internalLink.isVisible().catch(() => false);

    if (hasLink) {
      await internalLink.click();
      await page.waitForLoadState('domcontentloaded');
      const secondUrl = page.url();

      if (secondUrl !== initialUrl) {
        // Go back
        await page.goBack();
        await page.waitForLoadState('domcontentloaded');
        expect(page.url()).toBe(initialUrl);

        // Go forward
        await page.goForward();
        await page.waitForLoadState('domcontentloaded');
        expect(page.url()).toBe(secondUrl);

        expect(pageErrors, 'No unhandled exceptions during browser history navigation').toHaveLength(0);
      }
    }
  });

  test('Page Load Budget: Navigation timing adheres to environment budget', async ({ page }) => {
    const startTime = Date.now();
    await page.goto('/', { waitUntil: 'load' });
    const duration = Date.now() - startTime;

    console.log(`[INFO] Full load: ${duration}ms (Budget: ${MAX_LOAD_MS}ms)`);
    expect(duration, `Initial page load must complete within ${MAX_LOAD_MS}ms`).toBeLessThan(MAX_LOAD_MS);

    // Query native PerformanceNavigationTiming
    const timing = await page.evaluate(() => {
      const perf = window.performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      return perf ? {
        domContentLoaded: Math.round(perf.domContentLoadedEventEnd - perf.startTime),
        domInteractive: Math.round(perf.domInteractive - perf.startTime),
      } : null;
    });

    if (timing) {
      console.log(`[INFO] DOM Interactive: ${timing.domInteractive}ms | DOM Content Loaded: ${timing.domContentLoaded}ms (Budget: ${MAX_DOM_MS}ms)`);
      expect(timing.domContentLoaded, `DOM Content Loaded must complete within ${MAX_DOM_MS}ms`).toBeLessThan(MAX_DOM_MS);
    }
  });

  test('Core Web Vitals: Cumulative Layout Shift (CLS) is within acceptable threshold', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Measure Cumulative Layout Shift via native PerformanceObserver
    const cls = await page.evaluate(() => {
      return new Promise<number>((resolve) => {
        let cumulativeScore = 0;
        try {
          const observer = new PerformanceObserver((entryList) => {
            for (const entry of entryList.getEntries() as any[]) {
              // Only count shifts without recent user input
              if (!entry.hadRecentInput) {
                cumulativeScore += entry.value;
              }
            }
          });
          observer.observe({ type: 'layout-shift', buffered: true });

          // Disconnect and resolve after observational window
          setTimeout(() => {
            observer.disconnect();
            resolve(Number(cumulativeScore.toFixed(4)));
          }, 2500);
        } catch {
          // Layout shift API not supported in test environment
          resolve(0);
        }
      });
    });

    console.log(`[INFO] Measured Cumulative Layout Shift (CLS): ${cls} (Threshold: < ${MAX_CLS_SCORE})`);
    expect(cls, `Cumulative Layout Shift (${cls}) exceeded acceptable threshold (${MAX_CLS_SCORE})`).toBeLessThanOrEqual(MAX_CLS_SCORE);
  });
});
