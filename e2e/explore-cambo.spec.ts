import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const AUDIT_ROUTES = [
  '/en',
  '/km',
  '/en/explore',
  '/km/explore',
  '/en/explore?view=map',
  '/en/planner',
  '/km/planner',
  '/en/saved',
  '/en/stories',
  '/en/admin',
];

const VIEWPORTS = [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

test.describe('Explore Cambo bilingual web E2E', () => {
  test('redirects root to /en and switches cleanly between English and Khmer', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Discover Cambodia/i);

    const kmSwitch = page.locator('header').getByRole('link', { name: 'ខ្មែរ' });
    await expect(kmSwitch).toBeVisible();
    await kmSwitch.click();

    await expect(page).toHaveURL(/\/km$/);
    await expect(page.locator('[lang="km"]').first()).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('រុករកកម្ពុជា');

    expect(pageErrors).toEqual([]);
  });

  test('skip link works via keyboard navigation', async ({ page }) => {
    await page.goto('/en');
    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: /skip to main content/i });
    await expect(skipLink).toBeFocused();
    await skipLink.click();
    await expect(page).toHaveURL(/#main-content$/);
    await expect(page.locator('#main-content')).toBeVisible();
  });

  test('explore map view shows honest fallback when map tiles are unconfigured', async ({
    page,
  }) => {
    await page.goto('/en/explore?view=map');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // When NEXT_PUBLIC_MAP_STYLE_URL is blank, shows honest unconfigured notice or marker list.
    await expect(page.locator('#main-content')).toContainText(
      /Map tiles not configured|No matching destinations|Places on this map/i,
    );
  });

  test('planner and admin routes gate anonymous access with AuthPanel', async ({ page }) => {
    await page.goto('/en/planner');
    await expect(page.getByRole('tab', { name: /sign in/i })).toBeVisible();
    await page.getByRole('tab', { name: /create account/i }).click();
    await expect(page.getByLabel(/display name/i)).toBeVisible();

    await page.goto('/en/admin');
    await expect(page.getByRole('tab', { name: /sign in/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /import dataset/i })).toHaveCount(0);
  });

  test('invalid shared trip and missing place render safe not-found states', async ({ page }) => {
    const resShared = await page.goto('/en/shared/invalid-token-e2e');
    expect(resShared?.status()).toBeLessThan(500);
    await expect(page.locator('#main-content')).toBeVisible();

    const resPlace = await page.goto('/en/places/does-not-exist-e2e');
    expect(resPlace?.status()).toBeLessThan(500);
    await expect(page.locator('#main-content')).toBeVisible();
  });
});

test.describe('WCAG 2.2 AA & responsive overflow checks', () => {
  for (const route of AUDIT_ROUTES) {
    test(`axe-core passes WCAG 2.2 AA on ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'networkidle' });
      if (route.endsWith('/planner') || route.endsWith('/admin')) {
        await expect(page.getByRole('tablist').first()).toBeVisible();
      }
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();

      const summary = results.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.map((n) => n.target.join(' ')),
      }));
      expect(summary, `axe violations on ${route}`).toEqual([]);
    });
  }

  for (const route of ['/en', '/km', '/en/explore', '/km/explore', '/en/planner', '/km/planner']) {
    for (const vp of VIEWPORTS) {
      test(`no horizontal overflow on ${route} at ${vp.width}x${vp.height}`, async ({ page }) => {
        await page.setViewportSize(vp);
        await page.goto(route, { waitUntil: 'networkidle' });
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(
          overflow.scrollWidth,
          `Horizontal overflow on ${route} at ${vp.width}x${vp.height}`,
        ).toBeLessThanOrEqual(overflow.clientWidth);
      });
    }
  }
});
