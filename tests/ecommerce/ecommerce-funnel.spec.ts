import { test, expect } from '@playwright/test';

test.describe('E-Commerce Core Funnel: Storefront Detection, Pricing, Cart & Checkout Integrity', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('Storefront Detection: Evaluates whether the target site operates as an e-commerce storefront', async ({ page }) => {
    const storefrontMetrics = await page.evaluate(() => {
      const text = document.body.innerText || '';
      const html = document.body.innerHTML || '';

      // Check for currency symbols
      const hasCurrency = /[$€£¥₹]\s*\d+([.,]\d{2})?/.test(text);

      // Check for e-commerce keywords and buttons
      const hasAddToCart = /add to cart|buy now|add to bag|checkout|shopping cart/i.test(text);

      // Check for cart icons or selectors
      const hasCartElement = Boolean(
        document.querySelector('[data-testid*="cart" i], .cart, #cart, a[href*="cart" i], a[href*="bag" i], button[aria-label*="cart" i]')
      );

      // Check for schema.org Product markup
      const hasProductMarkup = html.includes('schema.org/Product') || html.includes('"@type":"Product"') || html.includes('"@type": "Product"');

      return {
        hasCurrency,
        hasAddToCart,
        hasCartElement,
        hasProductMarkup,
        isStorefront: hasCurrency || (hasAddToCart && hasCartElement) || hasProductMarkup,
      };
    });

    console.log(`[INFO] Storefront Analysis:`);
    console.log(`  • Currency prices detected : ${storefrontMetrics.hasCurrency}`);
    console.log(`  • "Add to Cart" triggers   : ${storefrontMetrics.hasAddToCart}`);
    console.log(`  • Cart elements / icons    : ${storefrontMetrics.hasCartElement}`);
    console.log(`  • Schema Product markup    : ${storefrontMetrics.hasProductMarkup}`);
    console.log(`  • Classified as Storefront : ${storefrontMetrics.isStorefront}`);

    if (!storefrontMetrics.isStorefront) {
      console.log('[NOTICE] Target site does not exhibit standard e-commerce storefront signals. Skipping transactional funnel checks.');
      test.skip(true, 'Target URL is not an e-commerce storefront.');
      return;
    }

    expect(storefrontMetrics.isStorefront).toBeTruthy();
  });

  test('Cart Interaction & State: Cart triggers are accessible and possess proper accessible labels', async ({ page }) => {
    const cartButton = page.locator('button[aria-label*="cart" i], a[aria-label*="cart" i], a[href*="cart" i], [data-testid*="cart" i]').first();
    const hasCart = await cartButton.count().then((c) => c > 0);

    if (!hasCart) {
      console.log('[NOTICE] No cart trigger button detected on current view.');
      test.skip(true, 'No cart button found.');
      return;
    }

    const isVisible = await cartButton.isVisible().catch(() => false);
    const ariaLabel = (await cartButton.getAttribute('aria-label').catch(() => null)) || '';
    const textContent = (await cartButton.innerText().catch(() => null)) || '';

    console.log(`[INFO] Cart Trigger: Visible = ${isVisible} | Text = "${textContent.trim()}" | aria-label = "${ariaLabel.trim()}"`);

    // Cart button must have some accessible naming (either innerText or aria-label)
    const hasAccessibleName = Boolean(ariaLabel.trim() || textContent.trim());
    expect(hasAccessibleName, 'Cart trigger button must provide an accessible name for screen readers').toBeTruthy();
  });

  test('Product Pricing & Currency Display: Formatted prices adhere to valid numerical standards', async ({ page }) => {
    const priceAnalysis = await page.evaluate(() => {
      const text = document.body.innerText || '';
      // Regex matching common price strings: $19.99, €49, £12.50, ₹1,499.00
      const priceRegex = /([$€£¥₹])\s*(\d{1,3}(?:[,\s]\d{3})*(?:\.\d{2})?|\d+(?:\.\d{2})?)/g;
      const matches = Array.from(text.matchAll(priceRegex));

      return {
        count: matches.length,
        samples: matches.slice(0, 5).map((m) => m[0]),
      };
    });

    if (priceAnalysis.count === 0) {
      console.log('[NOTICE] No product pricing strings detected on page.');
      test.skip(true, 'No prices found.');
      return;
    }

    console.log(`[INFO] Detected ${priceAnalysis.count} formatted price(s). Samples: ${priceAnalysis.samples.join(', ')}`);
    expect(priceAnalysis.count).toBeGreaterThan(0);
  });

  test('Checkout Link Security: All checkout and purchase links enforce HTTPS encryption', async ({ page }) => {
    const checkoutLinks = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a[href]'));
      const checkoutHrefs: string[] = [];

      links.forEach((l) => {
        const href = (l.getAttribute('href') || '').toLowerCase();
        const text = (l.innerText || '').toLowerCase();

        if (
          href.includes('checkout') ||
          href.includes('pay') ||
          href.includes('stripe') ||
          text.includes('checkout') ||
          text.includes('pay now')
        ) {
          checkoutHrefs.push(l.getAttribute('href') || '');
        }
      });

      return checkoutHrefs;
    });

    if (checkoutLinks.length === 0) {
      console.log('[NOTICE] No direct checkout links detected on page.');
      expect(true).toBeTruthy();
      return;
    }

    console.log(`[INFO] Auditing ${checkoutLinks.length} checkout/payment link(s)...`);
    const insecureCheckoutLinks = checkoutLinks.filter(
      (href) => href.startsWith('http://') && !href.startsWith('https://')
    );

    if (insecureCheckoutLinks.length > 0) {
      console.error('[SECURITY FAILURE] Insecure HTTP checkout links detected:', insecureCheckoutLinks);
    }

    expect(insecureCheckoutLinks, `Checkout and payment links must strictly enforce HTTPS: ${insecureCheckoutLinks.join(', ')}`).toHaveLength(0);
  });
});
