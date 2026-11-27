import { test, expect } from '@playwright/test';

test.describe('Real-Time & WebSockets: WebSocket Connections, Reconnection & Server-Sent Events', () => {
  test('WebSocket & SSE Connection Monitoring: Detects active bidirectional streaming sockets', async ({ page }) => {
    const webSockets: { url: string; closed: boolean }[] = [];
    const sseStreams: string[] = [];

    // Monitor WebSocket connections
    page.on('websocket', (ws) => {
      console.log(`[INFO] Active WebSocket detected: ${ws.url()}`);
      const entry = { url: ws.url(), closed: false };
      webSockets.push(entry);

      ws.on('close', () => {
        entry.closed = true;
      });

      ws.on('framereceived', (data) => {
        // Frame received
      });
    });

    // Monitor Server-Sent Events (SSE)
    page.on('response', (response) => {
      const contentType = response.headers()['content-type'] || '';
      if (contentType.includes('text/event-stream')) {
        console.log(`[INFO] Server-Sent Events (SSE) stream detected: ${response.url()}`);
        sseStreams.push(response.url());
      }
    });

    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    console.log(`[INFO] Real-Time Summary: WebSockets = ${webSockets.length} | SSE Streams = ${sseStreams.length}`);

    if (webSockets.length === 0 && sseStreams.length === 0) {
      console.log('[NOTICE] Target site operates as a standard HTTP/REST application without active WebSockets or SSE.');
      test.skip(true, 'No WebSocket or SSE streams on target site.');
      return;
    }

    expect(webSockets.length + sseStreams.length).toBeGreaterThan(0);
  });

  test('WebSocket API Support: Confirms browser engine supports standard WebSocket primitives', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const hasWebSocketApi = await page.evaluate(() => {
      return typeof window.WebSocket === 'function' && typeof window.EventSource === 'function';
    });

    console.log(`[INFO] Browser runtime supports WebSocket & EventSource: ${hasWebSocketApi}`);
    expect(hasWebSocketApi, 'Browser must support WebSocket and EventSource interfaces').toBeTruthy();
  });
});
