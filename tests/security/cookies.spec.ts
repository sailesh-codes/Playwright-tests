import { test, expect } from '@playwright/test';

test.describe('Security: Cookies Security Flags Audit', () => {
  test('Check that saved website cookies are protected with secure privacy settings', async ({ page, context }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    // Retrieve all cookies set by domain
    const cookies = await context.cookies();
    console.log(`[INFO] Auditing ${cookies.length} cookie(s)...`);

    if (cookies.length === 0) {
      console.log('[INFO] No cookies set on initial page load.');
      return;
    }

    const isHttps = page.url().startsWith('https://');
    const insecureCookies: string[] = [];

    for (const cookie of cookies) {
      console.log(`- Cookie: "${cookie.name}" | Secure: ${cookie.secure} | HttpOnly: ${cookie.httpOnly} | SameSite: ${cookie.sameSite}`);

      // If running on HTTPS, all cookies must have Secure flag
      if (isHttps && !cookie.secure) {
        insecureCookies.push(`"${cookie.name}" is missing Secure flag on HTTPS`);
      }

      // Check for sensitive auth/session cookies missing HttpOnly
      const isAuthLike = /session|token|auth|jwt|connect\.sid|remember/i.test(cookie.name);
      if (isAuthLike && !cookie.httpOnly) {
        insecureCookies.push(`Sensitive auth cookie "${cookie.name}" is missing HttpOnly flag (vulnerable to XSS extraction)`);
      }

      // Check SameSite attribute (should not be None unless Secure is true)
      if (cookie.sameSite === 'None' && !cookie.secure) {
        insecureCookies.push(`Cookie "${cookie.name}" has SameSite=None without Secure flag`);
      }
    }

    if (insecureCookies.length > 0) {
      console.error('[FAILED] Insecure cookie configuration detected:\n' + insecureCookies.join('\n'));
    }

    expect(insecureCookies, `Insecure cookies detected: ${insecureCookies.join('; ')}`).toHaveLength(0);
  });
});
