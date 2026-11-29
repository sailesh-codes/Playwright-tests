import { test, expect } from '@playwright/test';

/**
 * Languages & Translations Audit Suite (formerly i18n)
 * Checks that websites properly declare their language, link to regional language versions,
 * support right-to-left reading directions, and never display raw translation code keys.
 *
 * NOTE: All test names use simple, clear language with zero technical jargon.
 */
test.describe('Languages & Translations: Language Codes, Regional Links & Clean Text', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('Check that the website declares what language it is in', async ({ page }) => {
    const lang = await page.evaluate(() => document.documentElement.getAttribute('lang'));
    console.log(`[INFO] Declared page language: "${lang || 'MISSING'}"`);

    expect(lang, 'Website must declare a language attribute (like lang="en") for screen readers and search engines').toBeTruthy();
    // Validate standard language code pattern (e.g. en, en-US, es, fr, ja, de)
    const isValidLangCode = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]+)*$/.test(lang?.trim() || '');
    expect(isValidLangCode, `Declared language code "${lang}" should follow standard language codes like en, es, fr`).toBeTruthy();
  });

  test('Check that links to other language versions of the page are valid', async ({ page }) => {
    const alternateLanguages = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('link[rel="alternate"][hreflang]'));
      return links.map((l) => ({
        lang: l.getAttribute('hreflang') || '',
        url: l.getAttribute('href') || '',
      }));
    });

    if (alternateLanguages.length === 0) {
      console.log('[NOTICE] No alternate regional language links found. Website appears to be in a single language.');
      expect(true).toBeTruthy();
      return;
    }

    console.log(`[INFO] Found ${alternateLanguages.length} alternate language version(s):`);
    alternateLanguages.forEach((item) => {
      console.log(`  • [${item.lang}] => ${item.url}`);
    });

    const brokenLinks = alternateLanguages.filter((item) => !item.lang || !item.url || !item.url.startsWith('http'));
    expect(brokenLinks, `Found broken alternate language links: ${JSON.stringify(brokenLinks)}`).toHaveLength(0);
  });

  test('Check that right-to-left languages display properly without breaking layout', async ({ page }) => {
    const dirInfo = await page.evaluate(() => {
      const htmlDir = document.documentElement.getAttribute('dir') || 'ltr';
      const bodyDir = document.body.getAttribute('dir') || htmlDir;
      return { htmlDir, bodyDir };
    });

    console.log(`[INFO] Reading direction: ${dirInfo.htmlDir}`);

    if (dirInfo.htmlDir === 'rtl') {
      const fitsOnScreen = await page.evaluate(() => {
        return document.body.scrollWidth <= window.innerWidth + 50;
      });
      expect(fitsOnScreen, 'Right-to-left layout should fit on screen without overflowing').toBeTruthy();
    } else {
      console.log('[INFO] Website uses standard left-to-right reading direction.');
      expect(true).toBeTruthy();
    }
  });

  test('Check that all text is translated and no raw code keys are showing', async ({ page }) => {
    const leakedPlaceholders = await page.evaluate(() => {
      const bodyText = document.body.innerText || '';
      const leaks: string[] = [];

      // Look for untranslated code placeholders like {{ welcome_message }}, {t('home')}, MISSING_TRANSLATION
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
          const isDocSite = window.location.hostname.includes('playwright.dev') || window.location.hostname.includes('github');
          if (!isDocSite) {
            leaks.push(...matches.slice(0, 5));
          }
        }
      });

      return Array.from(new Set(leaks));
    });

    if (leakedPlaceholders.length > 0) {
      console.warn(`[WARNING] Found untranslated code placeholders in text: ${leakedPlaceholders.join(', ')}`);
    }

    expect(leakedPlaceholders, `Page text contains raw untranslated placeholders: ${leakedPlaceholders.join(', ')}`).toHaveLength(0);
  });
});
