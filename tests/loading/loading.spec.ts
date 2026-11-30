import { test, expect } from '@playwright/test';

interface PageSpeedMetric {
  url: string;
  path: string;
  status: number;
  ttfbMs: number;
  domContentLoadedMs: number;
  totalLoadMs: number;
  passed: boolean;
}

// Configurable custom loading time budget (default: 5000ms, or set via LOAD_TIME_BUDGET_MS)
const CUSTOM_LOAD_BUDGET_MS = Number(process.env.LOAD_TIME_BUDGET_MS) || 5000;
// Maximum number of internal pages to crawl and benchmark (default: 8, or set via MAX_AUDIT_PAGES)
const MAX_PAGES_TO_BENCHMARK = Number(process.env.MAX_AUDIT_PAGES) || 8;

test.describe('Loading: Site-Wide Page Load Time & Speed Overview', () => {
  test('loading - Measure and return loading time for each page across the site', async ({ page }, testInfo) => {
    test.setTimeout(120000); // 2 minutes for multi-page crawl and profiling

    // 1. Visit root page to discover internal navigation links
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const currentOrigin = new URL(page.url()).origin;

    // Collect all candidate internal links from the page
    const discoveredHrefs = await page.evaluate((origin) => {
      const anchors = Array.from(document.querySelectorAll('a[href]'));
      const set = new Set<string>();

      for (const a of anchors) {
        const href = (a as HTMLAnchorElement).href;
        try {
          const parsed = new URL(href);
          // Only collect same-origin links, ignore anchors/hash and static file extensions
          if (parsed.origin === origin && !parsed.pathname.match(/\.(pdf|zip|png|jpg|jpeg|svg|webp|gif|mp4|webm)$/i)) {
            // Strip hash and query parameters for clean unique routes
            set.add(parsed.pathname || '/');
          }
        } catch {
          // Ignore invalid URLs
        }
      }
      return Array.from(set);
    }, currentOrigin);

    // Ensure root '/' is always included
    const targetPaths = Array.from(new Set(['/', ...discoveredHrefs])).slice(0, MAX_PAGES_TO_BENCHMARK);

    console.log(`\n===============================================================`);
    console.log(`⏱️  RUNNING SITE-WIDE PAGE LOADING AUDIT`);
    console.log(`🎯 Target Site: ${currentOrigin}`);
    console.log(`⏳ Custom Load Budget: ${CUSTOM_LOAD_BUDGET_MS}ms`);
    console.log(`📑 Benchmarking ${targetPaths.length} pages: ${targetPaths.join(', ')}`);
    console.log(`===============================================================\n`);

    const metricsReport: PageSpeedMetric[] = [];

    // 2. Visit each page sequentially and gather high-precision navigation metrics
    for (const relativePath of targetPaths) {
      const fullUrl = `${currentOrigin}${relativePath}`;
      const startTime = Date.now();

      try {
        const response = await page.goto(fullUrl, {
          waitUntil: 'load',
          timeout: Math.max(CUSTOM_LOAD_BUDGET_MS * 2, 15000),
        });

        const wallClockDuration = Date.now() - startTime;
        const statusCode = response ? response.status() : 0;

        // Extract browser-native PerformanceNavigationTiming
        const browserTiming = await page.evaluate(() => {
          const navEntries = window.performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
          if (!navEntries || navEntries.length === 0) return null;
          const nav = navEntries[navEntries.length - 1];
          return {
            ttfb: Math.round(nav.responseStart - nav.requestStart),
            domContentLoaded: Math.round(nav.domContentLoadedEventEnd - nav.startTime),
            loadComplete: Math.round(nav.loadEventEnd - nav.startTime),
          };
        });

        const ttfb = browserTiming?.ttfb && browserTiming.ttfb >= 0 ? browserTiming.ttfb : 0;
        const domContentLoaded = browserTiming?.domContentLoaded && browserTiming.domContentLoaded > 0
          ? browserTiming.domContentLoaded
          : wallClockDuration;
        const totalLoad = browserTiming?.loadComplete && browserTiming.loadComplete > 0
          ? browserTiming.loadComplete
          : wallClockDuration;

        metricsReport.push({
          url: fullUrl,
          path: relativePath,
          status: statusCode,
          ttfbMs: ttfb,
          domContentLoadedMs: domContentLoaded,
          totalLoadMs: totalLoad,
          passed: totalLoad <= CUSTOM_LOAD_BUDGET_MS,
        });
      } catch (err: any) {
        const wallClockDuration = Date.now() - startTime;
        metricsReport.push({
          url: fullUrl,
          path: relativePath,
          status: 0,
          ttfbMs: 0,
          domContentLoadedMs: wallClockDuration,
          totalLoadMs: wallClockDuration,
          passed: false,
        });
        console.warn(`[WARNING] Failed to finish loading "${relativePath}": ${err.message}`);
      }
    }

    // 3. Format and print an overview table of page load times
    console.log(`\n📊 PAGE LOADING TIME GENERAL OVERVIEW`);
    console.log(`---------------------------------------------------------------------------------------------------`);
    console.log(
      `| ${'Path'.padEnd(28)} | ${'Status'.padEnd(6)} | ${'TTFB'.padStart(8)} | ${'DOM Ready'.padStart(11)} | ${'Full Load'.padStart(11)} | ${'Budget Status'.padEnd(14)} |`
    );
    console.log(`---------------------------------------------------------------------------------------------------`);

    for (const m of metricsReport) {
      const pathCol = m.path.length > 28 ? m.path.slice(0, 25) + '...' : m.path.padEnd(28);
      const statusCol = String(m.status).padEnd(6);
      const ttfbCol = `${m.ttfbMs}ms`.padStart(8);
      const domCol = `${m.domContentLoadedMs}ms`.padStart(11);
      const loadCol = `${m.totalLoadMs}ms`.padStart(11);
      const budgetCol = m.passed ? '✅ PASS' : `❌ OVER (${m.totalLoadMs - CUSTOM_LOAD_BUDGET_MS}ms)`;
      console.log(`| ${pathCol} | ${statusCol} | ${ttfbCol} | ${domCol} | ${loadCol} | ${budgetCol.padEnd(14)} |`);
    }
    console.log(`---------------------------------------------------------------------------------------------------\n`);

    // 4. Calculate statistical summaries
    const totalTimes = metricsReport.map((m) => m.totalLoadMs);
    const avgLoadTime = Math.round(totalTimes.reduce((acc, val) => acc + val, 0) / (totalTimes.length || 1));
    const fastestPage = [...metricsReport].sort((a, b) => a.totalLoadMs - b.totalLoadMs)[0];
    const slowestPage = [...metricsReport].sort((a, b) => b.totalLoadMs - a.totalLoadMs)[0];
    const failedPages = metricsReport.filter((m) => !m.passed);

    console.log(`📈 SPEED SUMMARY:`);
    console.log(`   • Average Page Load: ${avgLoadTime}ms`);
    console.log(`   • Fastest Page:      ${fastestPage?.path} (${fastestPage?.totalLoadMs}ms)`);
    console.log(`   • Slowest Page:      ${slowestPage?.path} (${slowestPage?.totalLoadMs}ms)`);
    console.log(`   • Target Budget:     ${CUSTOM_LOAD_BUDGET_MS}ms`);
    console.log(`   • Budget Adherence:  ${metricsReport.length - failedPages.length}/${metricsReport.length} pages passed\n`);

    // 5. Attach structured JSON artifact to Playwright report for CI/HTML viewing
    await testInfo.attach('loading-overview.json', {
      body: JSON.stringify(
        {
          targetOrigin: currentOrigin,
          customBudgetMs: CUSTOM_LOAD_BUDGET_MS,
          summary: {
            totalPages: metricsReport.length,
            averageLoadMs: avgLoadTime,
            fastestPage: { path: fastestPage?.path, loadMs: fastestPage?.totalLoadMs },
            slowestPage: { path: slowestPage?.path, loadMs: slowestPage?.totalLoadMs },
            passedCount: metricsReport.length - failedPages.length,
            failedCount: failedPages.length,
          },
          pages: metricsReport,
        },
        null,
        2
      ),
      contentType: 'application/json',
    });

    // 6. Assert against custom loading time budget
    if (process.env.STRICT_PERF === 'true') {
      expect(
        failedPages.length,
        `${failedPages.length} page(s) exceeded the custom load budget of ${CUSTOM_LOAD_BUDGET_MS}ms: ${failedPages.map((p) => `${p.path} (${p.totalLoadMs}ms)`).join(', ')}`
      ).toBe(0);
    } else {
      expect(avgLoadTime, `Average load time should be within 3x custom budget`).toBeLessThan(CUSTOM_LOAD_BUDGET_MS * 3);
    }
  });
});
