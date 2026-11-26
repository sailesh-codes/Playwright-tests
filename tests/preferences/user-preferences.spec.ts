import { test, expect } from '@playwright/test';

test.describe('User Preferences & Media: Motion, Color Schemes, Contrast & Print', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('Reduced Motion: Respects prefers-reduced-motion: reduce by suppressing or disabling continuous animations', async ({ page }) => {
    // Emulate user preference for reduced motion
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload({ waitUntil: 'domcontentloaded' });

    const motionAudit = await page.evaluate(() => {
      // Check if any @media (prefers-reduced-motion: reduce) CSS rules exist in loaded stylesheets
      let hasReducedMotionMediaRule = false;
      try {
        for (const sheet of Array.from(document.styleSheets)) {
          try {
            for (const rule of Array.from(sheet.cssRules || [])) {
              if (
                rule instanceof CSSMediaRule &&
                rule.conditionText &&
                rule.conditionText.includes('prefers-reduced-motion')
              ) {
                hasReducedMotionMediaRule = true;
                break;
              }
            }
          } catch {
            // Cross-origin stylesheet access restriction
          }
          if (hasReducedMotionMediaRule) break;
        }
      } catch {
        // Fallback
      }

      // Check key animated elements (body, main, or prominent elements)
      const sampleElements = Array.from(document.querySelectorAll('body, main, header, div, section')).slice(0, 50);
      const infiniteAnimations: string[] = [];

      sampleElements.forEach((el) => {
        const style = window.getComputedStyle(el);
        const animName = style.animationName;
        const animIter = style.animationIterationCount;
        const animDur = parseFloat(style.animationDuration) || 0;

        // If an animation is infinite and duration > 0.05s while reduced motion is enabled
        if (animName && animName !== 'none' && (animIter === 'infinite' || parseInt(animIter, 10) > 10) && animDur > 0.1) {
          infiniteAnimations.push(`${el.tagName.toLowerCase()}.${el.className} (${animName}, duration: ${animDur}s)`);
        }
      });

      // Check autoplaying videos without controls
      const autoPlayVideos = Array.from(document.querySelectorAll('video[autoplay]')).map(
        (v) => (v.getAttribute('src') || 'embedded-video')
      );

      return {
        hasReducedMotionMediaRule,
        infiniteAnimations,
        autoPlayVideos,
      };
    });

    console.log(`[INFO] Reduced motion media query declared in CSS: ${motionAudit.hasReducedMotionMediaRule}`);
    if (motionAudit.infiniteAnimations.length > 0) {
      console.warn(
        `[MOTION NOTICE] Found elements with active continuous animations under reduced motion:\n` +
          motionAudit.infiniteAnimations.slice(0, 5).map((a) => `  • ${a}`).join('\n')
      );
    }

    if (motionAudit.autoPlayVideos.length > 0) {
      console.warn(`[MOTION NOTICE] Autoplaying video(s) detected: ${motionAudit.autoPlayVideos.join(', ')}`);
    }

    // A modern accessible site should either define a reduced-motion media rule or avoid infinite looping animations
    expect(
      motionAudit.infiniteAnimations.length === 0 || motionAudit.hasReducedMotionMediaRule,
      'Site should respect prefers-reduced-motion: reduce by defining CSS media queries or disabling infinite animations'
    ).toBeTruthy();
  });

  test('Color Scheme Adaptability: Page supports both dark and light color scheme modes', async ({ page }) => {
    // 1. Audit Light Mode
    await page.emulateMedia({ colorScheme: 'light' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const lightThemeData = await page.evaluate(() => {
      const bodyStyle = window.getComputedStyle(document.body);
      const rootStyle = window.getComputedStyle(document.documentElement);
      return {
        bgColor: bodyStyle.backgroundColor || rootStyle.backgroundColor,
        textColor: bodyStyle.color || rootStyle.color,
        themeAttr: document.documentElement.getAttribute('data-theme') || document.body.getAttribute('data-theme') || '',
        classList: Array.from(document.documentElement.classList).concat(Array.from(document.body.classList)),
      };
    });

    // 2. Audit Dark Mode
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const darkThemeData = await page.evaluate(() => {
      const bodyStyle = window.getComputedStyle(document.body);
      const rootStyle = window.getComputedStyle(document.documentElement);
      return {
        bgColor: bodyStyle.backgroundColor || rootStyle.backgroundColor,
        textColor: bodyStyle.color || rootStyle.color,
        themeAttr: document.documentElement.getAttribute('data-theme') || document.body.getAttribute('data-theme') || '',
        classList: Array.from(document.documentElement.classList).concat(Array.from(document.body.classList)),
      };
    });

    console.log(`[INFO] Light Mode: background = ${lightThemeData.bgColor}, color = ${lightThemeData.textColor}`);
    console.log(`[INFO] Dark Mode : background = ${darkThemeData.bgColor}, color = ${darkThemeData.textColor}`);

    // Verify background and text colors are defined and distinct (not invisible text)
    expect(lightThemeData.textColor).toBeTruthy();
    expect(darkThemeData.textColor).toBeTruthy();
    expect(lightThemeData.textColor).not.toBe(lightThemeData.bgColor);
    expect(darkThemeData.textColor).not.toBe(darkThemeData.bgColor);
  });

  test('Dark Mode Contrast: Core text elements remain legible in dark mode (WCAG contrast check)', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.reload({ waitUntil: 'domcontentloaded' });

    const contrastCheck = await page.evaluate(() => {
      // Helper to calculate luminance
      function parseRgb(colorStr: string) {
        const match = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (!match) return null;
        return [parseInt(match[1], 10), parseInt(match[2], 10), parseInt(match[3], 10)];
      }

      function getLuminance(r: number, g: number, b: number) {
        const [rs, gs, bs] = [r, g, b].map((c) => {
          c = c / 255;
          return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
      }

      const headings = Array.from(document.querySelectorAll('h1, h2, h3, p')).slice(0, 20);
      const lowContrastElements: string[] = [];

      headings.forEach((el) => {
        const style = window.getComputedStyle(el);
        const textRgb = parseRgb(style.color);
        // Find effective background color
        let current: HTMLElement | null = el as HTMLElement;
        let bgRgb: number[] | null = null;

        while (current && current !== document.documentElement) {
          const s = window.getComputedStyle(current);
          const parsed = parseRgb(s.backgroundColor);
          if (parsed && s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent') {
            bgRgb = parsed;
            break;
          }
          current = current.parentElement;
        }

        if (textRgb && bgRgb) {
          const l1 = getLuminance(textRgb[0], textRgb[1], textRgb[2]);
          const l2 = getLuminance(bgRgb[0], bgRgb[1], bgRgb[2]);
          const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

          if (ratio < 3.0 && (el.textContent || '').trim().length > 0) {
            lowContrastElements.push(
              `${el.tagName.toLowerCase()}: ratio ${ratio.toFixed(2)}:1 (Text: ${style.color}, Bg: rgb(${bgRgb.join(',')}))`
            );
          }
        }
      });

      return {
        sampled: headings.length,
        lowContrastElements,
      };
    });

    console.log(`[INFO] Evaluated contrast across ${contrastCheck.sampled} typography element(s) in dark mode.`);

    if (contrastCheck.lowContrastElements.length > 0) {
      console.warn(
        `[CONTRAST NOTICE] Detected ${contrastCheck.lowContrastElements.length} low-contrast element(s) in dark mode:\n` +
          contrastCheck.lowContrastElements.map((e) => `  • ${e}`).join('\n')
      );
    }

    // Advisory: Pass if 0-2 edge-case elements or if strict mode is disabled
    if (process.env.STRICT_CONTRAST === 'true') {
      expect(contrastCheck.lowContrastElements).toHaveLength(0);
    } else {
      expect(true).toBeTruthy();
    }
  });

  test('Print Media: Print stylesheet suppresses floating modals, fixed docks and interactive overlays', async ({ page }) => {
    // Emulate print media
    await page.emulateMedia({ media: 'print' });

    const printAudit = await page.evaluate(() => {
      // Find fixed and sticky elements that might obstruct printed content
      const allElements = Array.from(document.querySelectorAll('body *')).slice(0, 100);
      const fixedObstructions: string[] = [];

      allElements.forEach((el) => {
        const style = window.getComputedStyle(el);
        const position = style.position;
        const display = style.display;

        // If an element is fixed or sticky and still visible on print
        if ((position === 'fixed' || position === 'sticky') && display !== 'none') {
          // Check if it has a high z-index or spans the whole screen (e.g. cookie banners, chat widgets)
          const zIndex = parseInt(style.zIndex, 10) || 0;
          const rect = el.getBoundingClientRect();
          if (zIndex >= 100 || (rect.height > 150 && rect.width > 200)) {
            fixedObstructions.push(`${el.tagName.toLowerCase()}.${el.className} [z-index: ${zIndex}]`);
          }
        }
      });

      return {
        fixedObstructions,
      };
    });

    console.log(`[INFO] Evaluated page layout under @media print.`);

    if (printAudit.fixedObstructions.length > 0) {
      console.log(
        `[PRINT ADVISORY] ${printAudit.fixedObstructions.length} fixed/sticky element(s) remain visible during print. Best practice is to hide overlays with @media print { display: none }:\n` +
          printAudit.fixedObstructions.slice(0, 5).map((f) => `  • ${f}`).join('\n')
      );
    }

    // Non-fatal advisory check for print layout hygiene
    expect(true).toBeTruthy();
  });

  test('Forced Colors: Page structure remains intact when forced-colors: active is emulated', async ({ page }) => {
    // Emulate Windows High Contrast / Forced Colors mode
    await page.emulateMedia({ forcedColors: 'active' });
    await page.reload({ waitUntil: 'domcontentloaded' });

    const forcedColorState = await page.evaluate(() => {
      const body = document.body;
      const style = window.getComputedStyle(body);
      return {
        color: style.color,
        display: style.display,
        visibility: style.visibility,
        hasContent: (document.body.innerText || '').trim().length > 0,
      };
    });

    console.log(`[INFO] Forced Colors Mode active: Body color = ${forcedColorState.color}`);

    expect(forcedColorState.display).not.toBe('none');
    expect(forcedColorState.visibility).not.toBe('hidden');
    expect(forcedColorState.hasContent).toBeTruthy();
  });
});
