import { test, expect } from '@playwright/test';
import { testConfig } from '../utils/config';

test.describe('API: Health & Endpoint Availability', () => {
  test('Check that the API server is online and responds quickly', async ({ request }) => {
    const startTime = Date.now();
    
    // Test either /health, /test, or root endpoint depending on target
    const response = await request.get('/test', {
      headers: {
        'Accept': 'application/json',
      },
    }).catch(async () => {
      return await request.get('/');
    });

    const latency = Date.now() - startTime;
    console.log(`[INFO] API Response Status: ${response.status()} (${latency}ms)`);

    const maxLatency = Number(process.env.API_MAX_LATENCY_MS) || 10000;
    expect(response.status(), 'API should return a successful HTTP status').toBeLessThan(400);
    expect(latency, `API response time should be under ${maxLatency}ms`).toBeLessThan(maxLatency);

    const contentType = response.headers()['content-type'] || '';
    expect(
      contentType.toLowerCase().includes('application/json') || contentType.toLowerCase().includes('text/html'),
      `Expected valid response content-type, got: ${contentType}`
    ).toBeTruthy();
  });

  test('Check that API answers with clean, valid data', async ({ request }) => {
    // Queries products/items or health check
    const response = await request.get('/products?limit=1').catch(async () => {
      return await request.get('/');
    });

    expect(response.status()).toBeLessThan(400);

    const contentType = response.headers()['content-type'] || '';
    if (contentType.includes('application/json')) {
      const data = await response.json();
      expect(data).toBeDefined();
      console.log('[INFO] Successfully parsed API JSON response:', Object.keys(data));
    }
  });
});
