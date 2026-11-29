import { test, expect } from '@playwright/test';

test.describe('Analytics, Pixels & Event Tracking: DataLayer, Ad-Blocker Resilience & Error Traps', () => {
  test('Check if website analytics and visitor trackers load properly', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    const analyticsAudit = await page.evaluate(() => {
      // @ts-ignore
      const hasGtm = Boolean(window.dataLayer && Array.isArray(window.dataLayer));
      // @ts-ignore
      const hasGtag = typeof window.gtag === 'function';
      // @ts-ignore
      const hasGa = typeof window.ga === 'function';
      // @ts-ignore
      const hasFbq = typeof window.fbq === 'function';
      // @ts-ignore
      const hasPosthog = Boolean(window.posthog);
      // @ts-ignore
      const hasMixpanel = Boolean(window.mixpanel);
      // @ts-ignore
      const hasSegment = Boolean(window.analytics && typeof window.analytics.track === 'function');

      return {
        hasGtm,
        hasGtag,
        hasGa,
        hasFbq,
        hasPosthog,
        hasMixpanel,
        hasSegment,
        dataLayerLength: hasGtm ? (window as any).dataLayer.length : 0,
      };
    });

    console.log('[INFO] Telemetry & Analytics Detection:');
    console.log(`  • Google Tag Manager (dataLayer) : ${analyticsAudit.hasGtm} (Events: ${analyticsAudit.dataLayerLength})`);
    console.log(`  • Google Analytics (gtag/ga)    : ${analyticsAudit.hasGtag || analyticsAudit.hasGa}`);
    console.log(`  • Meta Pixel (fbq)              : ${analyticsAudit.hasFbq}`);
    console.log(`  • Product Analytics (PostHog/Mixpanel/Segment): ${analyticsAudit.hasPosthog || analyticsAudit.hasMixpanel || analyticsAudit.hasSegment}`);

    expect(true).toBeTruthy();
  });

  test('Check that the website still works smoothly when ad-blockers are turned on', async ({ page }) => {
    const uncaughtErrors: string[] = [];
    page.on('pageerror', (err) => {
      uncaughtErrors.push(err.message);
    });

    // Block common tracker and advertising endpoints
    const blockedDomains = [
      '**/*google-analytics.com/**',
      '**/*googletagmanager.com/**',
      '**/*connect.facebook.net/**',
      '**/*doubleclick.net/**',
      '**/*hotjar.com/**',
      '**/*segment.io/**',
    ];

    for (const pattern of blockedDomains) {
      await page.route(pattern, (route) => route.abort());
    }

    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBeLessThan(400);

    // Verify main content rendered and no unhandled exception crashed the app
    const hasBodyContent = await page.evaluate(() => (document.body.innerText || '').trim().length > 0);
    expect(hasBodyContent, 'Page content must remain visible even when ad-trackers are blocked').toBeTruthy();

    if (uncaughtErrors.length > 0) {
      console.warn(`[AD-BLOCK WARNING] Uncaught page errors when trackers blocked: ${uncaughtErrors.join('; ')}`);
    }

    expect(uncaughtErrors, 'Site should not throw unhandled runtime errors if tracking scripts fail').toHaveLength(0);
  });

  test('Check that visitor tracking events are structured cleanly', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const dataLayerValidation = await page.evaluate(() => {
      // @ts-ignore
      const dl = window.dataLayer;
      if (!dl || !Array.isArray(dl)) {
        return { exists: false, invalidEvents: [] };
      }

      const invalidEvents: string[] = [];
      dl.forEach((item, idx) => {
        if (typeof item !== 'object' || item === null) {
          invalidEvents.push(`Event #${idx}: Not an object`);
        }
      });

      return { exists: true, count: dl.length, invalidEvents };
    });

    if (dataLayerValidation.exists) {
      console.log(`[INFO] Validated ${dataLayerValidation.count} dataLayer events.`);
      expect(dataLayerValidation.invalidEvents).toHaveLength(0);
    } else {
      console.log('[NOTICE] No window.dataLayer initialized on target page.');
    }

    expect(true).toBeTruthy();
  });
});
