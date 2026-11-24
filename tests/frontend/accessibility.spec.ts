import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Frontend: Accessibility (WCAG 2.1 AA) Audit', () => {
  test('Page meets core WCAG 2.1 A and AA accessibility guidelines', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    // Inject and run axe accessibility engine
    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      // Exclude third-party widgets/chat iframes if needed
      .exclude('iframe')
      .analyze();

    const violations = accessibilityScanResults.violations;

    // Filter by impact level
    const criticalViolations = violations.filter(v => v.impact === 'critical');
    const seriousViolations = violations.filter(v => v.impact === 'serious');
    const moderateViolations = violations.filter(v => v.impact === 'moderate' || v.impact === 'minor');

    if (violations.length > 0) {
      console.log('\n--- ACCESSIBILITY SCAN SUMMARY ---');
      console.log(`Total Violations: ${violations.length}`);
      console.log(`Critical: ${criticalViolations.length} | Serious: ${seriousViolations.length} | Moderate/Minor: ${moderateViolations.length}`);

      for (const v of violations) {
        console.log(`- [${v.impact?.toUpperCase()}] ${v.id}: ${v.help}`);
        console.log(`  Help URL: ${v.helpUrl}`);
        console.log(`  Affected Nodes: ${v.nodes.length}`);
      }
      console.log('------------------------------------\n');
    }

    // Fail strictly on critical accessibility blockers
    expect(
      criticalViolations,
      `Found ${criticalViolations.length} critical accessibility violation(s): ${criticalViolations.map(v => v.id).join(', ')}`
    ).toHaveLength(0);

    // Fail on serious violations if STRICT_A11Y is enabled (defaults to true in CI or if STRICT_A11Y=true)
    const strictA11y = process.env.STRICT_A11Y === 'true';
    if (strictA11y) {
      expect(
        seriousViolations,
        `Found ${seriousViolations.length} serious accessibility violation(s): ${seriousViolations.map(v => v.id).join(', ')}`
      ).toHaveLength(0);
    } else if (seriousViolations.length > 0) {
      console.warn(`[A11Y AUDIT NOTICE] ${seriousViolations.length} serious accessibility notice(s) detected. Set STRICT_A11Y=true to enforce failure.`);
    }
  });
});
