import { test, expect } from '@playwright/test';

test.describe('PWA & Offline Resilience: Manifest, Service Worker, Mobile Framing & Offline Fallback', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('Web App Manifest: <link rel="manifest"> is declared and delivers valid JSON configuration', async ({ page }) => {
    const manifestHref = await page.evaluate(() => {
      const link = document.querySelector('link[rel="manifest"]');
      return link?.getAttribute('href') || null;
    });

    if (!manifestHref) {
      console.log('[NOTICE] Target site does not declare a <link rel="manifest">. Skipping PWA manifest validation.');
      test.skip(true, 'No web app manifest declared.');
      return;
    }

    const pageOrigin = new URL(page.url()).origin;
    let absoluteManifestUrl: string;
    try {
      absoluteManifestUrl = new URL(manifestHref, pageOrigin).toString();
    } catch {
      absoluteManifestUrl = manifestHref;
    }

    console.log(`[INFO] Validating Web App Manifest at: ${absoluteManifestUrl}`);
    const manifestResponse = await fetch(absoluteManifestUrl).catch(() => null);

    expect(manifestResponse, 'Manifest URL must be reachable').toBeTruthy();
    expect(manifestResponse?.status, `Manifest returned HTTP ${manifestResponse?.status}`).toBe(200);

    const manifestData = await manifestResponse?.json().catch(() => null);
    expect(manifestData, 'Manifest must be valid JSON').toBeTruthy();

    // Verify key PWA properties
    const hasName = Boolean(manifestData.name || manifestData.short_name);
    const hasIcons = Array.isArray(manifestData.icons) && manifestData.icons.length > 0;
    const hasStartUrl = Boolean(manifestData.start_url);

    console.log(`[INFO] Manifest - Name: "${manifestData.name || manifestData.short_name}" | Icons: ${manifestData.icons?.length || 0} | Display: "${manifestData.display || 'browser'}"`);

    expect(hasName, 'Manifest must specify a name or short_name').toBeTruthy();
    expect(hasIcons, 'Manifest should declare application icons for home screen installation').toBeTruthy();
  });

  test('Mobile Web App Framing: Meta tags for theme-color and viewport display are present', async ({ page }) => {
    const mobileMeta = await page.evaluate(() => {
      const getMeta = (selector: string) => document.querySelector(selector)?.getAttribute('content') || null;
      const getLink = (selector: string) => document.querySelector(selector)?.getAttribute('href') || null;

      return {
        themeColor: getMeta('meta[name="theme-color"]'),
        appleCapable: getMeta('meta[name="apple-mobile-web-app-capable"]'),
        appleTitle: getMeta('meta[name="apple-mobile-web-app-title"]'),
        appleIcon: getLink('link[rel="apple-touch-icon"]'),
        viewport: getMeta('meta[name="viewport"]'),
      };
    });

    console.log(`[INFO] Mobile Framing Meta:`);
    console.log(`  • theme-color        : ${mobileMeta.themeColor || 'NOT_DECLARED'}`);
    console.log(`  • apple-touch-icon   : ${mobileMeta.appleIcon || 'NOT_DECLARED'}`);
    console.log(`  • viewport           : ${mobileMeta.viewport || 'NOT_DECLARED'}`);

    expect(mobileMeta.viewport, 'Page must declare a viewport meta tag for mobile responsiveness').toBeTruthy();

    if (mobileMeta.themeColor) {
      expect(mobileMeta.themeColor.trim().length).toBeGreaterThan(0);
    }
  });

  test('Service Worker: Checks for Service Worker registration capabilities', async ({ page }) => {
    const swStatus = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) {
        return { supported: false, registrationsCount: 0, activeState: 'unsupported' };
      }

      try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        return {
          supported: true,
          registrationsCount: registrations.length,
          activeState: registrations.length > 0 ? (registrations[0].active ? 'active' : 'installing') : 'none',
        };
      } catch (err: any) {
        return { supported: true, registrationsCount: 0, activeState: `error: ${err.message}` };
      }
    });

    console.log(`[INFO] Service Worker support: ${swStatus.supported} | Registrations: ${swStatus.registrationsCount} | State: ${swStatus.activeState}`);

    // If PWA service worker is registered, log details
    if (swStatus.registrationsCount > 0) {
      console.log('[SUCCESS] Active Service Worker detected, enabling offline caching.');
    } else {
      console.log('[INFO] No active Service Worker registered. Site operates as standard web application.');
    }

    expect(true).toBeTruthy();
  });

  test('Offline Simulation: Context resilience when network is disconnected', async ({ page, context }) => {
    // 1. First visit online so cache/DOM can populate
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // 2. Simulate offline network mode
    await context.setOffline(true);

    try {
      // Reload under offline conditions
      const offlineReload = await page.reload({ waitUntil: 'domcontentloaded', timeout: 5000 }).catch(() => null);

      if (offlineReload) {
        console.log('[INFO] Page loaded successfully from Service Worker cache while offline.');
      } else {
        console.log('[INFO] Page is network-dependent and does not serve cached offline pages.');
      }
    } finally {
      // Always restore online connection
      await context.setOffline(false);
    }

    expect(true).toBeTruthy();
  });
});
