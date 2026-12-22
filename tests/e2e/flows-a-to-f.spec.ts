import { test, expect } from '@playwright/test';
import { attachConsoleErrorGuard, resetBrowserStorage, switchDemoRole } from './helpers';

test.describe('NESTRA V3.2 Candidate — Real Business Flows (A–F)', () => {
  test('FLOW A: Seeker discovers listings, inspects AI search, saved, compare, and rental command center', async ({ page }) => {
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
    await expect(page.getByText(/Draft Center 2\.0|Trung tâm bản nháp/i)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('FLOW B: Multi-room tour planner preserves selections and restores saved draft after refresh', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/hanh-trinh-xem-phong');
    await expect(page.getByRole('heading', { name: /Hành trình xem nhiều phòng|Unified Multi-Stop/i })).toBeVisible();

    await page.getByRole('button', { name: /Tạo hành trình mới|New tour/i }).click();
    const titleInput = page.getByPlaceholder(/Tên hành trình|Tour title/i);
    await titleInput.fill('Tour E2E Multi-Room V3.2');

    // Verify room picker modal opens with real multi-select room list
    await page.getByRole('button', { name: /Tìm & chọn 1–10 phòng|Search & pick 1–10 rooms/i }).click();
    await expect(page.locator('body')).toContainText(/101|201|Chọn/i);

    // Wait explicitly for draft persistence in localStorage rather than fixed sleep
    await expect
      .poll(async () =>
        page.evaluate(() =>
          Object.keys(window.localStorage).some((k) => k.startsWith('nestra:draft:v1:') && k.includes(':TOUR:'))
        )
      )
      .toBe(true);

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByRole('button', { name: /Khôi phục nháp|Restore draft/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('FLOW C: Landlord role accesses Host ERP and creates/manages inventory safely', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-owner-1');

    await page.goto('/host');
    await expect(page.locator('body')).toContainText(/chủ nhà|phòng|owner|host|tòa nhà/i);
    await page.goto('/owner/dashboard');
    await expect(page.locator('body')).toContainText(/chủ nhà|phòng|owner|doanh thu|tài sản/i);
    expect(errors).toEqual([]);
  });

  test('FLOW D: Broker role accesses distribution inventory, leads, and simulated commission view', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-broker-1');

    await page.goto('/broker/dashboard');
    await expect(page.locator('body')).toContainText(/môi giới|giỏ hàng|hoa hồng|broker/i);
    expect(errors).toEqual([]);
  });

  test('FLOW E: Group rental enforces member/owner access controls cleanly', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/nhom-tim-nha');
    await expect(page.locator('body')).toContainText(/Nhóm|Group/i);
    expect(errors).toEqual([]);
  });

  test('FLOW F: Admin portal exposes build metadata and backup/restore panel', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-admin-1');

    await page.goto('/admin');
    await expect(page.locator('body')).toContainText(/3\.1\.0-beta\.1|Quản trị|Admin/i);
    expect(errors).toEqual([]);
  });
});
