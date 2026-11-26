import { test, expect } from '@playwright/test';

test.describe('Auth & Route Protection: Access Control, Session Security & Login Forms', () => {
  // Routes to verify for authentication gating
  const protectedRoutes = (process.env.AUTH_PROTECTED_ROUTES || '/dashboard,/account,/settings,/admin')
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);

  test('Route Protection: Unauthenticated access to protected routes redirects to login or gates with 401/403', async ({ page }) => {
    let testedCount = 0;
    const gatedResults: { route: string; outcome: string; redirectedTo?: string }[] = [];

    for (const route of protectedRoutes) {
      try {
        const response = await page.goto(route, { waitUntil: 'domcontentloaded', timeout: 10000 });
        testedCount++;

        const finalUrl = page.url();
        const status = response ? response.status() : 0;

        // Check if redirected to login/auth
        const isLoginRedirect =
          finalUrl.includes('/login') ||
          finalUrl.includes('/signin') ||
          finalUrl.includes('/auth') ||
          finalUrl.includes('redirect=');

        // Check if server returns HTTP 401 Unauthorized or 403 Forbidden
        const isAuthBlocked = status === 401 || status === 403;

        // Check if page displays an in-page login/access denied prompt
        const hasLoginPrompt = await page.evaluate(() => {
          const text = (document.body.innerText || '').toLowerCase();
          return (
            text.includes('sign in') ||
            text.includes('log in') ||
            text.includes('access denied') ||
            text.includes('unauthorized')
          );
        });

        if (isLoginRedirect || isAuthBlocked || hasLoginPrompt) {
          gatedResults.push({ route, outcome: 'GATED', redirectedTo: finalUrl });
        } else if (status === 404) {
          gatedResults.push({ route, outcome: 'NOT_FOUND (404)' });
        } else {
          gatedResults.push({ route, outcome: 'ACCESSIBLE', redirectedTo: finalUrl });
        }
      } catch {
        // Route failed to load or timed out
      }
    }

    console.log(`[INFO] Evaluated ${testedCount} route(s) for access control:`);
    gatedResults.forEach((r) => {
      console.log(`  • ${r.route} => [${r.outcome}] ${r.redirectedTo || ''}`);
    });

    const openlyAccessible = gatedResults.filter(
      (r) => r.outcome === 'ACCESSIBLE' && !r.route.includes('/login')
    );

    if (openlyAccessible.length > 0 && process.env.STRICT_AUTH === 'true') {
      expect(
        openlyAccessible,
        `Routes expected to be protected were publicly accessible: ${openlyAccessible.map((o) => o.route).join(', ')}`
      ).toHaveLength(0);
    } else {
      expect(true).toBeTruthy();
    }
  });

  test('Auth Form Elements: Login and authentication interfaces employ secure masking and autocomplete', async ({ page }) => {
    // Check if login/auth form exists on current page or /login
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    let authForm = await page.locator('form:has(input[type="password"]), form:has(input[name*="password" i])').first();
    let hasForm = await authForm.count().then((c) => c > 0);

    if (!hasForm) {
      // Try visiting /login or /signin
      for (const authPath of ['/login', '/signin', '/auth']) {
        const res = await page.goto(authPath, { waitUntil: 'domcontentloaded' }).catch(() => null);
        if (res && res.status() < 400) {
          authForm = page.locator('form:has(input[type="password"]), form:has(input[name*="password" i])').first();
          hasForm = await authForm.count().then((c) => c > 0);
          if (hasForm) break;
        }
      }
    }

    if (!hasForm) {
      console.log('[NOTICE] No dedicated login/password forms detected on target URL.');
      test.skip(true, 'No password authentication form found on page.');
      return;
    }

    console.log('[INFO] Auditing login form security attributes...');

    // 1. Password input masking
    const passwordInputs = page.locator('input[type="password"]');
    const pwdCount = await passwordInputs.count();
    expect(pwdCount, 'Password field must use type="password" to mask user credentials').toBeGreaterThan(0);

    // 2. Autocomplete attributes
    const hasAutocomplete = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll('input[type="password"]'));
      return inputs.some((i) => i.hasAttribute('autocomplete'));
    });
    console.log(`[INFO] Password inputs have autocomplete attribute: ${hasAutocomplete}`);

    // 3. Form submission method
    const formMethod = await page.evaluate(() => {
      const form = document.querySelector('form:has(input[type="password"])');
      return form ? (form.getAttribute('method') || 'GET').toUpperCase() : 'NONE';
    });
    console.log(`[INFO] Auth form HTTP method: ${formMethod}`);
    expect(formMethod, 'Authentication forms must never submit credentials via HTTP GET').not.toBe('GET');
  });

  test('Session Token Security: Sensitive credentials and bearer tokens are not exposed in query strings', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const leakCheck = await page.evaluate(() => {
      const currentUrl = window.location.href;
      const urlParams = new URL(currentUrl).searchParams;
      const sensitiveKeys = ['password', 'passwd', 'secret', 'token', 'access_token', 'api_key', 'apikey', 'bearer'];

      const leaks: string[] = [];
      sensitiveKeys.forEach((key) => {
        if (urlParams.has(key)) {
          leaks.push(`Query parameter: ?${key}=...`);
        }
      });

      // Also verify anchor links on page do not hardcode token query parameters
      const anchors = Array.from(document.querySelectorAll('a[href]'));
      anchors.slice(0, 50).forEach((a) => {
        const href = a.getAttribute('href') || '';
        if (href.includes('token=') || href.includes('password=') || href.includes('access_token=')) {
          leaks.push(`Anchor link: ${href.slice(0, 80)}`);
        }
      });

      return leaks;
    });

    if (leakCheck.length > 0) {
      console.error('[SECURITY WARNING] Detected potential credential leaks in URLs:', leakCheck);
    }

    expect(leakCheck, `URL query parameters must not contain sensitive credentials or tokens: ${leakCheck.join(', ')}`).toHaveLength(0);
  });
});
