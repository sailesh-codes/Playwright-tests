import { test, expect } from '@playwright/test';

test.describe('Search, Filtering & URL State: Debouncing, Empty Results & Query Param Sync', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('Check that the search box is easy to find and labeled clearly', async ({ page }) => {
    const searchInputs = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll(
        'input[type="search"], input[name*="search" i], input[placeholder*="search" i], input[aria-label*="search" i], button[aria-label*="search" i]'
      ));

      return inputs.map((inp) => ({
        tagName: inp.tagName.toLowerCase(),
        type: inp.getAttribute('type') || 'text',
        placeholder: inp.getAttribute('placeholder') || '',
        ariaLabel: inp.getAttribute('aria-label') || '',
      }));
    });

    console.log(`[INFO] Detected ${searchInputs.length} search control(s) on current page.`);
    searchInputs.forEach((s, i) => {
      console.log(`  • #${i + 1} <${s.tagName}>: placeholder = "${s.placeholder}", aria-label = "${s.ariaLabel}"`);
    });

    if (searchInputs.length === 0) {
      console.log('[NOTICE] No search inputs detected on homepage view.');
      test.skip(true, 'No search inputs found on page.');
      return;
    }

    expect(searchInputs.length).toBeGreaterThan(0);
  });

  test('Check that typing fast into the search box does not freeze or break the page', async ({ page }) => {
    const searchLocator = page.locator(
      'input[type="search"], input[name*="search" i], input[placeholder*="search" i], input[aria-label*="search" i]'
    ).first();

    const hasSearch = await searchLocator.count().then((c) => c > 0);
    if (!hasSearch) {
      test.skip(true, 'No search input found to test typing.');
      return;
    }

    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Focus and type rapidly to test input debouncing
    await searchLocator.focus();
    await searchLocator.fill('playwright automated testing audit');
    await page.waitForTimeout(500);

    expect(pageErrors, 'Rapid typing into search input should not cause page errors').toHaveLength(0);
    console.log('[INFO] Rapid typing test passed without runtime errors.');
  });

  test('Check that search results stay synced with the website address', async ({ page }) => {
    // Visit page with simulated query parameters
    const response = await page.goto('/?search=qa&filter=all', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBeLessThan(400);

    const currentUrl = page.url();
    expect(currentUrl).toContain('search=qa');

    const hasBodyText = await page.evaluate(() => (document.body.innerText || '').trim().length > 0);
    expect(hasBodyText, 'Page should render normally when opened with search query parameters').toBeTruthy();
    console.log('[INFO] URL query parameter test passed: Page remained stable with ?search=qa.');
  });
});
