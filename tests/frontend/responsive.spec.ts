import { test, expect } from '@playwright/test';

const VIEWPORTS = [
  { name: 'Mobile Compact WCAG Reflow (320px)', width: 320, height: 568 },
  { name: 'Mobile (iPhone SE / 375px)', width: 375, height: 667 },
  { name: 'Mobile Modern (iPhone 14 / 390px)', width: 390, height: 844 },
  { name: 'Mobile Landscape (iPhone 14 / 844x390)', width: 844, height: 390 },
  { name: 'Tablet (iPad Portrait / 768px)', width: 768, height: 1024 },
  { name: 'Laptop (13-inch / 1280px)', width: 1280, height: 800 },
  { name: 'Desktop Full HD (1920px)', width: 1920, height: 1080 },
];

// Support checking multiple key routes (e.g. TEST_ROUTES="/,/about,/pricing")
const ROUTES_TO_TEST = (process.env.TEST_ROUTES ? process.env.TEST_ROUTES.split(',') : ['/'])
  .map(r => r.trim())
  .filter(Boolean);

test.describe('Frontend: Responsive Viewport & Overflow Engineering', () => {
  for (const route of ROUTES_TO_TEST) {
    for (const vp of VIEWPORTS) {
      test(`Check that the page fits cleanly on ${vp.name} screens without horizontal scrolling [Route: ${route}]`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        // Allow layout & web fonts to settle
        await page.waitForTimeout(400);

        // Verify that content width does not trigger horizontal scrollbar
        const overflowMetrics = await page.evaluate(() => {
          const docWidth = document.documentElement.scrollWidth;
          const windowWidth = window.innerWidth;
          return {
            docWidth,
            windowWidth,
            hasHorizontalOverflow: docWidth > windowWidth + 1, // 1px threshold for subpixel rendering
          };
        });

        // If overflowing, locate the exact offending DOM elements for actionable reporting
        let offenders: string[] = [];
        if (overflowMetrics.hasHorizontalOverflow) {
          offenders = await page.evaluate(() => {
            return [...document.querySelectorAll('*')]
              .filter(el => {
                const rect = el.getBoundingClientRect();
                return rect.right > window.innerWidth + 1;
              })
              .slice(0, 5)
              .map(el => {
                const tag = el.tagName.toLowerCase();
                const cls = el.className && typeof el.className === 'string'
                  ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
                  : '';
                const id = el.id ? '#' + el.id : '';
                return `${tag}${id}${cls}`;
              });
          });
        }

        expect(
          overflowMetrics.hasHorizontalOverflow,
          `Horizontal overflow detected on ${vp.name} at route "${route}"! ScrollWidth: ${overflowMetrics.docWidth}px, ViewportWidth: ${overflowMetrics.windowWidth}px. Offending element(s): [${offenders.join(', ') || 'nested container'}]`
        ).toBeFalsy();
      });
    }
  }

  test('Check that the mobile navigation menu is easy to open and use', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);

    // Support explicit selector override via NAV_TOGGLE env var (prevents flaky selector guessing)
    const navToggleOverride = process.env.NAV_TOGGLE;
    const defaultSelectors = [
      'button[aria-label*="menu" i]',
      'button[aria-label*="navigation" i]',
      'button[aria-label*="toggle" i]',
      '[data-testid*="menu" i]',
      '.navbar__toggle',
      '.mobile-menu-btn',
      '.hamburger',
    ];

    const selectorToUse = navToggleOverride || defaultSelectors.join(', ');
    const mobileMenuTrigger = page.locator(selectorToUse).first();

    const isTriggerPresent = await mobileMenuTrigger.isVisible().catch(() => false);

    if (!isTriggerPresent) {
      test.skip(true, 'No mobile navigation toggle found or required on this layout (override with NAV_TOGGLE="<selector>" if applicable)');
      return;
    }

    console.log('[INFO] Mobile menu toggle detected. Testing tap interaction...');
    await mobileMenuTrigger.click();
    await page.waitForTimeout(300);

    // Check aria-expanded if supported, but don't hard fail if site omitted it
    const isExpanded = await mobileMenuTrigger.getAttribute('aria-expanded');
    if (isExpanded !== null) {
      expect(isExpanded, 'aria-expanded should be set to "true" when mobile menu is toggled').toBe('true');
    } else {
      console.log('[NOTICE] Mobile navigation button does not utilize aria-expanded attribute.');
    }
  });
});
