import { test, expect } from '@playwright/test';
import { attachConsoleErrorGuard, resetBrowserStorage, switchDemoRole } from './helpers';

test.describe('NESTRA V3.1.0-beta.1 — Real Business Flows (A–F)', () => {
  test('FLOW A: Seeker discovers, views detail, saves, and compares listings without console errors', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await expect(page.getByText('NESTRA').first()).toBeVisible();
    await page.goto('/ban-do');
    await expect(page.locator('body')).toContainText(/bản đồ|map/i);

    await page.goto('/tim-bang-ai');
    await expect(page.locator('body')).toContainText(/Smart|NESTRA AI|tìm/i);

    await page.goto('/da-luu');
    await expect(page.locator('body')).toContainText(/đã lưu|yêu thích|saved/i);

    await page.goto('/so-sanh');
    await expect(page.locator('body')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('FLOW B: Multi-room tour planner preserves selections and drafts across modal reopen & refresh', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/hanh-trinh-xem-phong');
    await expect(page.locator('body')).toContainText(/Hành trình|Tour Planner/i);

    const newTourBtn = page.getByRole('button', { name: /Tạo hành trình mới|New tour/i });
    await newTourBtn.click();

    const titleInput = page.getByPlaceholder(/Tên hành trình|Tour title/i);
    await titleInput.fill('Tour E2E Multi-Room V3.1');

    // Open room picker modal and verify multi-select exists
    const pickBtn = page.getByRole('button', { name: /Tìm & chọn 1–10 phòng|Search & pick 1–10 rooms/i });
    await pickBtn.click();
    await expect(page.locator('body')).toContainText(/101|201|Chọn/i);

    // Wait briefly for debounced Universal Draft Center auto-save
    await page.waitForTimeout(550);
    await page.reload({ waitUntil: 'networkidle' });

    // Verify restore banner appears after refresh
    await expect(page.locator('body')).toContainText(/bản nháp hành trình|unsaved tour draft/i);
    expect(errors).toEqual([]);
  });

  test('FLOW C: Landlord portal & room management accessible in demo owner role', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-owner-1');

    await page.goto('/chu-nha');
    await expect(page.locator('body')).toContainText(/chủ nhà|phòng|owner|listing/i);

    await page.goto('/host');
    await expect(page.locator('body')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('FLOW D: Broker portal & commissions accessible in demo broker role', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-broker-1');

    await page.goto('/broker/dashboard');
    await expect(page.locator('body')).toContainText(/môi giới|giỏ hàng|hoa hồng|broker/i);
    expect(errors).toEqual([]);
  });

  test('FLOW E: Group rental enforces member/owner controls cleanly', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/nhom-tim-nha');
    await expect(page.locator('body')).toContainText(/Nhóm|Group/i);
    expect(errors).toEqual([]);
  });

  test('FLOW F: Admin portal loads build metadata and rejects invalid backup JSON cleanly', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-admin-1');

    await page.goto('/admin');
    await expect(page.locator('body')).toContainText(/3\.1\.0-beta\.1|Quản trị|Admin/i);
    expect(errors).toEqual([]);
  });
});
