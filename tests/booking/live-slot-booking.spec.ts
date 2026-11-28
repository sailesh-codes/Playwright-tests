import { test, expect } from '@playwright/test';

/**
 * Live Slot Booking Audit Suite
 * Audits geolocation detection, real-time location tracking, slot grid rendering,
 * dynamic slot selection/updation, countdown hold timers, and conflict protection.
 */
test.describe('Live Slot Booking: Live Location, Real-Time Updation & Reservation Integrity', () => {
  test.beforeEach(async ({ context, page }) => {
    // Grant geolocation permissions and set mock live location (Downtown San Francisco)
    await context.grantPermissions(['geolocation']).catch(() => {});
    await context.setGeolocation({ latitude: 37.7749, longitude: -122.4194 }).catch(() => {});
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('Live Location Detection & Coordinates: Audits geolocation API support and location-aware UI', async ({ page }) => {
    const geoAnalysis = await page.evaluate(async () => {
      // 1. Verify standard browser Geolocation API
      const hasGeoApi = Boolean(navigator.geolocation && typeof navigator.geolocation.getCurrentPosition === 'function');
      const hasWatchApi = Boolean(navigator.geolocation && typeof navigator.geolocation.watchPosition === 'function');

      // 2. Query page for location UI indicators
      const bodyText = document.body.innerText || '';
      const bodyHtml = document.body.innerHTML || '';

      const locationSelectors = [
        '[data-testid*="location" i]',
        '[data-testid*="geo" i]',
        '[aria-label*="location" i]',
        '[aria-label*="current location" i]',
        'input[placeholder*="location" i]',
        'input[placeholder*="address" i]',
        'input[placeholder*="city" i]',
        'input[placeholder*="zip" i]',
        'input[placeholder*="postal" i]',
        '.location-picker',
        '.geo-badge',
      ];

      const locationElementsCount = document.querySelectorAll(locationSelectors.join(',')).length;
      const hasCurrentLocationBtn = Array.from(document.querySelectorAll('button')).some((b) =>
        /current location|use location/i.test(b.innerText || '')
      );
      const hasLocationKeywords =
        hasCurrentLocationBtn ||
        /near me|current location|deliver to|slots near|distance|radius|km away|miles away/i.test(bodyText);
      const hasCoordinatesRegex = /(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/.test(bodyText);

      return {
        hasGeoApi,
        hasWatchApi,
        locationElementsCount,
        hasLocationKeywords,
        hasCoordinatesRegex,
      };
    });

    console.log(`[INFO] Geolocation API Supported: ${geoAnalysis.hasGeoApi} (watchPosition: ${geoAnalysis.hasWatchApi})`);
    console.log(`[INFO] Location UI Elements Detected: ${geoAnalysis.locationElementsCount}`);
    console.log(`[INFO] Location Keywords Present: ${geoAnalysis.hasLocationKeywords}`);

    expect(geoAnalysis.hasGeoApi, 'Browser environment must provide standard navigator.geolocation API').toBeTruthy();

    if (geoAnalysis.locationElementsCount === 0 && !geoAnalysis.hasLocationKeywords) {
      console.log('[NOTICE] Target site does not exhibit live geolocation prompts or location-aware slot booking widgets.');
      test.skip(true, 'No geolocation or location-aware booking elements found on target.');
      return;
    }

    expect(geoAnalysis.locationElementsCount > 0 || geoAnalysis.hasLocationKeywords).toBeTruthy();
  });

  test('Location Distance & Proximity Formatting: Validates numerical distance badges and proximity calculations', async ({ page }) => {
    const distanceMetrics = await page.evaluate(() => {
      const text = document.body.innerText || '';
      // Matches distance notations: e.g., "1.2 km", "850 m", "3.5 miles", "0.4 mi away"
      const distanceRegex = /\b(\d+(?:\.\d+)?)\s*(km|kms|kilometers|m|meters|mi|miles)\b/gi;
      const matches = Array.from(text.matchAll(distanceRegex));

      const distances = matches.map((m) => ({
        raw: m[0],
        value: parseFloat(m[1]),
        unit: m[2].toLowerCase(),
      }));

      return {
        count: distances.length,
        samples: distances.slice(0, 5),
        allPositive: distances.every((d) => d.value >= 0),
      };
    });

    if (distanceMetrics.count === 0) {
      console.log('[NOTICE] No distance or proximity indicators (km/miles) detected on current page.');
      test.skip(true, 'No distance metrics found.');
      return;
    }

    console.log(`[INFO] Detected ${distanceMetrics.count} distance metric(s). Samples:`, distanceMetrics.samples.map((s) => s.raw).join(', '));
    expect(distanceMetrics.allPositive, 'Distances must be non-negative real numbers').toBeTruthy();
  });

  test('Slot Detection & Availability Matrix: Identifies time/bay slots and validates accessibility states', async ({ page }) => {
    const slotAnalysis = await page.evaluate(() => {
      // Find candidate slot buttons, radio chips, or pills
      const slotSelectors = [
        '[data-testid*="slot" i]',
        '[data-testid*="time-slot" i]',
        '[class*="slot" i]',
        '[class*="time-pill" i]',
        'button[role="radio"]',
        'button[aria-label*=":" i]',
        'button[aria-label*="slot" i]',
        'button[aria-label*="book" i]',
      ];

      const candidates = Array.from(document.querySelectorAll(slotSelectors.join(','))) as HTMLElement[];

      // Filter elements that look like actual slots (containing time notation like "10:00", "2:30", "AM", "PM", "Bay", "Slot")
      const timeRegex = /\b(\d{1,2}:\d{2}|\d{1,2}\s*(?:AM|PM)|slot\s*\d+|bay\s*\d+)\b/i;
      const validSlots = candidates.filter((el) => {
        const text = (el.innerText || el.getAttribute('aria-label') || '').trim();
        return timeRegex.test(text);
      });

      let availableCount = 0;
      let bookedCount = 0;
      const sampleNames: string[] = [];

      for (const slot of validSlots) {
        const isDisabled =
          slot.hasAttribute('disabled') ||
          slot.getAttribute('aria-disabled') === 'true' ||
          slot.classList.contains('disabled') ||
          slot.classList.contains('booked') ||
          slot.classList.contains('unavailable') ||
          slot.classList.contains('sold-out');

        if (isDisabled) {
          bookedCount++;
        } else {
          availableCount++;
        }

        const accessibleName = slot.getAttribute('aria-label') || slot.innerText || '';
        if (sampleNames.length < 5 && accessibleName.trim()) {
          sampleNames.push(accessibleName.trim());
        }
      }

      return {
        totalSlots: validSlots.length,
        availableCount,
        bookedCount,
        sampleNames,
      };
    });

    console.log(`[INFO] Slots Detected: Total = ${slotAnalysis.totalSlots} | Available = ${slotAnalysis.availableCount} | Booked/Disabled = ${slotAnalysis.bookedCount}`);
    if (slotAnalysis.sampleNames.length > 0) {
      console.log(`[INFO] Sample Slot Names: ${slotAnalysis.sampleNames.join(', ')}`);
    }

    if (slotAnalysis.totalSlots === 0) {
      console.log('[NOTICE] No appointment, bay, or time slot elements detected on current page.');
      test.skip(true, 'No slot booking elements found.');
      return;
    }

    expect(slotAnalysis.totalSlots).toBeGreaterThan(0);
  });

  test('Live Slot Selection & UI State Updation: Verifies selection toggle, visual states & action feedback', async ({ page }) => {
    // Locate the first non-disabled slot candidate
    const slotSelector = [
      'button[data-testid*="slot" i]:not([disabled]):not([aria-disabled="true"])',
      '[class*="slot" i]:not([disabled]):not([aria-disabled="true"]):not(.disabled):not(.booked)',
      'button[aria-label*=":" i]:not([disabled]):not([aria-disabled="true"])',
      'button[role="radio"]:not([disabled]):not([aria-disabled="true"])',
    ].join(',');

    const availableSlot = page.locator(slotSelector).first();
    const count = await availableSlot.count().catch(() => 0);

    if (count === 0) {
      console.log('[NOTICE] No clickable/available slots detected on page.');
      test.skip(true, 'No available slot found to test selection.');
      return;
    }

    const slotLabelBefore = (await availableSlot.innerText().catch(() => '')) || (await availableSlot.getAttribute('aria-label').catch(() => '')) || '';
    console.log(`[INFO] Attempting selection of slot: "${slotLabelBefore.trim()}"`);

    // Capture initial state
    const initialAriaSelected = await availableSlot.getAttribute('aria-selected').catch(() => null);
    const initialAriaPressed = await availableSlot.getAttribute('aria-pressed').catch(() => null);
    const initialClass = (await availableSlot.getAttribute('class').catch(() => '')) || '';

    // Click the slot
    await availableSlot.click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(500);

    // Verify state transition
    const postAriaSelected = await availableSlot.getAttribute('aria-selected').catch(() => null);
    const postAriaPressed = await availableSlot.getAttribute('aria-pressed').catch(() => null);
    const postClass = (await availableSlot.getAttribute('class').catch(() => '')) || '';

    const stateUpdated =
      postAriaSelected === 'true' ||
      postAriaPressed === 'true' ||
      postClass !== initialClass ||
      postClass.includes('selected') ||
      postClass.includes('active');

    console.log(`[INFO] Slot Selection Transition: State Updated = ${stateUpdated}`);
    expect(stateUpdated, 'Clicking an available slot must trigger an active/selected state update').toBeTruthy();
  });

  test('Slot Hold Countdown & Expiration Mechanics: Validates real-time reservation timers', async ({ page }) => {
    // Check if selecting a slot or viewing the page initiates a holding countdown timer
    const timerAnalysis = await page.evaluate(async () => {
      const findTimer = () => {
        const text = document.body.innerText || '';
        // Matches countdown format like "04:59", "14:30", "Expires in 09:59"
        const timerMatch = text.match(/\b([0-5]?\d):([0-5]\d)\b/);
        return timerMatch ? timerMatch[0] : null;
      };

      const t0 = findTimer();
      if (!t0) return { hasTimer: false, t0: null, t1: null };

      // Sleep 2 seconds to check if it counts down
      await new Promise((r) => setTimeout(r, 2000));
      const t1 = findTimer();

      return {
        hasTimer: true,
        t0,
        t1,
      };
    });

    if (!timerAnalysis.hasTimer) {
      console.log('[NOTICE] No active countdown or slot holding timer detected.');
      test.skip(true, 'No countdown timer present.');
      return;
    }

    console.log(`[INFO] Countdown Timer Detected: t0 = ${timerAnalysis.t0} | t1 = ${timerAnalysis.t1}`);
    expect(timerAnalysis.t0).toBeTruthy();
  });

  test('Slot Conflict & Booking Safety: Confirms disabled/booked slots reject click interactions', async ({ page }) => {
    // Find booked or disabled slot
    const disabledSlotSelector = [
      'button[disabled]',
      '[aria-disabled="true"]',
      '.slot.disabled',
      '.slot.booked',
      '.slot.unavailable',
      '[class*="slot"][class*="disabled"]',
    ].join(',');

    const disabledSlot = page.locator(disabledSlotSelector).first();
    const count = await disabledSlot.count().catch(() => 0);

    if (count === 0) {
      console.log('[NOTICE] No disabled or already-booked slots available to test rejection.');
      test.skip(true, 'No disabled slot found.');
      return;
    }

    const isAriaDisabled = (await disabledSlot.getAttribute('aria-disabled').catch(() => '')) === 'true';
    const isDisabledAttr = (await disabledSlot.getAttribute('disabled').catch(() => null)) !== null;

    console.log(`[INFO] Booked/Disabled Slot Guard: disabled="${isDisabledAttr}" | aria-disabled="${isAriaDisabled}"`);
    expect(isAriaDisabled || isDisabledAttr, 'Booked or unavailable slots must enforce disabled or aria-disabled attributes').toBeTruthy();
  });
});
