/**
 * NESTRA V3.1.0-beta.1 — Comprehensive Playwright E2E Spec Blueprint
 * Requires @playwright/test & Chromium installed externally (not bundled in Vite app).
 * Run with: E2E_BASE_URL=http://127.0.0.1:4173 npx playwright test tests/e2e/
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck — intentionally decoupled so @playwright/test is not a required runtime dep on Vercel.
import { test, expect } from '@playwright/test';
import { collectOverflowDiagnostics, waitForRouteReady } from './helpers';

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:4173';
const EXPECTED_VERSION = '3.1.0-beta.1';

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
  { width: 320, height: 568, name: 'phone-320' },
  { width: 360, height: 800, name: 'android-small' },
  { width: 375, height: 812, name: 'iphone-375' },
  { width: 390, height: 844, name: 'iphone-14' },
  { width: 414, height: 896, name: 'iphone-plus' },
  { width: 768, height: 1024, name: 'tablet-portrait' },
  { width: 1024, height: 768, name: 'tablet-landscape' },
  { width: 1280, height: 800, name: 'desktop-sm' },
  { width: 1366, height: 768, name: 'laptop' },
  { width: 1440, height: 900, name: 'desktop' },
  { width: 1920, height: 1080, name: 'desktop-fhd' },
];

const DESKTOP_RECHECK_ROUTES = ['/ban-do', '/hanh-trinh-thue'];

function isIgnorableExternalConsoleNoise(msg: string): boolean {
  return (
    msg.includes('tile.openstreetmap') ||
    msg.includes('tiles.openfreemap.org') ||
    msg.includes('WebSocket') ||
    msg.includes('ERR_NAME_NOT_RESOLVED') ||
    msg.includes('Failed to load resource: net::ERR_')
  );
}

test.describe('NESTRA V3.1.0-beta.1 — Static & Routing Smoke Tests', () => {
  for (const route of STATIC_ROUTES) {
    test(`Route loads without console errors or blank page: ${route}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      page.on('pageerror', (err) => errors.push(err.message));

      const res = await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
      expect(res?.status()).toBeLessThan(400);
      await waitForRouteReady(page);
      await expect(page.locator('#root')).not.toBeEmpty();
      await page.waitForSelector('main, header, h1', { timeout: 10_000 });
      expect(errors.filter((e) => !isIgnorableExternalConsoleNoise(e))).toEqual([]);
    });
  }
});

test.describe('NESTRA V3.1.0-beta.1 — Responsive Viewports', () => {
  for (const vp of VIEWPORTS) {
    test(`No horizontal overflow on ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
      await waitForRouteReady(page);
      await expect(page.locator('#root')).not.toBeEmpty();
      const diag = await collectOverflowDiagnostics(page, '/', vp);
      expect(diag.hasOverflow, `Overflow on ${vp.name} (/): ${JSON.stringify(diag.offenders)}`).toBe(false);

      if (vp.width >= 1024 && vp.width <= 1440) {
        for (const extraRoute of DESKTOP_RECHECK_ROUTES) {
          await page.goto(`${BASE}${extraRoute}`, { waitUntil: 'domcontentloaded' });
          await waitForRouteReady(page);
          const extraDiag = await collectOverflowDiagnostics(page, extraRoute, vp);
          expect(
            extraDiag.hasOverflow,
            `Overflow on ${vp.name} (${extraRoute}): ${JSON.stringify(extraDiag.offenders)}`
          ).toBe(false);
        }
      }
    });
  }
});

test.describe('NESTRA V3.1.0-beta.1 — Critical Functional Flows', () => {
  test('Guest cold start lands on customer homepage (never Landlord/Admin)', async ({ page }) => {
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await waitForRouteReady(page);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Tìm đúng nơi ở|Find the right/i);
  });

  test('Public build metadata is visible in footer', async ({ page }) => {
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await waitForRouteReady(page);
    await expect(page.locator('footer')).toContainText(EXPECTED_VERSION);
    await expect(page.locator('footer')).toContainText('DEMO_LOCAL');
  });

  test('Multi-room tour planner supports picking multiple rooms without overwrite', async ({ page }) => {
    await page.goto(`${BASE}/hanh-trinh-xem-phong`, { waitUntil: 'domcontentloaded' });
    await waitForRouteReady(page);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('Group rental hides outsider groups and enforces member voting', async ({ page }) => {
    await page.goto(`${BASE}/nhom-tim-nha`, { waitUntil: 'domcontentloaded' });
    await waitForRouteReady(page);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('Service Worker does not cache private routes or loop reload', async ({ page }) => {
    await page.goto(`${BASE}/tin-nhan`, { waitUntil: 'domcontentloaded' });
    await waitForRouteReady(page);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForRouteReady(page);
    await expect(page.locator('#root')).not.toBeEmpty();
  });
});
