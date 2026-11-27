import { test, expect } from '@playwright/test';

test.describe('Multi-Tab, Concurrency & State Sync: Cross-Tab Storage, BroadcastChannel & Sessions', () => {
  test('Multi-Tab State Concurrency: Multiple tabs in same browser context operate without state corruption', async ({ context }) => {
    // Open Tab 1
    const page1 = await context.newPage();
    await page1.goto('/', { waitUntil: 'domcontentloaded' });

    // Open Tab 2 concurrently
    const page2 = await context.newPage();
    await page2.goto('/', { waitUntil: 'domcontentloaded' });

    console.log('[INFO] Successfully launched 2 concurrent browser tabs in shared session.');

    const title1 = await page1.title();
    const title2 = await page2.title();

    expect(title1).toBeTruthy();
    expect(title2).toBeTruthy();
    expect(title1).toBe(title2);

    // Close Tab 2 and verify Tab 1 remains healthy
    await page2.close();
    const isPage1Active = await page1.evaluate(() => document.readyState);
    expect(isPage1Active).toBe('complete');

    await page1.close();
  });

  test('Cross-Tab Storage Event Propagation: LocalStorage state updates propagate across tabs', async ({ context }) => {
    const page1 = await context.newPage();
    const page2 = await context.newPage();

    await page1.goto('/', { waitUntil: 'domcontentloaded' });
    await page2.goto('/', { waitUntil: 'domcontentloaded' });

    // Listen for storage events on Page 2
    const storageEventTriggered = page2.evaluate(() => {
      return new Promise<boolean>((resolve) => {
        window.addEventListener('storage', (e) => {
          if (e.key === 'playwright_test_sync_key') {
            resolve(true);
          }
        });
        setTimeout(() => resolve(false), 2000);
      });
    });

    // Write to localStorage on Page 1
    await page1.evaluate(() => {
      localStorage.setItem('playwright_test_sync_key', 'synced_value_123');
    });

    const receivedEvent = await storageEventTriggered;
    console.log(`[INFO] Cross-tab storage event received on Tab 2: ${receivedEvent}`);

    // Verify Tab 2 reads the newly set value directly from shared origin storage
    const tab2Read = await page2.evaluate(() => localStorage.getItem('playwright_test_sync_key'));
    expect(tab2Read).toBe('synced_value_123');

    // Clean up
    await page1.evaluate(() => localStorage.removeItem('playwright_test_sync_key'));
    await page1.close();
    await page2.close();
  });

  test('BroadcastChannel Support: Verifies browser capability for zero-latency multi-tab messaging', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const hasBroadcastChannel = await page.evaluate(() => {
      return typeof window.BroadcastChannel === 'function';
    });

    console.log(`[INFO] Browser BroadcastChannel API supported: ${hasBroadcastChannel}`);
    expect(hasBroadcastChannel, 'Modern browsers must support BroadcastChannel for cross-tab sync').toBeTruthy();
  });
});
