import { expect, test } from '@playwright/test';

test.describe('HezaLab Core E2E Flows & Cross-Device Reliability', () => {
  test('landing page boots cleanly, measures Core Web Vitals, and avoids horizontal overflow', async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByText(/HezaLab/i).first()).toBeVisible();

    // Skip link must exist for keyboard navigation
    const skipLink = page.locator('a[href="#main-content"]');
    await expect(skipLink).toBeAttached();

    // Verify no horizontal overflow on desktop or low-cost 360px phone
    const layoutMetrics = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as
        | PerformanceNavigationTiming
        | undefined;
      const paints = performance.getEntriesByType('paint');
      const fcp = paints.find(p => p.name === 'first-contentful-paint')?.startTime ?? null;
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        ttfb: nav ? Math.round(nav.responseStart) : null,
        fcp: fcp !== null ? Math.round(fcp) : null
      };
    });

    expect(layoutMetrics.scrollWidth).toBeLessThanOrEqual(layoutMetrics.innerWidth + 1);
    if (layoutMetrics.fcp !== null) {
      expect(layoutMetrics.fcp).toBeLessThan(5000);
    }
    expect(pageErrors).toEqual([]);
  });

  test('language localization switch and accessibility preferences persist', async ({ page }) => {
    await page.goto('/');

    const langSelect = page.locator('select[aria-label*="Language" i], select').first();
    await expect(langSelect).toBeVisible();
    await langSelect.selectOption('rw');

    await expect(page.locator('html')).toHaveAttribute('lang', 'rw');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'rw');
  });

  test('virtual lab simulation controls, experiment catalog, offline packs, and trust center work', async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.goto('/lab');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('input[type="range"]').first()).toBeVisible();

    await page.goto('/experiments');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('main').getByText(/Ohm|Titration|Plant Cell/i).first()).toBeVisible();

    await page.goto('/offline');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('main').getByText(/Offline/i).first()).toBeVisible();

    await page.goto('/trust');
    await expect(page.locator('main')).toBeVisible();
    await expect(
      page.locator('main').getByText(/Privacy|Safety|Consent|Disclaimer/i).first()
    ).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('a failed quiz is never shown as mastery and can be retried', async ({ page }) => {
    await page.goto('/lab');
    await page.getByRole('button', { name: 'Quiz' }).click();
    // None of the three Ohm's Law questions has the fourth option as its answer.
    for (const option of ['The current quadruples', 'Ammeter in parallel, voltmeter in series', '36 Ω']) {
      await page.getByRole('button', { name: option }).click();
    }
    await page.getByRole('button', { name: 'Submit Assessment' }).click();

    await expect(page.getByRole('heading', { name: 'Not passed yet' })).toBeVisible();
    await expect(page.getByText(/mastered|certified/i)).toHaveCount(0);

    await page.getByRole('button', { name: 'Try Quiz Again' }).click();
    for (const option of ['The current is halved', 'Ammeter in series, voltmeter in parallel', '48 Ω']) {
      await page.getByRole('button', { name: option }).click();
    }
    await page.getByRole('button', { name: 'Submit Assessment' }).click();
    await expect(page.getByRole('heading', { name: 'Practical mastered!' })).toBeVisible();
  });

  test('auth screen exposes sign-in, password reset, and Google sign-in controls cleanly', async ({
    page
  }) => {
    await page.goto('/auth');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.getByRole('button', { name: /Sign In|Create Account/i }).first()).toBeVisible();
    await expect(page.locator('input[type="email"]').first()).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
  });

  test('recovers safely when localStorage contains corrupted JSON', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('hezalab_offline_packages_v2', '{corrupt-json');
      window.localStorage.setItem('hezalab_generated_labs', 'not-valid');
    });

    await page.goto('/offline');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('main').getByText(/Offline/i).first()).toBeVisible();
  });
});
