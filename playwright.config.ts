import { defineConfig, devices } from '@playwright/test';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables from .env file
dotenv.config({ path: path.resolve(__dirname, '.env') });

const BASE_URL = process.env.TARGET_URL || process.env.BASE_URL || 'https://playwright.dev';
const API_BASE_URL = process.env.API_BASE_URL || BASE_URL;

export default defineConfig({
  testDir: './tests',
  /* Maximum time one test can run for. */
  timeout: 30 * 1000,
  expect: {
    timeout: 5000,
  },
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only or can be configured via RETRIES */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI if needed */
  workers: process.env.CI ? 2 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [
    [process.env.VERBOSE ? 'list' : 'line'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['json', { outputFile: 'test-results/report.json' }]
  ],
  /* Shared settings for all the projects below. */
  use: {
    baseURL: BASE_URL,
    extraHTTPHeaders: {
      'Accept': 'application/json, text/plain, */*',
      ...(process.env.AUTH_TOKEN ? { 'Authorization': `Bearer ${process.env.AUTH_TOKEN}` } : {}),
    },
    /* Collect trace when retrying the failed test. */
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    /* Ignore HTTPS errors in local/staging test environments if configured */
    ignoreHTTPSErrors: process.env.IGNORE_HTTPS_ERRORS === 'true',
  },

  /* Configure projects for major browsers and API */
  projects: [
    /* 1. Desktop Browser Testing */
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: /api\/.*\.spec\.ts/,
    },

    /* 2. Mobile Responsive Testing */
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 7'] },
      testMatch: /frontend\/responsive\.spec\.ts/,
    },

    /* 3. Pure API Testing (No browser launched, executes ultra-fast via request context) */
    {
      name: 'api',
      use: {
        baseURL: API_BASE_URL,
      },
      testMatch: /api\/.*\.spec\.ts/,
    },
  ],
});
