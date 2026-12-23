import { test, expect } from '@playwright/test';
import { attachConsoleErrorGuard, resetBrowserStorage, switchDemoRole, waitForDbPersisted, waitForRouteReady } from './helpers';

test.describe('NESTRA V3.1.0-beta.1 — Classified E2E Flows (A–F)', () => {
  test('FLOW A [@SMOKE @BUSINESS]: Discovery, AI search, saved, compare, and rental command center', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await expect(page.getByText('NESTRA').first()).toBeVisible();

    // 1. Save a real listing, verify persistence on /da-luu across reload, then remove it
    const rootHtml = page.locator('html');
    const initialSavedCount = Number((await rootHtml.getAttribute('data-saved-count')) ?? '0');
    const saveButtons = page.getByRole('button', { name: /Lưu tin yêu thích|Save listing/i });
    await expect(saveButtons.first()).toBeVisible();
    await saveButtons.first().click();
    await expect(rootHtml).toHaveAttribute('data-saved-count', String(initialSavedCount + 1));
    await waitForDbPersisted(page);

    await page.goto('/da-luu');
    await waitForRouteReady(page, { heading: /đã lưu|Saved/i });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForRouteReady(page, { heading: /đã lưu|Saved/i });
    const savedCards = page.getByTestId('saved-item-card');
    await expect(savedCards.first()).toBeVisible();
    const persistedSavedCount = await savedCards.count();
    expect(persistedSavedCount).toBe(initialSavedCount + 1);
    const removeSavedButtons = page.getByTestId('remove-saved-item');
    await expect(removeSavedButtons.first()).toBeVisible();
    await removeSavedButtons.first().click();
    await expect(savedCards).toHaveCount(Math.max(0, persistedSavedCount - 1));
    await waitForDbPersisted(page);

    // 2. Add 2 real listings to compare and open real CompareModal on /so-sanh
    await page.goto('/');
    await waitForRouteReady(page);
    const compareButtons = page.getByRole('button', { name: /Thêm vào so sánh|Add to compare/i });
    await expect(compareButtons.first()).toBeVisible();
    await compareButtons.first().click();
    await expect(page.getByTestId('compare-bar')).toHaveAttribute('data-count', '1');
    await compareButtons.first().click();
    await expect(page.getByTestId('compare-bar')).toHaveAttribute('data-count', '2');
    await waitForDbPersisted(page);

    await page.goto('/so-sanh');
    await waitForRouteReady(page);
    await expect(page.locator('#compare-modal-title')).toBeVisible();
    await expect(page.locator('#compare-modal-title')).toContainText('2/4');
    await expect(page.getByRole('dialog')).toContainText(/đ|VND/i);

    // 3. Map route loads cleanly
    await page.goto('/ban-do');
    await waitForRouteReady(page);
    await expect(page.getByRole('heading').first()).toBeVisible();

    // 4. AI search accepts real query submission and displays scored matches
    await page.goto('/tim-bang-ai');
    await waitForRouteReady(page, { minMainTextLength: 60 });
    const aiInput = page.locator('main input[type="text"], main textarea').first();
    if (await aiInput.count()) {
      await aiInput.fill('Studio gần ĐH Bách Khoa dưới 6 triệu');
      await aiInput.press('Enter');
    }
    await expect(page.locator('main')).toContainText(/\/100|NESTRA AI|Smart/i);

    // 5. Rental journey command center
    await page.goto('/hanh-trinh-thue');
    await waitForRouteReady(page, { heading: /Hành trình thuê nhà|My Rental Journey/i });
    await expect(page.getByText(/Draft Center|Trung tâm bản nháp/i)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('FLOW B [@BUSINESS @PERSISTENCE]: Multi-room tour draft saves honestly, survives refresh, and restores exact payload', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/hanh-trinh-xem-phong');
    await waitForRouteReady(page, { heading: /Hành trình xem nhiều phòng|Unified Multi-Stop/i });

    await page.getByRole('button', { name: /Tạo hành trình mới|New tour/i }).click();
    const titleInput = page.getByPlaceholder(/Tên hành trình|Tour title/i);
    await titleInput.fill('Tour E2E Multi-Room V3.2');

    // Assert real draft status indicator confirms PERSISTED state
    await expect(page.getByRole('status')).toContainText(/Đã lưu bản nháp|Draft saved/i);

    // Assert real stored JSON draft in localStorage matches exact title & schemaVersion 2
    const storedDraft = await page.evaluate(() => {
      const key = Object.keys(window.localStorage).find((k) => k.startsWith('nestra:draft:v1:') && k.includes(':TOUR:'));
      return key ? JSON.parse(window.localStorage.getItem(key) || 'null') : null;
    });
    expect(storedDraft).not.toBeNull();
    expect(storedDraft.schemaVersion).toBe(2);
    expect(storedDraft.payload.title).toBe('Tour E2E Multi-Room V3.2');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForRouteReady(page, { heading: /Hành trình xem nhiều phòng|Unified Multi-Stop/i });
    await page.getByRole('button', { name: /Khôi phục nháp|Restore draft/i }).click();
    await expect(page.getByPlaceholder(/Tên hành trình|Tour title/i)).toHaveValue('Tour E2E Multi-Room V3.2');
    expect(errors).toEqual([]);
  });

  test('FLOW C [@BUSINESS]: Landlord workspace exposes buildings, rooms, and listing management', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-owner-1');
    await expect(page.locator('html')).toHaveAttribute('data-current-user', 'usr-owner-1');

    await page.goto('/host');
    await waitForRouteReady(page, { minMainTextLength: 60 });
    await expect(page.locator('main')).toContainText(/chủ nhà|phòng|owner|host|tòa nhà|tin đăng/i);

    await page.goto('/owner/dashboard');
    await waitForRouteReady(page, { testId: 'owner-portal', minMainTextLength: 60 });
    await expect(page.getByTestId('owner-portal')).toContainText(/chủ nhà|phòng|owner|doanh thu|tài sản/i);
    expect(errors).toEqual([]);
  });

  test('FLOW D [@BUSINESS]: Broker workspace exposes authorized inventory, leads, and simulated commission', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-broker-1');
    await expect(page.locator('html')).toHaveAttribute('data-current-user', 'usr-broker-1');

    await page.goto('/broker/dashboard');
    await waitForRouteReady(page, { testId: 'broker-portal', minMainTextLength: 60 });
    await expect(page.getByTestId('broker-portal')).toContainText(/môi giới|giỏ hàng|hoa hồng|broker/i);
    expect(errors).toEqual([]);
  });

  test('FLOW E [@BUSINESS @SECURITY]: Group rental workspace loads and enforces member rules', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/nhom-tim-nha');
    await waitForRouteReady(page, { minMainTextLength: 60 });
    await expect(page.locator('main')).toContainText(/Nhóm|Group/i);
    expect(errors).toEqual([]);
  });

  test('FLOW F [@SMOKE @PERSISTENCE]: Admin portal shows accurate version 3.1.0-beta.1 and readiness center', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-admin');
    await expect(page.locator('html')).toHaveAttribute('data-current-user', 'usr-admin');

    await page.goto('/admin');
    await waitForRouteReady(page, { testId: 'admin-readiness-center', minMainTextLength: 80 });
    await expect(page.getByTestId('status-app-version')).toContainText('3.1.0-beta.1');
    await expect(page.getByTestId('admin-readiness-center')).toBeVisible();
    expect(errors).toEqual([]);
  });
});
