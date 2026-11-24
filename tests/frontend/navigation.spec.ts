import { test, expect } from '@playwright/test';

test.describe('Frontend: Navigation & Page Transitions', () => {
  test('Primary navigation links respond and route without error', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Look for navigation bar links
    const navLinks = page.locator('header a[href], nav a[href]');
    const count = await navLinks.count();
    console.log(`[INFO] Found ${count} header/nav link(s) to inspect.`);

    if (count > 0) {
      const firstLink = navLinks.first();
      const href = await firstLink.getAttribute('href');
      const text = await firstLink.innerText().catch(() => '');

      if (href && !href.startsWith('http') && !href.startsWith('#')) {
        console.log(`[INFO] Clicking navigation link: "${text.trim()}" -> ${href}`);
        await firstLink.click();
        await page.waitForLoadState('domcontentloaded');
        expect(page.url()).toContain(href);
      }
    }
  });

  test('Browser back and forward navigation preserves state', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const initialUrl = page.url();

    // Click on any same-domain link if available
    const internalLink = page.locator('a[href^="/"]').first();
    const hasInternalLink = await internalLink.isVisible().catch(() => false);

    if (hasInternalLink) {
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
      }
    }
  });

  test('Page performance and DOM load complete within acceptable threshold', async ({ page }) => {
    const startTime = Date.now();
    await page.goto('/', { waitUntil: 'load' });
    const duration = Date.now() - startTime;

    console.log(`[INFO] Page full load duration: ${duration}ms`);
    // Assert page finishes loading within 8 seconds under test conditions
    expect(duration, 'Initial page load should complete within 8000ms').toBeLessThan(8000);

    // Check Navigation Timing API metrics
    const timing = await page.evaluate(() => {
      const perf = window.performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      return perf ? {
        domContentLoaded: Math.round(perf.domContentLoadedEventEnd - perf.startTime),
        domInteractive: Math.round(perf.domInteractive - perf.startTime),
      } : null;
    });

    if (timing) {
      console.log(`[INFO] DOM Interactive: ${timing.domInteractive}ms | DOM Content Loaded: ${timing.domContentLoaded}ms`);
      expect(timing.domContentLoaded).toBeLessThan(5000);
    }
  });
});
