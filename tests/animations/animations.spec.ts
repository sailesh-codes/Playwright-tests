import { test, expect } from '@playwright/test';

const MIN_AVG_FPS = Number(process.env.MIN_ANIMATION_FPS) || 24;
const STRICT_ANIMATIONS = process.env.STRICT_ANIMATIONS === 'true' || process.env.STRICT_PERF === 'true';

// Properties that trigger expensive browser layout/reflow on every frame
const LAYOUT_THRASHING_PROPS = new Set([
  'top',
  'left',
  'right',
  'bottom',
  'width',
  'height',
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'padding',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'fontSize',
  'lineHeight',
  'borderWidth',
]);

test.describe('Animations: Frame Rate, GPU Compositing, Scroll Reveals & Stability', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => {});
  });

  test('Measure animation frame rate (FPS) and frame drops during active scrolling', async ({ page }) => {
    // Scroll through the page while sampling requestAnimationFrame deltas
    const fpsReport = await page.evaluate(async () => {
      return new Promise<{
        totalFrames: number;
        avgFps: number;
        minFps: number;
        jankyFrames: number;
        severeStalls: number;
        durationMs: number;
      }>((resolve) => {
        const frameDeltas: number[] = [];
        let lastTime = performance.now();
        let rafId = 0;
        const startTime = lastTime;

        const measure = (now: number) => {
          const delta = now - lastTime;
          if (delta > 0) {
            frameDeltas.push(delta);
          }
          lastTime = now;
          rafId = requestAnimationFrame(measure);
        };

        rafId = requestAnimationFrame(measure);

        // Perform smooth incremental scroll steps to trigger scroll-based animations
        const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 0);
        const steps = 6;
        let currentStep = 0;

        const scrollInterval = setInterval(() => {
          currentStep++;
          const targetY = Math.round((maxScroll / steps) * currentStep);
          window.scrollTo({ top: targetY, behavior: 'smooth' });

          if (currentStep >= steps) {
            clearInterval(scrollInterval);
            setTimeout(() => {
              cancelAnimationFrame(rafId);
              const totalDuration = performance.now() - startTime;
              const validDeltas = frameDeltas.slice(1); // Skip initial warm-up frame
              const avgDelta =
                validDeltas.length > 0
                  ? validDeltas.reduce((a, b) => a + b, 0) / validDeltas.length
                  : 16.67;
              const maxDelta = validDeltas.length > 0 ? Math.max(...validDeltas) : 16.67;

              // Janky frame > 33.3ms (< 30fps), severe stall > 100ms (< 10fps)
              const jankyFrames = validDeltas.filter((d) => d > 33.3).length;
              const severeStalls = validDeltas.filter((d) => d > 100).length;

              resolve({
                totalFrames: validDeltas.length,
                avgFps: Math.min(120, Math.round(1000 / avgDelta)),
                minFps: Math.max(1, Math.round(1000 / maxDelta)),
                jankyFrames,
                severeStalls,
                durationMs: Math.round(totalDuration),
              });
            }, 600);
          }
        }, 300);
      });
    });

    console.log(
      `[INFO] Animation FPS Audit (${fpsReport.durationMs}ms, ${fpsReport.totalFrames} frames): ` +
        `Avg = ${fpsReport.avgFps} FPS | Min = ${fpsReport.minFps} FPS | ` +
        `Janky (>33ms) = ${fpsReport.jankyFrames} | Severe Stalls (>100ms) = ${fpsReport.severeStalls}`
    );

    expect(
      fpsReport.avgFps,
      `Average animation frame rate (${fpsReport.avgFps} FPS) fell below minimum threshold (${MIN_AVG_FPS} FPS)`
    ).toBeGreaterThanOrEqual(MIN_AVG_FPS);

    if (STRICT_ANIMATIONS) {
      expect(
        fpsReport.severeStalls,
        `Detected ${fpsReport.severeStalls} severe animation frame stall(s) (>100ms)`
      ).toBeLessThanOrEqual(2);
    }
  });

  test('Audit active animations for GPU-composited properties vs layout-thrashing properties', async ({ page }) => {
    // Scroll slightly to activate any lazy/scroll animations
    await page.evaluate(() => window.scrollTo(0, Math.min(400, document.body.scrollHeight / 2)));
    await page.waitForTimeout(400);

    const animAudit = await page.evaluate((thrashingList) => {
      const thrashingSet = new Set(thrashingList);
      const animations = document.getAnimations({ subtree: true });

      const activeDetails: {
        target: string;
        playState: string;
        properties: string[];
        isLayoutThrashing: boolean;
      }[] = [];

      for (const anim of animations) {
        const effect = anim.effect as KeyframeEffect | null;
        if (!effect || typeof effect.getKeyframes !== 'function') continue;

        const keyframes = effect.getKeyframes();
        const props = new Set<string>();

        for (const kf of keyframes) {
          for (const key of Object.keys(kf)) {
            if (!['offset', 'easing', 'composite', 'computedOffset'].includes(key)) {
              props.add(key);
            }
          }
        }

        const propList = Array.from(props);
        const hasThrashing = propList.some((p) => thrashingSet.has(p));

        const targetEl = effect.target as Element | null;
        const targetLabel = targetEl
          ? `${targetEl.tagName.toLowerCase()}${targetEl.id ? '#' + targetEl.id : ''}`
          : 'unknown';

        activeDetails.push({
          target: targetLabel,
          playState: anim.playState,
          properties: propList,
          isLayoutThrashing: hasThrashing,
        });
      }

      const thrashingAnimations = activeDetails.filter((a) => a.isLayoutThrashing);
      return {
        totalAnimations: activeDetails.length,
        gpuCompositedCount: activeDetails.length - thrashingAnimations.length,
        thrashingCount: thrashingAnimations.length,
        thrashingSamples: thrashingAnimations.slice(0, 5),
      };
    }, Array.from(LAYOUT_THRASHING_PROPS));

    console.log(
      `[INFO] Web Animations API Audit: ${animAudit.totalAnimations} active animation(s) ` +
        `(${animAudit.gpuCompositedCount} GPU-composited, ${animAudit.thrashingCount} layout-thrashing)`
    );

    if (animAudit.thrashingCount > 0) {
      console.warn(
        `[ANIMATION PERF WARNING] Layout-thrashing properties animated (prefer transform/opacity):\n` +
          animAudit.thrashingSamples
            .map((s) => `  • <${s.target}> animating [${s.properties.join(', ')}]`)
            .join('\n')
      );
    }

    if (STRICT_ANIMATIONS) {
      expect(
        animAudit.thrashingCount,
        `Found ${animAudit.thrashingCount} animation(s) mutating layout properties instead of transform/opacity`
      ).toBe(0);
    } else {
      expect(true).toBeTruthy();
    }
  });

  test('Verify scroll-triggered animations reveal content without leaving sections stuck invisible', async ({ page }) => {
    // Scroll down to bottom in stages so IntersectionObserver / ScrollTrigger callbacks fire
    const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    const viewportHeight = await page.evaluate(() => window.innerHeight);

    for (let y = 0; y <= scrollHeight; y += Math.max(300, Math.floor(viewportHeight * 0.75))) {
      await page.evaluate((pos) => window.scrollTo(0, pos), y);
      await page.waitForTimeout(200);
    }

    // Allow final reveal transitions to settle
    await page.waitForTimeout(700);

    const visibilityAudit = await page.evaluate(() => {
      const candidates = Array.from(
        document.querySelectorAll('main section, main article, section, [data-aos], [class*="reveal"], [class*="animate"]')
      ).slice(0, 60);

      const stuckHidden: string[] = [];

      for (const el of candidates) {
        const rect = el.getBoundingClientRect();
        // Ignore intentionally collapsed/empty elements (display: none or zero dimensions)
        if (rect.width === 0 || rect.height === 0) continue;

        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') continue;

        const opacity = parseFloat(style.opacity);
        const textLen = (el.textContent || '').trim().length;

        // Meaningful content section stuck at opacity: 0 after full page scroll
        if (opacity === 0 && textLen > 20) {
          const idOrClass = el.id ? `#${el.id}` : el.className ? `.${String(el.className).split(' ')[0]}` : '';
          stuckHidden.push(`${el.tagName.toLowerCase()}${idOrClass}`);
        }
      }

      return {
        checkedCount: candidates.length,
        stuckHidden,
      };
    });

    console.log(
      `[INFO] Scroll-Reveal Audit: Checked ${visibilityAudit.checkedCount} section/animated elements. ` +
        `Stuck invisible: ${visibilityAudit.stuckHidden.length}`
    );

    if (visibilityAudit.stuckHidden.length > 0) {
      console.warn(
        `[VISIBILITY WARNING] Content elements remained at opacity: 0 after scrolling: ${visibilityAudit.stuckHidden.join(', ')}`
      );
    }

    expect(
      visibilityAudit.stuckHidden.length,
      `Found ${visibilityAudit.stuckHidden.length} content element(s) stuck at opacity: 0 after scrolling: ${visibilityAudit.stuckHidden.join(', ')}`
    ).toBe(0);
  });

  test('Check Canvas, WebGL, Lottie/SVG animation overhead and memory stability', async ({ page }) => {
    const initialMetrics = await page.evaluate(() => {
      const canvases = Array.from(document.querySelectorAll('canvas'));
      let webglCount = 0;
      for (const c of canvases) {
        // Check if canvas already uses webgl/webgl2 without altering existing 2d contexts
        const attr = c.getAttribute('data-engine') || c.className || '';
        if (attr.toLowerCase().includes('three') || attr.toLowerCase().includes('webgl')) {
          webglCount++;
        }
      }

      const svgAnimations = document.querySelectorAll('svg animate, svg animateTransform, svg animateMotion').length;
      const lottieContainers = document.querySelectorAll('[class*="lottie"], lottie-player, dotlottie-player').length;

      // @ts-ignore - Chromium-only memory API
      const mem = (window.performance as any).memory;
      const heapMb = mem ? Math.round(mem.usedJSHeapSize / (1024 * 1024)) : null;

      return {
        canvasCount: canvases.length,
        webglHintCount: webglCount,
        svgAnimations,
        lottieContainers,
        initialHeapMb: heapMb,
      };
    });

    // Exercise animations via scroll + pointer move for 1.5s
    await page.mouse.move(200, 200);
    await page.evaluate(() => window.scrollTo(0, Math.min(800, document.body.scrollHeight)));
    await page.waitForTimeout(1000);
    await page.mouse.move(500, 400);
    await page.waitForTimeout(500);

    const postMetrics = await page.evaluate(() => {
      // @ts-ignore
      const mem = (window.performance as any).memory;
      return {
        finalHeapMb: mem ? Math.round(mem.usedJSHeapSize / (1024 * 1024)) : null,
      };
    });

    console.log(
      `[INFO] Heavy Graphics Inventory: Canvas=${initialMetrics.canvasCount} | ` +
        `SVG Animate=${initialMetrics.svgAnimations} | Lottie=${initialMetrics.lottieContainers}`
    );

    if (initialMetrics.initialHeapMb !== null && postMetrics.finalHeapMb !== null) {
      const heapDeltaMb = postMetrics.finalHeapMb - initialMetrics.initialHeapMb;
      console.log(
        `[INFO] JS Heap During Animations: Initial=${initialMetrics.initialHeapMb}MB -> ` +
          `Final=${postMetrics.finalHeapMb}MB (Delta: ${heapDeltaMb >= 0 ? '+' : ''}${heapDeltaMb}MB)`
      );
      expect(postMetrics.finalHeapMb, 'JS heap should remain under 350MB during animation playback').toBeLessThan(350);
    }
  });

  test('Ensure animated overlays do not block interactive CTAs and links', async ({ page }) => {
    // Wait briefly for intro/splash animations to finish
    await page.waitForTimeout(1200);

    const hitTestAudit = await page.evaluate(() => {
      const interactive = Array.from(
        document.querySelectorAll('header a[href], header button, main a[href], main button')
      ).slice(0, 15);

      const blockedElements: string[] = [];

      for (const el of interactive) {
        const rect = el.getBoundingClientRect();
        if (
          rect.width < 10 ||
          rect.height < 10 ||
          rect.top < 0 ||
          rect.left < 0 ||
          rect.bottom > window.innerHeight ||
          rect.right > window.innerWidth
        ) {
          continue;
        }

        const style = window.getComputedStyle(el);
        if (style.visibility === 'hidden' || style.display === 'none' || parseFloat(style.opacity) === 0) {
          continue;
        }

        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const topEl = document.elementFromPoint(centerX, centerY);

        if (topEl && topEl !== el && !el.contains(topEl) && !topEl.contains(el)) {
          const topStyle = window.getComputedStyle(topEl);
          // Flag if an unrelated animated/overlay element intercepts clicks
          if (topStyle.pointerEvents !== 'none') {
            const label = (el.textContent || '').trim().slice(0, 30) || el.tagName.toLowerCase();
            blockedElements.push(`"${label}" covered by <${topEl.tagName.toLowerCase()}>`);
          }
        }
      }

      return blockedElements;
    });

    if (hitTestAudit.length > 0) {
      console.warn(`[INTERACTION WARNING] Animated/overlay elements intercepting clicks: ${hitTestAudit.join(' | ')}`);
    }

    expect(
      hitTestAudit.length,
      `Interactive elements were blocked by overlapping layers after initial animation: ${hitTestAudit.join(', ')}`
    ).toBe(0);
  });
});
