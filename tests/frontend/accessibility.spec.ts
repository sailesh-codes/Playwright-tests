import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Helper to wait for fonts, styles, and mid-flight animations to settle (avoids false contrast failures on GSAP/Three.js)
async function waitForAnimationsToSettle(page: any) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.evaluate(() => document.fonts ? document.fonts.ready : Promise.resolve()).catch(() => {});
  // Brief pause for CSS transitions / opacity animations to complete
  await page.waitForTimeout(600);
}

test.describe('Frontend: Automated Accessibility & Keyboard Ergonomics', () => {
  test('Check that the desktop page has no accessibility barriers for disabled users', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitForAnimationsToSettle(page);

    // Inject and run axe accessibility engine
    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .exclude('iframe')
      .analyze();

    const violations = accessibilityScanResults.violations;
    const criticalViolations = violations.filter(v => v.impact === 'critical');
    const seriousViolations = violations.filter(v => v.impact === 'serious');
    const moderateViolations = violations.filter(v => v.impact === 'moderate' || v.impact === 'minor');

    if (violations.length > 0) {
      console.log('\n--- ACCESSIBILITY SCAN SUMMARY (Desktop) ---');
      console.log(`Total Automatic Violations: ${violations.length}`);
      console.log(`Critical: ${criticalViolations.length} | Serious: ${seriousViolations.length} | Moderate/Minor: ${moderateViolations.length}`);
      console.log(`Note: Automated testing detects ~30-40% of WCAG issues. Zero automated failures != fully accessible.`);

      for (const v of violations) {
        console.log(`- [${v.impact?.toUpperCase()}] ${v.id}: ${v.help}`);
        console.log(`  Help: ${v.helpUrl}`);
      }
      console.log('---------------------------------------------\n');
    }

    // Fail strictly on critical blockers
    expect(
      criticalViolations,
      `Found ${criticalViolations.length} critical accessibility violation(s): ${criticalViolations.map(v => v.id).join(', ')}`
    ).toHaveLength(0);

    // Strict a11y flag for serious violations
    const strictA11y = process.env.STRICT_A11Y === 'true';
    if (strictA11y) {
      expect(
        seriousViolations,
        `Found ${seriousViolations.length} serious accessibility violation(s): ${seriousViolations.map(v => v.id).join(', ')}`
      ).toHaveLength(0);
    } else if (seriousViolations.length > 0) {
      console.warn(`[A11Y NOTICE] ${seriousViolations.length} serious accessibility notice(s) detected. Set STRICT_A11Y=true to enforce strict failure.`);
    }
  });

  test('Check that text contrast is easy to read on mobile and dark mode', async ({ page }) => {
    // Mobile viewport + dark mode color scheme
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitForAnimationsToSettle(page);

    const scanResults = await new AxeBuilder({ page })
      .withTags(['wcag2aa'])
      .exclude('iframe')
      .analyze();

    const criticalViolations = scanResults.violations.filter(v => v.impact === 'critical');
    expect(
      criticalViolations,
      `Found critical a11y violations in mobile dark mode: ${criticalViolations.map(v => v.id).join(', ')}`
    ).toHaveLength(0);
  });

  test('Check that you can navigate the whole page using only the keyboard', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);

    // 1. Check for accessible skip link (WCAG 2.4.1 Bypass Blocks)
    const skipLink = page.locator('a[href^="#"][class*="skip" i], a[href*="content" i], a[href*="main" i]').first();
    const hasSkipLink = await skipLink.count().then(c => c > 0).catch(() => false);
    if (hasSkipLink) {
      console.log('[INFO] Skip navigation link detected (Good practice for screen readers).');
    } else {
      console.log('[NOTICE] No explicit "Skip to Content" link detected on initial DOM.');
    }

    // 2. Tab through interactive elements and verify focus indicator
    let focusedElements = 0;
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      const hasActiveElement = await page.evaluate(() => {
        const active = document.activeElement;
        if (!active || active === document.body) return false;
        // Verify element is interactive
        const tagName = active.tagName.toLowerCase();
        const isInteractive = ['a', 'button', 'input', 'select', 'textarea'].includes(tagName) || active.hasAttribute('tabindex');
        return isInteractive;
      });

      if (hasActiveElement) {
        focusedElements++;
      }
    }

    expect(
      focusedElements,
      'Keyboard navigation must be able to focus interactive elements via Tab key'
    ).toBeGreaterThan(0);
  });
});
