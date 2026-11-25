import { test, expect } from '@playwright/test';

// Target form route (can be configured via FORM_ROUTE env var, e.g. FORM_ROUTE="/contact" or FORM_ROUTE="/login")
const FORM_ROUTE = process.env.FORM_ROUTE || '/';

test.describe('Forms: Client-Side Validation & Input Ergonomics', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(FORM_ROUTE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400); // Allow dynamic forms/hydration to settle
  });

  test('Required Fields: Submitting empty form triggers validation feedback', async ({ page }) => {
    // Locate form on page
    const form = page.locator('form').first();
    const hasForm = await form.isVisible().catch(() => false);

    if (!hasForm) {
      test.skip(true, `No visible <form> element detected on route "${FORM_ROUTE}". Set FORM_ROUTE="/<path>" to target a specific form.`);
      return;
    }

    // Check if form contains required fields or inputs
    const inputs = form.locator('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), textarea, select');
    const inputCount = await inputs.count();

    if (inputCount === 0) {
      test.skip(true, 'Form contains no visible interactive inputs.');
      return;
    }

    // Locate submit button
    const submitBtn = form.locator('button[type="submit"], input[type="submit"], button:has-text("Submit"), button:has-text("Send"), button:has-text("Sign"), button:has-text("Log")').first();
    const hasSubmit = await submitBtn.isVisible().catch(() => false);

    if (hasSubmit) {
      console.log('[INFO] Attempting submission of empty form to test client-side validation...');
      await submitBtn.click();
      await page.waitForTimeout(300);

      // Verify validation triggered: either HTML5 :invalid pseudo-class, aria-invalid="true", or visible validation messages
      const validationMetrics = await form.evaluate((formEl) => {
        const invalidInputs = formEl.querySelectorAll(':invalid, [aria-invalid="true"]');
        const errorMessages = formEl.querySelectorAll('[role="alert"], .error, .invalid-feedback, [class*="error" i], [class*="invalid" i]');
        return {
          invalidCount: invalidInputs.length,
          errorMessagesCount: errorMessages.length,
        };
      });

      console.log(`[INFO] Validation results: ${validationMetrics.invalidCount} invalid input(s), ${validationMetrics.errorMessagesCount} error message(s) displayed.`);

      // If form has required attributes, it must flag invalid
      const hasRequiredInputs = await form.locator('[required]').count().then(c => c > 0).catch(() => false);
      if (hasRequiredInputs) {
        expect(
          validationMetrics.invalidCount + validationMetrics.errorMessagesCount,
          'Empty submission of form with required fields must trigger client-side validation feedback'
        ).toBeGreaterThan(0);
      }
    }
  });

  test('Input Formatting: Invalid email formats are rejected by validation', async ({ page }) => {
    const emailInput = page.locator('input[type="email"], input[name*="email" i], input[id*="email" i]').first();
    const hasEmail = await emailInput.isVisible().catch(() => false);

    if (!hasEmail) {
      test.skip(true, 'No email input field detected on this page.');
      return;
    }

    console.log('[INFO] Testing email format validation with malformed address...');
    await emailInput.fill('invalid-email-address-without-at-domain');
    await emailInput.blur();
    await page.waitForTimeout(200);

    // Verify HTML5 or custom validation flagged the malformed email
    const isFlaggedInvalid = await emailInput.evaluate((el: HTMLInputElement) => {
      return !el.checkValidity() || el.getAttribute('aria-invalid') === 'true' || el.classList.contains('is-invalid') || el.classList.contains('error');
    });

    expect(isFlaggedInvalid, 'Malformed email format must be flagged as invalid by form validation').toBeTruthy();
  });

  test('Accessibility: Interactive form inputs have accessible labels or names', async ({ page }) => {
    const form = page.locator('form').first();
    const hasForm = await form.isVisible().catch(() => false);

    if (!hasForm) {
      test.skip(true, `No visible form on "${FORM_ROUTE}".`);
      return;
    }

    const inputs = form.locator('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), textarea, select');
    const count = await inputs.count();

    const unlabelledInputs: string[] = [];

    for (let i = 0; i < count; i++) {
      const input = inputs.nth(i);
      const isVisible = await input.isVisible().catch(() => false);
      if (!isVisible) continue;

      const accessibleName = await input.evaluate((el: HTMLElement) => {
        // Check aria-label, aria-labelledby, associated label[for], or enclosing label
        const id = el.id;
        const ariaLabel = el.getAttribute('aria-label');
        const ariaLabelledBy = el.getAttribute('aria-labelledby');
        const placeholder = el.getAttribute('placeholder');
        const labelFor = id ? document.querySelector(`label[for="${id}"]`) : null;
        const parentLabel = el.closest('label');

        return ariaLabel || ariaLabelledBy || (labelFor ? labelFor.textContent : '') || (parentLabel ? parentLabel.textContent : '') || placeholder || '';
      });

      if (!accessibleName || accessibleName.trim().length === 0) {
        const inputType = await input.getAttribute('type') || 'text';
        const inputName = await input.getAttribute('name') || await input.getAttribute('id') || `index-${i}`;
        unlabelledInputs.push(`<${inputType} name="${inputName}">`);
      }
    }

    if (unlabelledInputs.length > 0) {
      console.warn('[A11Y WARNING] Unlabelled form inputs detected:', unlabelledInputs);
    }

    expect(
      unlabelledInputs,
      `All interactive form inputs must have an accessible label or placeholder: ${unlabelledInputs.join(', ')}`
    ).toHaveLength(0);
  });

  test('Submit Buttons: Submit controls are non-empty and accessible', async ({ page }) => {
    const form = page.locator('form').first();
    const hasForm = await form.isVisible().catch(() => false);

    if (!hasForm) {
      test.skip(true, `No visible form on "${FORM_ROUTE}".`);
      return;
    }

    const submitButtons = form.locator('button[type="submit"], input[type="submit"], button:has-text("Submit"), button:has-text("Send"), button:has-text("Sign"), button:has-text("Log")');
    const buttonCount = await submitButtons.count();

    if (buttonCount > 0) {
      const firstSubmit = submitButtons.first();
      const text = await firstSubmit.innerText().catch(async () => await firstSubmit.getAttribute('value') || '');
      const ariaLabel = await firstSubmit.getAttribute('aria-label') || '';

      const effectiveLabel = (text + ' ' + ariaLabel).trim();
      expect(effectiveLabel.length, 'Submit button must have descriptive text or an aria-label').toBeGreaterThan(0);
      console.log(`[INFO] Form submit button label: "${effectiveLabel}"`);
    }
  });
});
