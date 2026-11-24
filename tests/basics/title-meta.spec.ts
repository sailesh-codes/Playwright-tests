import { test, expect } from '@playwright/test';

test.describe('Basics: Title & Meta Tags Audit', () => {
  test.beforeEach(async ({ page }) => {
    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(response?.status(), 'Page response status should be successful (200-399)').toBeLessThan(400);
  });

  test('Page has a valid non-empty title', async ({ page }) => {
    const title = await page.title();
    console.log(`[INFO] Page Title: "${title}"`);
    expect(title).toBeDefined();
    expect(title.trim().length, 'Title must not be empty').toBeGreaterThan(0);
    expect(title.toLowerCase()).not.toBe('untitled');
  });

  test('Page has proper viewport meta tag for mobile responsiveness', async ({ page }) => {
    const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(viewportMeta, 'Viewport meta tag must exist').toBeTruthy();
    expect(viewportMeta).toContain('width=device-width');
  });

  test('Page has SEO description or OpenGraph meta tags', async ({ page }) => {
    const description = await page.locator('meta[name="description"]').getAttribute('content').catch(() => null);
    const ogDescription = await page.locator('meta[property="og:description"]').getAttribute('content').catch(() => null);
    const ogTitle = await page.locator('meta[property="og:title"]').getAttribute('content').catch(() => null);

    const hasMetaDescription = !!(description || ogDescription);
    console.log(`[INFO] Description: ${description || ogDescription || 'N/A'}`);
    console.log(`[INFO] OG Title: ${ogTitle || 'N/A'}`);

    expect(hasMetaDescription, 'Page should have a meta description or og:description for search engines').toBeTruthy();
  });

  test('Page has character encoding specified', async ({ page }) => {
    const charsetMeta = await page.locator('meta[charset]').count();
    const httpEquivCharset = await page.locator('meta[http-equiv="Content-Type"]').count();
    expect(charsetMeta + httpEquivCharset, 'Page must define character encoding (e.g. UTF-8)').toBeGreaterThan(0);
  });
});
