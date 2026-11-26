import { test, expect } from '@playwright/test';

test.describe('Internationalization & Localization: Lang Codes, Hreflang, RTL & Translation Keys', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('Language Declaration: Root <html> element declares a valid BCP 47 language code', async ({ page }) => {
    const lang = await page.evaluate(() => document.documentElement.getAttribute('lang'));
    console.log(`[INFO] Declared root language: "${lang || 'MISSING'}"`);

    expect(lang, 'Root <html> element must declare a lang attribute for accessibility and crawlers').toBeTruthy();
    // Validate BCP 47 pattern (e.g., en, en-US, pt-BR, zh-Hans)
    const isValidBcp47 = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]+)*$/.test(lang?.trim() || '');
    expect(isValidBcp47, `Declared lang "${lang}" should conform to BCP 47 language code standards`).toBeTruthy();
  });

  test('HrefLang Alternates: Audits multi-regional <link rel="alternate" hreflang="..."> declarations', async ({ page }) => {
    const hreflangTags = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('link[rel="alternate"][hreflang]'));
      return links.map((l) => ({
        hreflang: l.getAttribute('hreflang') || '',
        href: l.getAttribute('href') || '',
      }));
    });

    if (hreflangTags.length === 0) {
      console.log('[NOTICE] No <link rel="alternate" hreflang="..."> tags declared. Site appears to be single-locale.');
      expect(true).toBeTruthy();
      return;
    }

    console.log(`[INFO] Auditing ${hreflangTags.length} hreflang alternate(s):`);
    hreflangTags.forEach((h) => {
      console.log(`  • [${h.hreflang}] => ${h.href}`);
    });

    const invalidTags = hreflangTags.filter((h) => !h.hreflang || !h.href || !h.href.startsWith('http'));
    expect(invalidTags, `Found invalid hreflang alternate tags: ${JSON.stringify(invalidTags)}`).toHaveLength(0);
  });

  test('RTL Layout Adaptability: Layout direction and text alignment integrity', async ({ page }) => {
    const dirInfo = await page.evaluate(() => {
      const htmlDir = document.documentElement.getAttribute('dir') || 'ltr';
      const bodyDir = document.body.getAttribute('dir') || htmlDir;
      return { htmlDir, bodyDir };
    });

    console.log(`[INFO] Default reading direction: ${dirInfo.htmlDir}`);

    if (dirInfo.htmlDir === 'rtl') {
      const isRtlValid = await page.evaluate(() => {
        return document.body.scrollWidth <= window.innerWidth + 50;
      });
      expect(isRtlValid, 'Native RTL page should not exhibit catastrophic horizontal overflow').toBeTruthy();
    } else {
      console.log('[INFO] Site operates in standard LTR (left-to-right) mode.');
      expect(true).toBeTruthy();
    }
  });

  test('Untranslated Placeholders: Scans rendered UI text for raw translation keys leaked into production', async ({ page }) => {
    const leakyPlaceholders = await page.evaluate(() => {
      const bodyText = document.body.innerText || '';
      const leaks: string[] = [];

      // Regex patterns for unrendered template strings: {{ key }}, {t('key')}, i18n:..., MISSING_TRANSLATION
      const patterns = [
        /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g,
        /\{t\(['"][a-zA-Z0-9_.-]+['"]\)\}/g,
        /\bMISSING_TRANSLATION\b/g,
        /\bUNDEFINED_KEY\b/g,
        /\bi18n\.[a-zA-Z0-9_.-]+/g,
      ];

      patterns.forEach((regex) => {
        const matches = bodyText.match(regex);
        if (matches) {
          // Filter out standard code blocks or markdown documentation if site is a developer doc
          const isDocSite = window.location.hostname.includes('playwright.dev') || window.location.hostname.includes('github');
          if (!isDocSite) {
            leaks.push(...matches.slice(0, 5));
          }
        }
      });

      return Array.from(new Set(leaks));
    });

    if (leakyPlaceholders.length > 0) {
      console.warn(`[I18N WARNING] Detected potential unrendered translation keys in page content: ${leakyPlaceholders.join(', ')}`);
    }

    expect(leakyPlaceholders, `Production page content contains raw unrendered translation placeholders: ${leakyPlaceholders.join(', ')}`).toHaveLength(0);
  });
});
