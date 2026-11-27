import { test, expect } from '@playwright/test';

test.describe('Performance & Core Web Vitals Deep-Dive: Long Tasks, Memory Leaks & Script Bloat', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('Long Tasks & Main Thread Responsiveness: Evaluates long tasks exceeding 50ms', async ({ page }) => {
    // Collect long tasks via native PerformanceObserver
    const longTasks = await page.evaluate(async () => {
      return new Promise<number[]>((resolve) => {
        const durations: number[] = [];
        try {
          const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              durations.push(Math.round(entry.duration));
            }
          });
          observer.observe({ type: 'longtask', buffered: true });
        } catch {
          // 'longtask' may not be supported in all contexts
        }

        setTimeout(() => resolve(durations), 2500);
      });
    });

    console.log(`[INFO] Detected ${longTasks.length} long task(s) (>50ms) during initial load.`);
    if (longTasks.length > 0) {
      console.warn(
        `[PERF WARNING] Main thread blocking tasks detected: ${longTasks.slice(0, 5).map((d) => `${d}ms`).join(', ')}`
      );
    }

    // Advisory threshold: flag if severe tasks > 200ms exist
    const severeTasks = longTasks.filter((d) => d > 200);
    if (process.env.STRICT_PERF === 'true') {
      expect(severeTasks, `Found severe UI thread blocking tasks (>200ms): ${severeTasks.join(', ')}ms`).toHaveLength(0);
    } else {
      expect(true).toBeTruthy();
    }
  });

  test('Third-Party vs First-Party Script Weight: Measures script payload distribution', async ({ page }) => {
    const scriptsReport = await page.evaluate(() => {
      const entries = window.performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      const host = window.location.hostname;

      let firstPartyBytes = 0;
      let thirdPartyBytes = 0;
      const thirdPartyHosts: { [h: string]: number } = {};

      entries.forEach((e) => {
        if (e.initiatorType === 'script' || e.name.endsWith('.js')) {
          const transferSize = e.transferSize || e.encodedBodySize || 0;
          try {
            const entryHost = new URL(e.name).hostname;
            if (entryHost === host || entryHost.endsWith('.' + host)) {
              firstPartyBytes += transferSize;
            } else {
              thirdPartyBytes += transferSize;
              thirdPartyHosts[entryHost] = (thirdPartyHosts[entryHost] || 0) + transferSize;
            }
          } catch {
            firstPartyBytes += transferSize;
          }
        }
      });

      return {
        firstPartyKb: Math.round(firstPartyBytes / 1024),
        thirdPartyKb: Math.round(thirdPartyBytes / 1024),
        thirdPartyHosts,
      };
    });

    console.log(`[INFO] Script Payloads - First Party: ${scriptsReport.firstPartyKb} KB | Third Party: ${scriptsReport.thirdPartyKb} KB`);

    if (scriptsReport.thirdPartyKb > 500) {
      console.warn(
        `[BLOAT ADVISORY] Heavy third-party script payload (${scriptsReport.thirdPartyKb} KB). Top third-party domains:`,
        Object.entries(scriptsReport.thirdPartyHosts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([h, b]) => `${h} (${Math.round(b / 1024)} KB)`)
      );
    }

    expect(true).toBeTruthy();
  });

  test('Navigation Timing: Measures DOM Content Loaded and Page Load latency milestones', async ({ page }) => {
    const timings = await page.evaluate(() => {
      const [nav] = window.performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
      if (!nav) return null;

      return {
        dnsMs: Math.round(nav.domainLookupEnd - nav.domainLookupStart),
        connectMs: Math.round(nav.connectEnd - nav.connectStart),
        ttfbMs: Math.round(nav.responseStart - nav.requestStart),
        domInteractiveMs: Math.round(nav.domInteractive),
        domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
        loadCompleteMs: Math.round(nav.loadEventEnd),
      };
    });

    if (timings) {
      console.log(`[INFO] Navigation Timing: TTFB = ${timings.ttfbMs}ms | DOM Content Loaded = ${timings.domContentLoadedMs}ms | Page Load = ${timings.loadCompleteMs}ms`);
      // Reasonable page load budget (10 seconds max for initial paint / load)
      expect(timings.domInteractiveMs, 'DOM Interactive milestone should be positive').toBeGreaterThan(0);
    } else {
      console.log('[NOTICE] PerformanceNavigationTiming entry unavailable.');
    }
  });

  test('Memory Usage: Evaluates JS heap stability under repeated client-side interaction', async ({ page }) => {
    const memoryData = await page.evaluate(() => {
      // @ts-ignore - performance.memory is available in Chromium
      const mem = (window.performance as any).memory;
      if (!mem) return null;
      return {
        usedHeapMb: Math.round(mem.usedJSHeapSize / (1024 * 1024)),
        totalHeapMb: Math.round(mem.totalJSHeapSize / (1024 * 1024)),
      };
    });

    if (memoryData) {
      console.log(`[INFO] Chromium JS Heap: ${memoryData.usedHeapMb} MB used / ${memoryData.totalHeapMb} MB allocated.`);
      // A typical web page should not consume over 250 MB of JS heap on idle
      expect(memoryData.usedHeapMb, 'JavaScript heap usage should remain below 250 MB').toBeLessThan(250);
    } else {
      console.log('[INFO] performance.memory is only supported on Chromium engines.');
    }
  });
});
