import { test, expect } from '@playwright/test';

test.describe('Basics: Console Errors & Unhandled Exceptions', () => {
  test('Page loads without unhandled JavaScript exceptions or console errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    // Capture console.error messages
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore known harmless third-party notices or favicon missing in dev
        if (!text.includes('favicon.ico')) {
          consoleErrors.push(text);
        }
      }
    });

    // Capture uncaught exceptions / runtime errors
    page.on('pageerror', (exception) => {
      pageErrors.push(exception.message);
    });

    // Navigate to target
    await page.goto('/', { waitUntil: 'networkidle' });

    // Allow brief time for delayed scripts/analytics to execute
    await page.waitForTimeout(1000);

    if (pageErrors.length > 0) {
      console.error('[FAILED] Uncaught JavaScript exceptions:', pageErrors);
    }
    if (consoleErrors.length > 0) {
      console.warn('[WARN] Console error logs detected:', consoleErrors);
    }

    // Fail if there are unhandled runtime exceptions
    expect(pageErrors, `Unhandled page errors: ${pageErrors.join(' | ')}`).toHaveLength(0);
    // Fail if there are critical console errors
    expect(consoleErrors, `Console errors logged: ${consoleErrors.join(' | ')}`).toHaveLength(0);
  });
});
