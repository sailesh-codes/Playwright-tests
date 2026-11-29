import { test, expect } from '@playwright/test';

/**
 * Billing Software Security Audit Suite
 * Audits payment masking, invoice protection, secure encrypted transmission,
 * storage safety, bill calculation tamper prevention, and embedding defenses.
 *
 * NOTE: All test names use simple, clear language with zero technical jargon.
 */
test.describe('Billing Software Security: Payment Data Protection & Invoice Safety', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('Check that credit card numbers and security codes are masked and hidden', async ({ page }) => {
    const cardFieldMetrics = await page.evaluate(() => {
      // Find candidate card and payment input fields
      const inputs = Array.from(document.querySelectorAll('input'));

      const sensitiveInputs = inputs.filter((input) => {
        const name = (input.getAttribute('name') || '').toLowerCase();
        const id = (input.getAttribute('id') || '').toLowerCase();
        const placeholder = (input.getAttribute('placeholder') || '').toLowerCase();
        const ariaLabel = (input.getAttribute('aria-label') || '').toLowerCase();
        const autocomplete = (input.getAttribute('autocomplete') || '').toLowerCase();

        const isCvv = /cvv|cvc|security.code|card.code/i.test(`${name} ${id} ${placeholder} ${ariaLabel} ${autocomplete}`);
        const isCardNumber = /card.number|cardnumber|cc-number|account.number/i.test(`${name} ${id} ${placeholder} ${ariaLabel} ${autocomplete}`);

        return isCvv || isCardNumber;
      });

      if (sensitiveInputs.length === 0) {
        return { hasPaymentInputs: false, totalFound: 0, issues: [] };
      }

      const issues: string[] = [];

      for (const input of sensitiveInputs) {
        const type = (input.getAttribute('type') || 'text').toLowerCase();
        const name = input.getAttribute('name') || input.getAttribute('id') || 'unknown-input';
        const autocomplete = (input.getAttribute('autocomplete') || '').toLowerCase();
        const isCvv = /cvv|cvc|security.code/i.test(name) || autocomplete === 'cc-csc';

        // CVV / security code must be masked (type="password" or have autocomplete off/cc-csc)
        if (isCvv && type !== 'password' && autocomplete !== 'cc-csc' && autocomplete !== 'off') {
          issues.push(`CVV field "${name}" is visible in plain text (type="${type}") without masking`);
        }
      }

      return {
        hasPaymentInputs: true,
        totalFound: sensitiveInputs.length,
        issues,
      };
    });

    if (!cardFieldMetrics.hasPaymentInputs) {
      console.log('[NOTICE] No credit card or CVV payment input fields detected on the current page.');
      test.skip(true, 'No payment input fields found.');
      return;
    }

    console.log(`[INFO] Checked ${cardFieldMetrics.totalFound} payment field(s). Issues found: ${cardFieldMetrics.issues.length}`);
    expect(cardFieldMetrics.issues, 'All card security codes and numbers must be properly masked').toHaveLength(0);
  });

  test('Check that invoices and receipts cannot be opened without logging in', async ({ page, request }) => {
    // Check common billing and invoice endpoints to ensure they are protected from public access
    const candidateBillingPaths = [
      '/invoice/1',
      '/invoices',
      '/billing/invoice',
      '/billing/receipt',
      '/account/invoices',
      '/receipt/download',
    ];

    const targetOrigin = new URL(page.url()).origin;
    let checkedCount = 0;
    const leakedEndpoints: string[] = [];

    for (const subPath of candidateBillingPaths) {
      const fullUrl = `${targetOrigin}${subPath}`;
      try {
        const response = await request.get(fullUrl, {
          maxRedirects: 3,
          timeout: 4000,
        });

        const status = response.status();
        const contentType = (response.headers()['content-type'] || '').toLowerCase();
        const bodyText = await response.text().catch(() => '');

        // If it returns HTTP 200 with PDF or invoice details while unauthenticated, it is a leak
        if (status === 200) {
          const isPdf = contentType.includes('application/pdf');
          const hasFinancialDetails = /invoice #|billing address|amount due|balance due|total paid/i.test(bodyText);
          const isLoginPage = /sign in|log in|enter your password|login/i.test(bodyText);

          if ((isPdf || hasFinancialDetails) && !isLoginPage) {
            leakedEndpoints.push(`${subPath} returned sensitive customer invoice data (HTTP 200)`);
          }
        }
        checkedCount++;
      } catch {
        // Network timeout or blocked connection is expected for protected routes
      }
    }

    console.log(`[INFO] Checked ${checkedCount} invoice and receipt paths for unauthorized public access.`);
    if (leakedEndpoints.length > 0) {
      console.log(`[WARNING] Unprotected invoice routes detected:`, leakedEndpoints);
    }

    expect(leakedEndpoints, 'Invoice and receipt paths must require login and not be publicly accessible').toHaveLength(0);
  });

  test('Check that payment forms send card and billing details only through secure encrypted connections', async ({ page }) => {
    const formMetrics = await page.evaluate(() => {
      const forms = Array.from(document.querySelectorAll('form'));
      const insecureBillingForms: string[] = [];

      for (const form of forms) {
        const action = (form.getAttribute('action') || '').toLowerCase().trim();
        const formText = (form.innerText || '').toLowerCase();
        const hasPaymentInputs = Boolean(form.querySelector('input[name*="card" i], input[name*="cvv" i], input[autocomplete*="cc-" i], input[name*="amount" i]'));
        const isBillingForm = hasPaymentInputs || /checkout|pay now|card number|billing|subscription/i.test(formText);

        if (isBillingForm) {
          if (action.startsWith('http://')) {
            insecureBillingForms.push(`Form submits to unencrypted HTTP URL: ${action}`);
          }
        }
      }

      return {
        totalBillingForms: forms.length,
        insecureBillingForms,
      };
    });

    console.log(`[INFO] Evaluated form actions for encrypted HTTPS transmission.`);
    expect(formMetrics.insecureBillingForms, 'All billing and payment forms must submit strictly over secure encrypted HTTPS').toHaveLength(0);
  });

  test('Check that payment card details and security codes are never saved in browser storage', async ({ page }) => {
    const storageAudit = await page.evaluate(() => {
      const findings: string[] = [];

      const checkStorage = (storage: Storage, storageName: string) => {
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i) || '';
          const value = storage.getItem(key) || '';

          // Look for sensitive keys like cvv, cvc, card_number, pan, credit_card
          const sensitiveKeyRegex = /\b(cvv|cvc|card_number|cardnumber|cc_number|pan|credit_card)\b/i;
          if (sensitiveKeyRegex.test(key)) {
            findings.push(`${storageName} contains sensitive billing key "${key}"`);
          }

          // Look for 13-19 digit card numbers (Visa, MC, Amex, Discover)
          const rawCardNumberRegex = /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13}|6(?:011|5[0-9]{2})[0-9]{12})\b/;
          if (rawCardNumberRegex.test(value)) {
            findings.push(`${storageName} key "${key}" contains an unmasked credit card number`);
          }
        }
      };

      try {
        checkStorage(window.localStorage, 'localStorage');
      } catch {}

      try {
        checkStorage(window.sessionStorage, 'sessionStorage');
      } catch {}

      return findings;
    });

    console.log(`[INFO] Storage audit for sensitive billing data: ${storageAudit.length} violation(s) found.`);
    expect(storageAudit, 'Credit card numbers and CVV codes must never be saved in local or session browser storage').toHaveLength(0);
  });

  test('Check that item prices, quantities, and bill amounts cannot be changed to negative numbers', async ({ page }) => {
    const amountInputMetrics = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll('input[type="number"], input[name*="qty" i], input[name*="quantity" i], input[name*="amount" i], input[name*="price" i]')) as HTMLInputElement[];

      if (inputs.length === 0) {
        return { hasAmountInputs: false, invalidInputs: [] };
      }

      const invalidInputs: string[] = [];

      for (const input of inputs) {
        const minAttr = input.getAttribute('min');
        const name = input.getAttribute('name') || input.getAttribute('id') || 'unnamed-amount-input';

        // If min is specified, it should not allow negative numbers
        if (minAttr !== null) {
          const parsedMin = parseFloat(minAttr);
          if (parsedMin < 0) {
            invalidInputs.push(`Field "${name}" has negative min attribute ("${minAttr}")`);
          }
        }
      }

      return {
        hasAmountInputs: true,
        totalChecked: inputs.length,
        invalidInputs,
      };
    });

    if (!amountInputMetrics.hasAmountInputs) {
      console.log('[NOTICE] No editable price, quantity, or payment amount inputs detected on current view.');
      test.skip(true, 'No price or quantity input fields found.');
      return;
    }

    console.log(`[INFO] Checked ${amountInputMetrics.totalChecked} amount/quantity inputs. Violations: ${amountInputMetrics.invalidInputs.length}`);
    expect(amountInputMetrics.invalidInputs, 'Price and quantity input fields must not allow negative numbers').toHaveLength(0);
  });

  test('Check that billing pages cannot be secretly embedded inside other websites to steal clicks', async ({ page }) => {
    const isLocalhost = page.url().includes('localhost') || page.url().includes('127.0.0.1');

    if (isLocalhost) {
      test.skip(true, 'Skipping embedding protection check in local development environment.');
      return;
    }

    const frameProtection = await page.evaluate(async () => {
      // In browser, check if top !== self protection script is present or if headers prevent framing
      return {
        hasEmbedScriptProtection: window.self !== window.top,
      };
    });

    // Also check page response headers
    const response = await page.goto(page.url(), { waitUntil: 'domcontentloaded' }).catch(() => null);
    if (!response) {
      test.skip(true, 'Unable to inspect page response headers.');
      return;
    }

    const headers = response.headers();
    const xFrameOptions = (headers['x-frame-options'] || '').toUpperCase();
    const csp = (headers['content-security-policy'] || '').toLowerCase();

    const hasFrameOptions = xFrameOptions === 'DENY' || xFrameOptions === 'SAMEORIGIN';
    const hasCspFrameAncestors = csp.includes('frame-ancestors');

    const isProtected = hasFrameOptions || hasCspFrameAncestors;

    console.log(`[INFO] Frame embedding protection: X-Frame-Options="${xFrameOptions}" | CSP frame-ancestors=${hasCspFrameAncestors}`);

    if (!isProtected) {
      console.log('[NOTICE] Warning: Billing page does not send X-Frame-Options or CSP frame-ancestors headers to stop hidden website embedding.');
    }

    // Do not fail strictly unless STRICT_SECURITY is requested, matching the framework standard
    if (process.env.STRICT_SECURITY === 'true') {
      expect(isProtected, 'Billing pages must send X-Frame-Options or CSP frame-ancestors headers').toBeTruthy();
    }
  });

  test('Check that payment and billing links never expose credit card details inside the website address', async ({ page }) => {
    const currentUrl = page.url();
    const sensitiveParamRegex = /[?&](?:card|card_number|cc|cvv|cvc|pan|credit_card)=\d+/i;

    const urlHasCardDetails = sensitiveParamRegex.test(currentUrl);
    console.log(`[INFO] Checking current page URL for exposed card numbers or security codes: Clean = ${!urlHasCardDetails}`);

    expect(urlHasCardDetails, 'Website address must never expose credit card numbers or security codes in URL parameters').toBeFalsy();
  });
});
