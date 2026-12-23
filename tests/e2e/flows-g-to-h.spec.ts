import { test, expect } from '@playwright/test';
import { attachConsoleErrorGuard, resetBrowserStorage, switchDemoRole } from './helpers';

test.describe('NESTRA V3.1.0-beta.1 — Privacy & Persistence E2E Suites (G–H)', () => {
  test('FLOW G [@SECURITY]: Account A private draft is absent for Account B and intact when switching back to A', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    // Account A saves a private search draft
    await page.evaluate(() => {
      const key = 'nestra:draft:v1:usr-seeker-1:ws-personal:SEARCH:private-check';
      const now = new Date();
      const exp = new Date(now.getTime() + 86_400_000);
      window.localStorage.setItem(
        key,
        JSON.stringify({
          draftId: 'private-check',
          userId: 'usr-seeker-1',
          workspaceId: 'ws-personal',
          draftType: 'SEARCH',
          schemaVersion: 2,
          revision: 1,
          updatedAt: now.toISOString(),
          expiresAt: exp.toISOString(),
          payload: { city: 'TP.HCM', maxRent: 6000000 },
        })
      );
    });

    // Switch to Account B -> private-check MUST NOT appear in Draft Center UI
    await switchDemoRole(page, 'usr-owner-1');
    await page.goto('/hanh-trinh-thue');
    await expect(page.getByRole('heading', { name: /Hành trình thuê nhà|My Rental Journey/i })).toBeVisible();
    await expect(page.locator('body')).not.toContainText('private-check');

    // Switch back to Account A -> draft key remains intact in storage
    await switchDemoRole(page, 'usr-seeker-1');
    const intact = await page.evaluate(() =>
      Boolean(window.localStorage.getItem('nestra:draft:v1:usr-seeker-1:ws-personal:SEARCH:private-check'))
    );
    expect(intact).toBe(true);
    expect(errors).toEqual([]);
  });

  test('FLOW H [@PERSISTENCE]: Storage quota failure shows honest SESSION_ONLY status and Retry button without crashing', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.addInitScript(() => {
      const origSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key.startsWith('nestra:draft:v1:') && !(window as { __allowDraftWrites?: boolean }).__allowDraftWrites) {
          throw new DOMException('Quota exceeded', 'QuotaExceededError');
        }
        return origSetItem.call(this, key, value);
      };
    });

    await page.goto('/hanh-trinh-xem-phong');
    await expect(page.getByRole('heading', { name: /Hành trình xem nhiều phòng|Unified Multi-Stop/i })).toBeVisible();
    await page.getByRole('button', { name: /Tạo hành trình mới|New tour/i }).click();
    await page.getByPlaceholder(/Tên hành trình|Tour title/i).fill('Quota Simulation Draft B');

    await expect(page.getByRole('status')).toContainText(/SESSION_ONLY|phiên hiện tại/i);
    await expect(page.getByRole('button', { name: /Thử lại|Retry/i })).toBeVisible();

    // Recover storage -> Retry persists draft B cleanly to localStorage
    await page.evaluate(() => {
      (window as { __allowDraftWrites?: boolean }).__allowDraftWrites = true;
    });
    await page.getByRole('button', { name: /Thử lại|Retry/i }).click();
    await expect(page.getByRole('status')).toContainText(/Đã lưu bản nháp|Draft saved/i);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /Khôi phục nháp|Restore draft/i }).click();
    await expect(page.getByPlaceholder(/Tên hành trình|Tour title/i)).toHaveValue('Quota Simulation Draft B');
    expect(errors).toEqual([]);
  });
});
