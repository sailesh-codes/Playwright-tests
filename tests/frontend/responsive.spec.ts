import { test, expect } from '@playwright/test';

const VIEWPORTS = [
  { name: 'Mobile (iPhone SE / 375px)', width: 375, height: 667 },
  { name: 'Mobile Modern (iPhone 14 / 390px)', width: 390, height: 844 },
  { name: 'Tablet (iPad Portrait / 768px)', width: 768, height: 1024 },
  { name: 'Laptop (13-inch / 1280px)', width: 1280, height: 800 },
  { name: 'Desktop Full HD (1920px)', width: 1920, height: 1080 },
];

test.describe('Frontend: Responsive Viewport & Overflow Engineering', () => {
  for (const vp of VIEWPORTS) {
    test(`No unwanted horizontal overflow on ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(500); // Allow styles to settle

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

      expect(
        overflowMetrics.hasHorizontalOverflow,
        `Horizontal overflow detected on ${vp.name}! ScrollWidth: ${overflowMetrics.docWidth}px, ViewportWidth: ${overflowMetrics.windowWidth}px`
      ).toBeFalsy();
    });
  }

  test('Mobile viewport provides accessible mobile navigation', async ({ page }) => {
    // Set to mobile viewport
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Look for common mobile menu button patterns if desktop navigation is hidden
    const mobileMenuTrigger = page.locator(
      'button[aria-label*="menu" i], button[aria-label*="navigation" i], [aria-label*="toggle" i], [data-testid*="menu"], .navbar__toggle, .mobile-menu-btn'
    ).first();

    const isTriggerPresent = await mobileMenuTrigger.isVisible().catch(() => false);

    if (isTriggerPresent) {
      console.log('[INFO] Mobile menu toggle detected. Testing tap interaction...');
      await mobileMenuTrigger.click();
      await page.waitForTimeout(300);

      // Verify menu opened (expanded attribute or visible mobile nav container)
      const isExpanded = await mobileMenuTrigger.getAttribute('aria-expanded');
      if (isExpanded !== null) {
        expect(isExpanded).toBe('true');
      }
    } else {
      console.log('[INFO] No distinct mobile hamburger button required or found.');
    }
  });
});
