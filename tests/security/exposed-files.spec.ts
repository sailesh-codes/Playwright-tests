import { test, expect } from '@playwright/test';

// Common sensitive files and directories that should NEVER be exposed publicly
const SENSITIVE_PROBES = [
  { path: '/.env', signature: 'DB_' },
  { path: '/.env.local', signature: 'SECRET' },
  { path: '/.env.production', signature: 'KEY' },
  { path: '/.git/config', signature: '[core]' },
  { path: '/.git/HEAD', signature: 'ref: refs/' },
  { path: '/.DS_Store', signature: 'Bud1' },
  { path: '/package.json', signature: '"dependencies"' },
  { path: '/wp-config.php', signature: 'DB_PASSWORD' },
  { path: '/server.js', signature: 'app.listen' },
  { path: '/web.config', signature: '<configuration>' },
];

test.describe('Security: Exposed Sensitive Files & Secrets Audit', () => {
  for (const probe of SENSITIVE_PROBES) {
    test(`Check that sensitive file ${probe.path} is kept private and hidden from the public`, async ({ request }) => {
      const response = await request.get(probe.path).catch(() => null);

      if (!response) {
        return; // Request failed to connect (e.g. refused) which is safe
      }

      const status = response.status();
      const body = await response.text().catch(() => '');

      console.log(`[PROBE] ${probe.path} -> Status: ${status}`);

      // An exposed file typically returns 200 OK and contains its characteristic signature
      const isLeakingContent = status === 200 && body.includes(probe.signature);

      expect(
        isLeakingContent,
        `SECURITY ALERT: Sensitive file ${probe.path} is publicly accessible and leaks content!`
      ).toBeFalsy();

      // Ensure status is either 404 Not Found, 403 Forbidden, 401 Unauthorized, or redirects away
      if (status === 200) {
        // If 200, ensure it is an HTML SPA fallback page (like index.html) and not raw source code
        const contentType = response.headers()['content-type'] || '';
        expect(
          contentType.includes('text/html'),
          `Probe ${probe.path} returned HTTP 200 with non-HTML content-type: ${contentType}`
        ).toBeTruthy();
      }
    });
  }
});
