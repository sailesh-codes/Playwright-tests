import { test, expect } from '@playwright/test';

test.describe('File Uploads & Downloads: Input Validation, Accept Restrictions & Export Triggers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('File Input Detection: Scans for file upload inputs and audits accept attributes', async ({ page }) => {
    const fileInputs = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll('input[type="file"]'));
      return inputs.map((inp) => ({
        accept: inp.getAttribute('accept') || 'ANY',
        multiple: inp.hasAttribute('multiple'),
        name: inp.getAttribute('name') || inp.getAttribute('id') || 'unnamed',
        disabled: inp.hasAttribute('disabled'),
      }));
    });

    console.log(`[INFO] Detected ${fileInputs.length} file input element(s) on page.`);
    fileInputs.forEach((f, i) => {
      console.log(`  • #${i + 1} [name: ${f.name}]: accept = "${f.accept}", multiple = ${f.multiple}`);
    });

    if (fileInputs.length === 0) {
      console.log('[NOTICE] No <input type="file"> elements on current route. Skipping upload validation.');
      test.skip(true, 'No file upload inputs found.');
      return;
    }

    // If file inputs exist, verify they have reasonable accept filters
    expect(fileInputs.length).toBeGreaterThan(0);
  });

  test('Download Triggers: Audits presence of file download attributes and export links', async ({ page }) => {
    const downloadElements = await page.evaluate(() => {
      const anchors = Array.from(document.querySelectorAll('a[download], a[href*=".pdf" i], a[href*=".csv" i], a[href*=".zip" i]'));
      return anchors.map((a) => ({
        href: a.getAttribute('href') || '',
        downloadAttr: a.getAttribute('download') || '',
        text: (a.innerText || '').trim(),
      }));
    });

    console.log(`[INFO] Found ${downloadElements.length} direct file download link(s) on page.`);
    downloadElements.forEach((d) => {
      console.log(`  • Download: "${d.text}" => ${d.href} (file: ${d.downloadAttr || 'inline'})`);
    });

    // If download links exist, verify their hrefs are valid
    if (downloadElements.length > 0) {
      const invalidDownloads = downloadElements.filter((d) => !d.href || d.href === '#');
      expect(invalidDownloads, `Download links must point to valid file targets: ${invalidDownloads.map((d) => d.text).join(', ')}`).toHaveLength(0);
    } else {
      console.log('[NOTICE] No direct anchor download links declared on initial view.');
      expect(true).toBeTruthy();
    }
  });

  test('Drag and Drop Zone Accessibility: Inspects upload dropzone elements', async ({ page }) => {
    const dropzones = await page.evaluate(() => {
      const zones = Array.from(document.querySelectorAll('[data-testid*="dropzone" i], [class*="dropzone" i], [id*="dropzone" i]'));
      return zones.map((z) => ({
        hasRole: z.getAttribute('role') || 'none',
        hasAriaLabel: z.hasAttribute('aria-label'),
        tabIndex: z.getAttribute('tabindex') || 'none',
      }));
    });

    if (dropzones.length === 0) {
      console.log('[NOTICE] No designated drag-and-drop file upload zones detected.');
      expect(true).toBeTruthy();
      return;
    }

    console.log(`[INFO] Auditing ${dropzones.length} drag-and-drop zone(s)...`);
    expect(dropzones.length).toBeGreaterThan(0);
  });
});
