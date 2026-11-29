import { test, expect } from '@playwright/test';
import { testConfig } from '../utils/config';

test.describe('Security: HTTP Security Headers Audit', () => {
  test('Check that the website sends standard security defense headers', async ({ request }) => {
    const response = await request.get('/');
    const headers = response.headers();

    console.log('\n--- SECURITY HEADERS AUDIT ---');

    // 1. X-Content-Type-Options
    const nosniff = headers['x-content-type-options'];
    console.log(`- X-Content-Type-Options: ${nosniff || 'MISSING'}`);
    if (testConfig.strictSecurity) {
      expect(nosniff?.toLowerCase(), 'Must include X-Content-Type-Options: nosniff').toBe('nosniff');
    }

    // 2. Clickjacking protection: X-Frame-Options or CSP frame-ancestors
    const xFrameOptions = headers['x-frame-options'];
    const csp = headers['content-security-policy'];
    const hasFrameProtection = !!(
      (xFrameOptions && ['deny', 'sameorigin'].includes(xFrameOptions.toLowerCase())) ||
      (csp && csp.includes('frame-ancestors'))
    );
    console.log(`- Clickjacking Protection (X-Frame-Options / CSP): ${hasFrameProtection ? 'PRESENT' : 'MISSING'}`);
    if (testConfig.strictSecurity) {
      expect(hasFrameProtection, 'Page must enforce clickjacking protection (X-Frame-Options or CSP frame-ancestors)').toBeTruthy();
    }

    // 3. Strict-Transport-Security (HSTS) on HTTPS
    const isHttps = response.url().startsWith('https://');
    const hsts = headers['strict-transport-security'];
    console.log(`- Strict-Transport-Security (HSTS): ${hsts || 'MISSING'}`);
    if (isHttps && testConfig.strictSecurity) {
      expect(hsts, 'HTTPS sites must enable Strict-Transport-Security').toBeDefined();
    }

    // 4. Referrer-Policy
    const referrerPolicy = headers['referrer-policy'];
    console.log(`- Referrer-Policy: ${referrerPolicy || 'MISSING'}`);

    // 5. Check for Server Information Leakage (e.g. X-Powered-By)
    const poweredBy = headers['x-powered-by'];
    console.log(`- X-Powered-By: ${poweredBy || 'NOT EXPOSED (GOOD)'}`);
    expect(
      poweredBy,
      `Sensitive server implementation leaked via X-Powered-By: ${poweredBy}`
    ).toBeUndefined();

    console.log('-------------------------------\n');
  });
});
