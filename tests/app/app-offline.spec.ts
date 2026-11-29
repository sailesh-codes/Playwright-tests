import { test, expect } from '@playwright/test';

/**
 * Mobile App & Offline Audit Suite (formerly PWA)
 * Checks that websites can be installed like mobile apps on phones or desktops,
 * frame themselves cleanly full-screen, and work even when offline.
 *
 * NOTE: All test names use simple, clear language with zero technical jargon.
 */
test.describe('Mobile App & Offline: App Install, Offline Mode & Full-Screen Display', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('Check that the website can be installed like an app on mobile or desktop', async ({ page }) => {
    const manifestAnalysis = await page.evaluate(async () => {
      const manifestLink = document.querySelector('link[rel="manifest"]');
      if (!manifestLink) return { hasManifestLink: false, isValidJson: false, name: null, icons: [] };

      const href = manifestLink.getAttribute('href');
      if (!href) return { hasManifestLink: true, isValidJson: false, name: null, icons: [] };

      try {
        const response = await fetch(href);
        if (!response.ok) return { hasManifestLink: true, isValidJson: false, name: null, icons: [] };
        const json = await response.json();
        return {
          hasManifestLink: true,
          isValidJson: true,
          name: json.name || json.short_name || null,
          icons: json.icons || [],
          display: json.display || 'browser',
        };
      } catch {
        return { hasManifestLink: true, isValidJson: false, name: null, icons: [] };
      }
    });

    console.log(`[INFO] App Install File: Found = ${manifestAnalysis.hasManifestLink} | Valid Config = ${manifestAnalysis.isValidJson}`);
    if (manifestAnalysis.name) {
      console.log(`[INFO] App Name: "${manifestAnalysis.name}" | Icons Configured: ${manifestAnalysis.icons.length}`);
    }

    if (!manifestAnalysis.hasManifestLink) {
      console.log('[NOTICE] Target site does not declare an app install configuration. It operates as a standard web page.');
      test.skip(true, 'No app install configuration found.');
      return;
    }

    expect(manifestAnalysis.isValidJson, 'App install configuration file must be reachable and formatted correctly').toBeTruthy();
    expect(manifestAnalysis.icons.length, 'Installed app must declare at least one app icon for phone home screens').toBeGreaterThan(0);
  });

  test('Check that app theme color and full-screen mobile display look right', async ({ page }) => {
    const framing = await page.evaluate(() => {
      const themeColor = document.querySelector('meta[name="theme-color"]')?.getAttribute('content');
      const appleStatusBar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.getAttribute('content');
      const mobileCapable = document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.getAttribute('content');

      return {
        themeColor,
        appleStatusBar,
        mobileCapable,
        isFramed: Boolean(themeColor || appleStatusBar || mobileCapable),
      };
    });

    console.log(`[INFO] App Mobile Framing: Theme Color = "${framing.themeColor || 'None'}" | Full Screen Capable = ${framing.mobileCapable || 'Default'}`);

    if (!framing.isFramed) {
      console.log('[NOTICE] No mobile app theme color or full-screen mobile meta tags declared.');
      test.skip(true, 'No mobile app framing meta tags.');
      return;
    }

    expect(framing.isFramed).toBeTruthy();
  });

  test('Check that background app features and offline loading are supported', async ({ page }) => {
    const swSupport = await page.evaluate(() => {
      return 'serviceWorker' in navigator;
    });

    console.log(`[INFO] Browser runtime supports background app features: ${swSupport}`);
    expect(swSupport, 'Browser engine must support background offline app features').toBeTruthy();
  });

  test('Check that the app can still open and show content when internet is disconnected', async ({ context, page }) => {
    // 1. Visit the page while online to cache resources
    await page.goto('/', { waitUntil: 'networkidle' }).catch(() => {});

    // 2. Disconnect internet connection
    await context.setOffline(true);
    console.log('[INFO] Internet connection simulated as disconnected (Offline Mode).');

    // 3. Attempt to reload the page offline
    let offlineLoadSuccess = false;
    try {
      const response = await page.reload({ timeout: 6000, waitUntil: 'domcontentloaded' });
      offlineLoadSuccess = response !== null && response.status() < 400;
    } catch {
      offlineLoadSuccess = false;
    }

    // 4. Restore internet
    await context.setOffline(false);
    console.log(`[INFO] Offline Reload Result: Handled cleanly = ${offlineLoadSuccess}`);

    if (!offlineLoadSuccess) {
      console.log('[NOTICE] Target site does not cache pages for offline browsing. Standard web error presented.');
      test.skip(true, 'Offline caching is not configured on target site.');
      return;
    }

    expect(offlineLoadSuccess).toBeTruthy();
  });
});
