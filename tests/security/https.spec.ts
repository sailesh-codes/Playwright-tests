import { test, expect } from '@playwright/test';
import { testConfig } from '../utils/config';

test.describe('Security: HTTPS & Mixed Content Audit', () => {
  test('Check that the website uses a secure encrypted connection (HTTPS)', async ({ page }) => {
    const url = new URL(testConfig.baseUrl);
    const isLocalhost = url.hostname === 'localhost' || url.hostname === '127.0.0.1';

    if (!isLocalhost) {
      console.log(`[INFO] Validating HTTPS enforcement for: ${url.origin}`);
      expect(url.protocol, 'Staging/Production target URL must use https: protocol').toBe('https:');
    } else {
      console.log('[INFO] Localhost environment detected, skipping strict HTTPS protocol assertion.');
    }
  });

  test('Check that all images and resources load over secure connections', async ({ page }) => {
    const insecureResources: string[] = [];

    // Intercept requests and flag any http:// requests on https:// page
    page.on('request', (req) => {
      const requestUrl = req.url();
      if (requestUrl.startsWith('http://') && !requestUrl.includes('localhost') && !requestUrl.includes('127.0.0.1')) {
        insecureResources.push(requestUrl);
      }
    });

    await page.goto('/', { waitUntil: 'networkidle' });

    if (insecureResources.length > 0) {
      console.error('[FAILED] Insecure mixed content detected:', insecureResources);
    }

    expect(
      insecureResources,
      `Mixed content detected! Insecure HTTP requests: ${insecureResources.join(', ')}`
    ).toHaveLength(0);
  });
});
