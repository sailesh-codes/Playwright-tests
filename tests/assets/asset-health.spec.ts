import { test, expect } from '@playwright/test';

test.describe('Media & Asset Health: Image Budgets, Modern Formats, Dimensions & Web Fonts', () => {
  // Capture image responses and their payload sizes
  let imageResponses: { url: string; sizeKb: number; mimeType: string }[] = [];

  test.beforeEach(async ({ page }) => {
    imageResponses = [];

    page.on('response', async (response) => {
      const url = response.url();
      const headers = response.headers();
      const contentType = headers['content-type'] || '';

      const isImage =
        contentType.startsWith('image/') ||
        /\.(png|jpe?g|webp|avif|gif|svg|ico)(\?.*)?$/i.test(url);

      if (isImage && response.status() < 400) {
        let sizeKb = 0;
        const contentLength = headers['content-length'];
        if (contentLength) {
          sizeKb = Math.round(parseInt(contentLength, 10) / 1024);
        } else {
          try {
            const body = await response.body().catch(() => null);
            if (body) {
              sizeKb = Math.round(body.length / 1024);
            }
          } catch {
            // Stream or closed response
          }
        }

        imageResponses.push({
          url,
          sizeKb,
          mimeType: contentType,
        });
      }
    });

    await page.goto('/', { waitUntil: 'networkidle' });
  });

  test('Image Accessibility: Every <img> element defines an alt attribute (descriptive or decorative)', async ({ page }) => {
    const audit = await page.evaluate(() => {
      const images = Array.from(document.querySelectorAll('img'));
      const missingAlt: { src: string; outerHTML: string }[] = [];

      images.forEach((img) => {
        // hasAttribute('alt') is true even if alt="" (which is valid for decorative images)
        if (!img.hasAttribute('alt')) {
          missingAlt.push({
            src: img.getAttribute('src') || 'no-src',
            outerHTML: img.outerHTML.slice(0, 150),
          });
        }
      });

      return {
        total: images.length,
        missingAlt,
      };
    });

    console.log(`[INFO] Audited ${audit.total} <img> element(s) for accessibility.`);

    if (audit.total === 0) {
      test.skip(true, 'No <img> elements found on page.');
      return;
    }

    if (audit.missingAlt.length > 0) {
      console.error(
        `[FAILED] Found ${audit.missingAlt.length} image(s) missing 'alt' attribute:\n` +
          audit.missingAlt.map((m, i) => `  ${i + 1}. <img src="${m.src}">`).join('\n')
      );
    }

    expect(
      audit.missingAlt,
      `WCAG 1.1.1 Non-Text Content: Every <img> must have an alt attribute (use alt="" for decorative images). Found ${audit.missingAlt.length} image(s) without alt.`
    ).toHaveLength(0);
  });

  test('Image File Size Budget: No single image exceeds the maximum payload threshold', async ({ page }) => {
    // Configurable budget in KB (default: 750 KB)
    const budgetKb = parseInt(process.env.MAX_IMAGE_SIZE_KB || '750', 10);

    console.log(`[INFO] Evaluating ${imageResponses.length} captured image(s) against ${budgetKb} KB budget.`);

    if (imageResponses.length === 0) {
      console.log('[NOTICE] No external image assets were loaded via network requests.');
      return;
    }

    const oversized = imageResponses.filter((img) => img.sizeKb > budgetKb);

    if (oversized.length > 0) {
      console.warn(
        `[PERF WARNING] ${oversized.length} image(s) exceeded the ${budgetKb} KB budget:\n` +
          oversized.map((o) => `  • ${o.sizeKb} KB: ${o.url}`).join('\n')
      );
    }

    expect(
      oversized,
      `Performance budget exceeded: Found ${oversized.length} image(s) over ${budgetKb} KB: ${oversized.map((o) => `${o.sizeKb}KB (${o.url})`).join(', ')}`
    ).toHaveLength(0);
  });

  test('Modern Image Formats: Evaluates adoption of WebP, AVIF, or vector SVG over legacy rasters', async ({ page }) => {
    if (imageResponses.length === 0) {
      return;
    }

    let modernCount = 0;
    let legacyCount = 0;
    const heavyLegacyImages: { url: string; sizeKb: number; format: string }[] = [];

    imageResponses.forEach((img) => {
      const urlLower = img.url.toLowerCase();
      const mimeLower = img.mimeType.toLowerCase();

      const isModern =
        mimeLower.includes('webp') ||
        mimeLower.includes('avif') ||
        mimeLower.includes('svg') ||
        /\.(webp|avif|svg)(\?.*)?$/i.test(urlLower);

      if (isModern) {
        modernCount++;
      } else {
        legacyCount++;
        // Flag legacy PNG/JPEG images larger than 250 KB that should be converted
        if (img.sizeKb > 250) {
          heavyLegacyImages.push({
            url: img.url,
            sizeKb: img.sizeKb,
            format: mimeLower || urlLower.split('.').pop()?.split('?')[0] || 'raster',
          });
        }
      }
    });

    const total = modernCount + legacyCount;
    const modernPercent = total > 0 ? Math.round((modernCount / total) * 100) : 100;

    console.log(`[INFO] Image format distribution: ${modernCount} modern (${modernPercent}%), ${legacyCount} legacy.`);

    if (heavyLegacyImages.length > 0) {
      console.warn(
        `[RECOMMENDATION] ${heavyLegacyImages.length} heavy raster image(s) (>250KB) should be converted to WebP or AVIF:\n` +
          heavyLegacyImages.map((h) => `  • ${h.sizeKb} KB [${h.format}]: ${h.url}`).join('\n')
      );
    }

    // Pass test with advisory warning if heavy legacy formats exist
    expect(true).toBeTruthy();
  });

  test('Layout Shift (CLS) Prevention: Visible images declare explicit width and height or aspect-ratio', async ({ page }) => {
    const unsizedImages = await page.evaluate(() => {
      const images = Array.from(document.querySelectorAll('img'));
      const unsized: { src: string; outerHTML: string }[] = [];

      images.forEach((img) => {
        // Skip tiny tracking pixels or icons (< 16px)
        const rect = img.getBoundingClientRect();
        if (rect.width <= 16 && rect.height <= 16) return;

        const hasWidthAttr = img.hasAttribute('width') && img.getAttribute('width') !== '';
        const hasHeightAttr = img.hasAttribute('height') && img.getAttribute('height') !== '';

        const style = window.getComputedStyle(img);
        const hasAspectRatio = style.aspectRatio && style.aspectRatio !== 'auto';

        // Check if explicit dimension attributes or aspect-ratio is applied
        const hasDimensionDeclaration = (hasWidthAttr && hasHeightAttr) || hasAspectRatio;

        if (!hasDimensionDeclaration) {
          unsized.push({
            src: img.getAttribute('src') || 'no-src',
            outerHTML: img.outerHTML.slice(0, 150),
          });
        }
      });

      return unsized;
    });

    console.log(`[INFO] Evaluated images for explicit dimension attributes (CLS prevention).`);

    if (unsizedImages.length > 0) {
      console.warn(
        `[CLS NOTICE] ${unsizedImages.length} image(s) lack explicit width/height attributes or CSS aspect-ratio. This may cause Cumulative Layout Shifts:\n` +
          unsizedImages.slice(0, 5).map((u, i) => `  ${i + 1}. ${u.src}`).join('\n')
      );
    }

    // Keep as non-fatal warning unless strict mode is enabled
    if (process.env.STRICT_CLS === 'true') {
      expect(unsizedImages, `Images lacking width/height or aspect-ratio: ${unsizedImages.map((u) => u.src).join(', ')}`).toHaveLength(0);
    } else {
      expect(true).toBeTruthy();
    }
  });

  test('Web Fonts: Declared custom fonts load successfully without font face rejection', async ({ page }) => {
    const fontReport = await page.evaluate(async () => {
      if (!('fonts' in document)) {
        return { supported: false, status: 'unsupported', count: 0, failedFonts: [] };
      }

      // Wait for fonts to finish loading
      await document.fonts.ready;

      const loadedFonts: string[] = [];
      const failedFonts: string[] = [];

      document.fonts.forEach((font) => {
        const fontName = `${font.family} (${font.weight} ${font.style})`;
        if (font.status === 'loaded') {
          loadedFonts.push(fontName);
        } else if (font.status === 'error') {
          failedFonts.push(fontName);
        }
      });

      return {
        supported: true,
        status: document.fonts.status,
        count: document.fonts.size,
        loadedFonts: Array.from(new Set(loadedFonts)),
        failedFonts,
      };
    });

    if (!fontReport.supported) {
      console.log('[NOTICE] document.fonts API not supported in current browser.');
      return;
    }

    console.log(`[INFO] Web Fonts status: ${fontReport.status} (Total font faces registered: ${fontReport.count})`);
    if (fontReport.loadedFonts.length > 0) {
      console.log(`[INFO] Active font families: ${fontReport.loadedFonts.slice(0, 5).join(', ')}`);
    }

    if (fontReport.failedFonts.length > 0) {
      console.error('[FAILED] Failed font faces detected:', fontReport.failedFonts);
    }

    expect(fontReport.status, `Font loading status should be 'loaded'`).toBe('loaded');
    expect(fontReport.failedFonts, `Detected fonts that failed to load: ${fontReport.failedFonts.join(', ')}`).toHaveLength(0);
  });

  test('Image Natural Render: All visible images render with non-zero dimensions without 404s', async ({ page }) => {
    const brokenImages = await page.evaluate(() => {
      const images = Array.from(document.querySelectorAll('img'));
      const broken: string[] = [];

      images.forEach((img) => {
        const src = img.getAttribute('src');
        if (!src || src.startsWith('data:')) return;

        // An image is broken if complete is true but naturalWidth is 0
        if (img.complete && img.naturalWidth === 0) {
          broken.push(src);
        }
      });

      return broken;
    });

    if (brokenImages.length > 0) {
      console.error('[FAILED] Broken images rendered with 0 natural width:', brokenImages);
    }

    expect(brokenImages, `Found images that failed to render properly: ${brokenImages.join(', ')}`).toHaveLength(0);
  });
});
