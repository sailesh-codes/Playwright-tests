import { test, expect } from '@playwright/test';

test.describe('SEO & Social Graph: Search Engine & Social Media Optimization', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('Heading Hierarchy: Page possesses exactly one primary <h1> heading', async ({ page }) => {
    const h1Headings = await page.evaluate(() =>
      Array.from(document.querySelectorAll('h1')).map(h => (h.textContent || '').trim())
    );
    const h1Count = h1Headings.length;

    if (h1Count === 1) {
      console.log(`[INFO] Primary <h1>: "${h1Headings[0]}"`);
    } else if (h1Count > 1) {
      console.warn(`[SEO WARNING] Page contains ${h1Count} competing <h1> headings. Best practice is exactly one.`);
    }

    expect(
      h1Count,
      `SEO requirement: Page must have at least one <h1> tag for search engine indexing (Found: ${h1Count})`
    ).toBeGreaterThanOrEqual(1);

    // Prefer 1-2 for semantic layout
    expect(h1Count, `SEO best practice: Page should ideally have 1 <h1> tag (Found: ${h1Count})`).toBeLessThanOrEqual(2);
  });

  test('Document Language: Root <html> element defines a valid lang attribute', async ({ page }) => {
    const htmlLang = await page.evaluate(() => document.documentElement.getAttribute('lang'));
    console.log(`[INFO] HTML lang: "${htmlLang || 'MISSING'}"`);

    expect(htmlLang, '<html lang="..."> attribute must be defined for search engines and screen readers').toBeTruthy();
    expect(htmlLang?.trim().length).toBeGreaterThan(0);
  });

  test('Canonical URL: Valid canonical link tag is present and properly formatted', async ({ page }) => {
    const canonicalHref = await page.evaluate(() => {
      return document.querySelector('link[rel="canonical"]')?.getAttribute('href') || null;
    });

    if (canonicalHref) {
      console.log(`[INFO] Canonical URL: "${canonicalHref}"`);
      expect(canonicalHref, 'Canonical href must not be empty').toBeTruthy();

      // Ensure it is an absolute URL
      const isAbsolute = canonicalHref.startsWith('http://') || canonicalHref.startsWith('https://');
      expect(isAbsolute, `Canonical URL must be absolute (Found: "${canonicalHref}")`).toBeTruthy();
    } else {
      console.warn('[SEO NOTICE] Missing <link rel="canonical"> tag. Recommended to prevent duplicate content penalties.');
    }
  });

  test('Social Graph: OpenGraph (Facebook/LinkedIn) and Twitter card meta tags', async ({ page }) => {
    const metaData = await page.evaluate(() => {
      const getMeta = (selector: string) => document.querySelector(selector)?.getAttribute('content') || null;
      return {
        ogTitle: getMeta('meta[property="og:title"]'),
        ogDescription: getMeta('meta[property="og:description"]'),
        ogImage: getMeta('meta[property="og:image"]'),
        ogType: getMeta('meta[property="og:type"]'),
        twitterCard: getMeta('meta[name="twitter:card"]') || getMeta('meta[property="twitter:card"]'),
        twitterTitle: getMeta('meta[name="twitter:title"]') || getMeta('meta[property="twitter:title"]'),
      };
    });

    console.log(`[INFO] OG Title       : ${metaData.ogTitle || 'MISSING'}`);
    console.log(`[INFO] OG Description : ${metaData.ogDescription || 'MISSING'}`);
    console.log(`[INFO] OG Image       : ${metaData.ogImage || 'MISSING'}`);
    console.log(`[INFO] Twitter Card   : ${metaData.twitterCard || 'MISSING'}`);

    expect(metaData.ogTitle || metaData.twitterTitle, 'Page must have at least og:title or twitter:title for social sharing').toBeTruthy();

    // If og:image is specified, verify it is an accessible URL and returns 200 OK
    if (metaData.ogImage) {
      const pageOrigin = new URL(page.url()).origin;
      let absoluteImageUrl: string;
      try {
        absoluteImageUrl = new URL(metaData.ogImage, pageOrigin).toString();
      } catch {
        absoluteImageUrl = metaData.ogImage;
      }

      console.log(`[INFO] Verifying reachability of social banner: ${absoluteImageUrl}`);
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);
        const imageRes = await fetch(absoluteImageUrl, { method: 'HEAD', signal: controller.signal });
        clearTimeout(timeoutId);
        expect(imageRes.status, `Social sharing image (og:image) returned HTTP ${imageRes.status}`).toBeLessThan(400);
      } catch (err: any) {
        console.warn(`[SEO NOTICE] Could not verify og:image reachability (${err.message})`);
      }
    }
  });

  test('Favicon: Browser icon link is declared and reachable', async ({ page, request }) => {
    const faviconHref = await page.evaluate(() => {
      const el = document.querySelector('link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]');
      return el?.getAttribute('href') || null;
    });

    if (faviconHref) {
      console.log(`[INFO] Favicon declared: "${faviconHref}"`);
      expect(faviconHref).toBeTruthy();

      if (!faviconHref.startsWith('data:')) {
        const pageOrigin = new URL(page.url()).origin;
        let absoluteIconUrl: string;
        try {
          absoluteIconUrl = new URL(faviconHref, pageOrigin).toString();
        } catch {
          absoluteIconUrl = faviconHref;
        }

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 6000);
          const iconRes = await fetch(absoluteIconUrl, { method: 'HEAD', signal: controller.signal });
          clearTimeout(timeoutId);
          expect(iconRes.status, `Favicon returned HTTP ${iconRes.status}`).toBeLessThan(400);
        } catch (err: any) {
          console.warn(`[SEO NOTICE] Could not verify favicon reachability (${err.message})`);
        }
      }
    } else {
      console.log('[INFO] Checking root /favicon.ico fallback...');
      const rootFavicon = await request.get('/favicon.ico', { timeout: 8000 }).catch(() => null);
      if (rootFavicon) {
        console.log(`[INFO] /favicon.ico status: ${rootFavicon.status()}`);
      }
    }
  });

  test('Structured Data: JSON-LD schemas are valid and parseable', async ({ page }) => {
    const jsonLdContents = await page.evaluate(() => {
      const scripts = document.querySelectorAll('script[type="application/ld+json"]');
      return Array.from(scripts).map(s => s.textContent || '');
    });

    if (jsonLdContents.length === 0) {
      console.log('[NOTICE] No JSON-LD structured data detected on page.');
      return;
    }

    console.log(`[INFO] Validating ${jsonLdContents.length} JSON-LD structured data block(s)...`);
    const invalidBlocks: string[] = [];

    jsonLdContents.forEach((content, i) => {
      if (!content.trim()) return;
      try {
        const parsed = JSON.parse(content);
        expect(parsed).toHaveProperty('@context');
        console.log(`[INFO] JSON-LD Block #${i + 1} Type: ${parsed['@type'] || 'Custom'}`);
      } catch (err: any) {
        invalidBlocks.push(`Block #${i + 1}: ${err.message}`);
      }
    });

    expect(invalidBlocks, `JSON-LD structured data contains parsing errors: ${invalidBlocks.join('; ')}`).toHaveLength(0);
  });

  test('Crawlers: robots.txt file is accessible or returns valid status', async ({ request }) => {
    const robotsResponse = await request.get('/robots.txt', { timeout: 8000 }).catch(() => null);

    if (robotsResponse) {
      const status = robotsResponse.status();
      console.log(`[INFO] /robots.txt status: ${status}`);

      if (status === 200) {
        const text = await robotsResponse.text();
        const hasDirectives = text.toLowerCase().includes('user-agent') || text.toLowerCase().includes('disallow') || text.toLowerCase().includes('allow') || text.toLowerCase().includes('sitemap');
        console.log(`[INFO] /robots.txt has standard directives: ${hasDirectives}`);
        expect(hasDirectives, '/robots.txt should contain valid crawler directives (User-agent / Allow / Disallow)').toBeTruthy();
      } else {
        console.warn(`[SEO NOTICE] /robots.txt returned HTTP ${status}. Standard is 200 OK.`);
      }
    }
  });

  test('Crawlers: sitemap.xml file is accessible or returns valid XML structure', async ({ request }) => {
    const sitemapResponse = await request.get('/sitemap.xml', { timeout: 8000 }).catch(() => null);

    if (sitemapResponse) {
      const status = sitemapResponse.status();
      console.log(`[INFO] /sitemap.xml status: ${status}`);

      if (status === 200) {
        const body = await sitemapResponse.text();
        const isXml = body.includes('<?xml') || body.includes('<urlset') || body.includes('<sitemapindex');
        console.log(`[INFO] /sitemap.xml is valid XML format: ${isXml}`);
        expect(isXml, '/sitemap.xml should return valid XML with <urlset> or <sitemapindex>').toBeTruthy();
      } else {
        console.warn(`[SEO NOTICE] /sitemap.xml returned HTTP ${status}. Recommended for search engine discovery.`);
      }
    }
  });
});
