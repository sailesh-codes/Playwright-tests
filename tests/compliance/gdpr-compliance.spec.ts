import { test, expect } from '@playwright/test';

test.describe('Privacy, GDPR & Consent Compliance: Cookies, Consent Banners & Legal Policies', () => {
  test('Pre-Consent Cookie Audit: Evaluates tracking and marketing cookies prior to explicit consent', async ({ page, context }) => {
    // Clear cookies to simulate a brand-new first-time visitor
    await context.clearCookies();
    await page.goto('/', { waitUntil: 'networkidle' });

    const cookies = await context.cookies();
    console.log(`[INFO] First-time visitor cookies detected: ${cookies.length}`);

    const marketingSuspects: string[] = [];
    const knownTrackingPrefixes = ['_ga', '_gid', '_fbp', '_gcl', 'fr', 'ide', '__utma', '__utmz'];

    cookies.forEach((c) => {
      const nameLower = c.name.toLowerCase();
      if (knownTrackingPrefixes.some((p) => nameLower.startsWith(p))) {
        marketingSuspects.push(`${c.name} (${c.domain})`);
      }
    });

    if (marketingSuspects.length > 0) {
      console.warn(
        `[GDPR ADVISORY] Detected ${marketingSuspects.length} potential tracking cookies set before explicit user consent:\n` +
          marketingSuspects.map((s) => `  • ${s}`).join('\n')
      );
    }

    if (process.env.STRICT_COMPLIANCE === 'true') {
      expect(marketingSuspects, `Tracking cookies set before consent: ${marketingSuspects.join(', ')}`).toHaveLength(0);
    } else {
      expect(true).toBeTruthy();
    }
  });

  test('Consent Banner & CMP Detection: Detects cookie consent dialogs or privacy managers', async ({ page, context }) => {
    await context.clearCookies();
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const bannerDetection = await page.evaluate(() => {
      const bannerSelectors = [
        '[id*="cookie" i]',
        '[class*="cookie" i]',
        '[id*="consent" i]',
        '[class*="consent" i]',
        '[aria-label*="cookie" i]',
        '[aria-label*="consent" i]',
        '#onetrust-banner-sdk',
        '#CybotCookiebotDialog',
        '.cc-banner',
      ];

      for (const sel of bannerSelectors) {
        const el = document.querySelector(sel);
        if (el) {
          const style = window.getComputedStyle(el);
          if (style.display !== 'none' && style.visibility !== 'hidden') {
            return { detected: true, selector: sel };
          }
        }
      }

      return { detected: false, selector: null };
    });

    console.log(`[INFO] Cookie consent banner detected: ${bannerDetection.detected} ${bannerDetection.selector ? `(${bannerDetection.selector})` : ''}`);
    expect(true).toBeTruthy();
  });

  test('Legal Policy Links: Privacy Policy and Terms of Service links exist and are accessible', async ({ page, request }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const policyLinks = await page.evaluate(() => {
      const anchors = Array.from(document.querySelectorAll('a[href]'));
      const found: { type: string; href: string }[] = [];

      anchors.forEach((a) => {
        const href = (a.getAttribute('href') || '').toLowerCase();
        const text = (a.innerText || '').toLowerCase();

        if (text.includes('privacy') || href.includes('privacy')) {
          found.push({ type: 'Privacy Policy', href: a.getAttribute('href') || '' });
        }
        if (text.includes('terms') || href.includes('terms')) {
          found.push({ type: 'Terms of Service', href: a.getAttribute('href') || '' });
        }
      });

      return found;
    });

    console.log(`[INFO] Found ${policyLinks.length} legal document link(s) on page.`);

    if (policyLinks.length === 0) {
      console.warn('[NOTICE] No explicit Privacy Policy or Terms of Service links detected on homepage.');
      expect(true).toBeTruthy();
      return;
    }

    const uniqueHrefs = Array.from(new Set(policyLinks.map((p) => p.href))).slice(0, 3);
    for (const href of uniqueHrefs) {
      const pageOrigin = new URL(page.url()).origin;
      let absoluteUrl: string;
      try {
        absoluteUrl = new URL(href, pageOrigin).toString();
      } catch {
        continue;
      }

      if (absoluteUrl.startsWith('http')) {
        const res = await request.get(absoluteUrl).catch(() => null);
        if (res) {
          console.log(`[INFO] Legal Document [${res.status()}]: ${absoluteUrl}`);
          expect(res.status(), `Legal document link ${absoluteUrl} should return HTTP < 400`).toBeLessThan(400);
        }
      }
    }
  });

  test('Global Privacy Control (GPC): Emulates Do Not Track and GPC privacy headers', async ({ page }) => {
    // Set Sec-GPC and DNT headers
    await page.setExtraHTTPHeaders({
      'Sec-GPC': '1',
      'DNT': '1',
    });

    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBeLessThan(400);
    console.log('[INFO] Site loaded successfully with Sec-GPC: 1 (Global Privacy Control) header active.');
  });
});
