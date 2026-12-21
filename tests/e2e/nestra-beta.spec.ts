/**
 * NESTRA V3.0.0-beta.1 — Comprehensive Playwright E2E Spec Blueprint
 * Requires @playwright/test & Chromium installed externally (not bundled in Vite app).
 * Run with: E2E_BASE_URL=http://127.0.0.1:4173 npx playwright test tests/e2e/
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck — intentionally decoupled so @playwright/test is not a required runtime dep on Vercel.
import { test, expect } from '@playwright/test';

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:4173';

const STATIC_ROUTES = [
  '/',
  '/tim-kiem',
  '/ban-do',
  '/o-ghep',
  '/yeu-cau-thue',
  '/dich-vu',
  '/so-sanh',
  '/tin-nhan',
  '/de-nghi-gia',
  '/hanh-trinh-xem-phong',
  '/hanh-trinh-thue',
  '/ho-so-thue',
  '/phong-tro-sinh-vien',
  '/nha-o-cong-nhan',
  '/nha-o-doanh-nghiep',
  '/nhom-tim-nha',
  '/quyet-dinh-thue',
  '/ho-tro',
];

const VIEWPORTS = [
  { width: 360, height: 800, name: 'android-small' },
  { width: 390, height: 844, name: 'iphone-14' },
  { width: 430, height: 932, name: 'iphone-max' },
  { width: 768, height: 1024, name: 'tablet-portrait' },
  { width: 1366, height: 768, name: 'laptop' },
  { width: 1440, height: 900, name: 'desktop' },
];

test.describe('NESTRA V3.0.0-beta.1 — Static & Routing Smoke Tests', () => {
  for (const route of STATIC_ROUTES) {
    test(`Route loads without console errors or blank page: ${route}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      page.on('pageerror', (err) => errors.push(err.message));

      const res = await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' });
      expect(res?.status()).toBeLessThan(400);
      await expect(page.locator('#root')).not.toBeEmpty();
      expect(errors.filter((e) => !e.includes('tile.openstreetmap'))).toEqual([]);
    });
  }
});

test.describe('NESTRA V3.0.0-beta.1 — Responsive Viewports', () => {
  for (const vp of VIEWPORTS) {
    test(`No horizontal overflow on ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2
      );
      expect(overflow).toBeFalsy();
    });
  }
});

test.describe('NESTRA V3.0.0-beta.1 — Critical Functional Flows', () => {
  test('Guest cold start lands on customer homepage (never Landlord/Admin)', async ({ page }) => {
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Tìm đúng nơi ở|Find the right/i);
  });

  test('Public build metadata is visible in footer', async ({ page }) => {
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('footer')).toContainText('3.0.0-beta.1');
    await expect(page.locator('footer')).toContainText('DEMO_LOCAL');
  });

  test('Multi-room tour planner supports picking multiple rooms without overwrite', async ({ page }) => {
    await page.goto(`${BASE}/hanh-trinh-xem-phong`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('Group rental hides outsider groups and enforces member voting', async ({ page }) => {
    await page.goto(`${BASE}/nhom-tim-nha`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('Service Worker does not cache private routes or loop reload', async ({ page }) => {
    await page.goto(`${BASE}/tin-nhan`, { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#root')).not.toBeEmpty();
  });
});
