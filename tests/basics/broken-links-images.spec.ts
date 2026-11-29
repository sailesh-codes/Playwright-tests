import { test, expect } from '@playwright/test';

test.describe('Basics: Broken Links and Images Audit', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
  });

  test('Check that all images load properly without broken image icons', async ({ page }) => {
    // Select all images present in DOM
    const images = page.locator('img');
    const imageCount = await images.count();
    console.log(`[INFO] Auditing ${imageCount} image(s)...`);

    const brokenImages: string[] = [];

    for (let i = 0; i < imageCount; i++) {
      const img = images.nth(i);
      const isVisible = await img.isVisible().catch(() => false);
      const src = await img.getAttribute('src');

      if (!src || src.startsWith('data:')) {
        continue; // Skip inline data URIs or empty src
      }

      // Verify that the browser rendered the image with natural dimensions
      const isLoaded = await img.evaluate((el: HTMLImageElement) => {
        return el.complete && el.naturalWidth > 0 && el.naturalHeight > 0;
      }).catch(() => false);

      if (isVisible && !isLoaded) {
        brokenImages.push(src);
      }
    }

    if (brokenImages.length > 0) {
      console.error('[FAILED] Broken images detected:', brokenImages);
    }

    expect(brokenImages, `Found broken images: ${brokenImages.join(', ')}`).toHaveLength(0);
  });

  test('Check that all clickable links work and do not lead to 404 missing pages', async ({ page, request }) => {
    // Gather all anchor links
    const linkElements = page.locator('a[href]');
    const count = await linkElements.count();
    const baseUrl = page.url();

    const checkedUrls = new Set<string>();
    const brokenLinks: { url: string; status: number }[] = [];

    // Audit up to 25 unique internal links to avoid overloading the test
    const maxLinksToAudit = 25;

    for (let i = 0; i < count && checkedUrls.size < maxLinksToAudit; i++) {
      const href = await linkElements.nth(i).getAttribute('href');
      if (!href) continue;

      // Filter out anchors, javascript, mailto, tel
      if (href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:')) {
        continue;
      }

      let absoluteUrl: string;
      try {
        absoluteUrl = new URL(href, baseUrl).toString();
      } catch {
        continue;
      }

      // Check only same-origin links
      const currentHost = new URL(baseUrl).host;
      if (new URL(absoluteUrl).host !== currentHost) {
        continue;
      }

      if (checkedUrls.has(absoluteUrl)) continue;
      checkedUrls.add(absoluteUrl);

      try {
        const response = await request.fetch(absoluteUrl, { method: 'HEAD' });
        // Some servers reject HEAD, fallback to GET if 405 Method Not Allowed
        const status = response.status() === 405 
          ? (await request.fetch(absoluteUrl, { method: 'GET' })).status() 
          : response.status();

        if (status >= 400) {
          brokenLinks.push({ url: absoluteUrl, status });
        }
      } catch (err: any) {
        brokenLinks.push({ url: absoluteUrl, status: 0 });
      }
    }

    console.log(`[INFO] Audited ${checkedUrls.size} internal link(s).`);
    if (brokenLinks.length > 0) {
      console.error('[FAILED] Broken links detected:', brokenLinks);
    }

    expect(brokenLinks, `Found broken links: ${JSON.stringify(brokenLinks)}`).toHaveLength(0);
  });
});
