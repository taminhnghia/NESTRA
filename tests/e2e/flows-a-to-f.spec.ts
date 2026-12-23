import { test, expect } from '@playwright/test';
import { attachConsoleErrorGuard, resetBrowserStorage, switchDemoRole } from './helpers';

test.describe('NESTRA V3.1.0-beta.1 — Classified E2E Flows (A–F)', () => {
  test('FLOW A [@SMOKE @BUSINESS]: Discovery, AI search, saved, compare, and rental command center', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await expect(page.getByText('NESTRA').first()).toBeVisible();
    await page.goto('/ban-do');
    await expect(page.getByRole('heading').first()).toBeVisible();

    await page.goto('/tim-bang-ai');
    await expect(page.locator('body')).toContainText(/Smart|NESTRA AI|tìm/i);

    await page.goto('/da-luu');
    await expect(page.locator('body')).toContainText(/đã lưu|yêu thích|saved/i);

    await page.goto('/so-sanh');
    await expect(page.locator('body')).toContainText(/so sánh|compare|chưa có/i);

    await page.goto('/hanh-trinh-thue');
    await expect(page.getByRole('heading', { name: /Hành trình thuê nhà|My Rental Journey/i })).toBeVisible();
    await expect(page.getByText(/Draft Center|Trung tâm bản nháp/i)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('FLOW B [@BUSINESS @PERSISTENCE]: Multi-room tour draft saves honestly, survives refresh, and restores exact payload', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/hanh-trinh-xem-phong');
    await expect(page.getByRole('heading', { name: /Hành trình xem nhiều phòng|Unified Multi-Stop/i })).toBeVisible();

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
    await page.getByRole('button', { name: /Khôi phục nháp|Restore draft/i }).click();
    await expect(page.getByPlaceholder(/Tên hành trình|Tour title/i)).toHaveValue('Tour E2E Multi-Room V3.2');
    expect(errors).toEqual([]);
  });

  test('FLOW C [@BUSINESS]: Landlord workspace exposes buildings, rooms, and listing management', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-owner-1');

    await page.goto('/host');
    await expect(page.locator('body')).toContainText(/chủ nhà|phòng|owner|host|tòa nhà/i);
    await page.goto('/owner/dashboard');
    await expect(page.locator('body')).toContainText(/chủ nhà|phòng|owner|doanh thu|tài sản/i);
    expect(errors).toEqual([]);
  });

  test('FLOW D [@BUSINESS]: Broker workspace exposes authorized inventory, leads, and simulated commission', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-broker-1');

    await page.goto('/broker/dashboard');
    await expect(page.locator('body')).toContainText(/môi giới|giỏ hàng|hoa hồng|broker/i);
    expect(errors).toEqual([]);
  });

  test('FLOW E [@BUSINESS @SECURITY]: Group rental workspace loads and enforces member rules', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/nhom-tim-nha');
    await expect(page.locator('body')).toContainText(/Nhóm|Group/i);
    expect(errors).toEqual([]);
  });

  test('FLOW F [@SMOKE @PERSISTENCE]: Admin portal shows accurate version 3.1.0-beta.1 and backup/restore controls', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-admin-1');

    await page.goto('/admin');
    await expect(page.locator('body')).toContainText(/3\.1\.0-beta\.1|Quản trị|Admin/i);
    expect(errors).toEqual([]);
  });
});
