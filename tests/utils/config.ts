import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const testConfig = {
  baseUrl: process.env.TARGET_URL || process.env.BASE_URL || 'https://playwright.dev',
  apiBaseUrl: process.env.API_BASE_URL || process.env.TARGET_URL || process.env.BASE_URL || 'https://dummyjson.com',
  authToken: process.env.AUTH_TOKEN || '',
  envMode: process.env.ENV_MODE || 'staging',
  strictSecurity: process.env.STRICT_SECURITY === 'true',
  ignoreHttpsErrors: process.env.IGNORE_HTTPS_ERRORS === 'true',
};
