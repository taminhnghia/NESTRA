import { test, expect } from '@playwright/test';
import { attachConsoleErrorGuard, resetBrowserStorage, switchDemoRole } from './helpers';

test.describe('NESTRA V3.2–V3.4 — Privacy & Persistence E2E Suites (G–H)', () => {
  test('FLOW G [@SECURITY_E2E]: Switching demo accounts isolates saved/draft views cleanly', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    // Seed a user-scoped draft for usr-seeker-1 directly in localStorage
    await page.evaluate(() => {
      const key = 'nestra:draft:v1:usr-seeker-1:ws-personal:SEARCH:active';
      const now = new Date();
      const exp = new Date(now.getTime() + 86_400_000);
      window.localStorage.setItem(
        key,
        JSON.stringify({
          draftId: 'active',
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

    await switchDemoRole(page, 'usr-owner-1');
    await page.goto('/hanh-trinh-thue');
    await expect(page.getByRole('heading', { name: /Hành trình thuê nhà|My Rental Journey/i })).toBeVisible();
    // Owner MUST NOT see seeker's private search draft ID/count leaked on the page
    await expect(page.locator('body')).not.toContainText('usr-seeker-1');
    expect(errors).toEqual([]);
  });

  test('FLOW H [@PERSISTENCE_E2E]: Storage quota failure degrades cleanly to SESSION_ONLY without crashing', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.addInitScript(() => {
      const origSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key.startsWith('nestra:draft:v1:')) {
          const err = new DOMException('Quota exceeded', 'QuotaExceededError');
          throw err;
        }
        return origSetItem.call(this, key, value);
      };
    });

    await page.goto('/hanh-trinh-xem-phong');
    await expect(page.getByRole('heading', { name: /Hành trình xem nhiều phòng|Unified Multi-Stop/i })).toBeVisible();
    await page.getByRole('button', { name: /Tạo hành trình mới|New tour/i }).click();
    await page.getByPlaceholder(/Tên hành trình|Tour title/i).fill('Quota Simulation Draft');
    // App must remain responsive and free of unhandled runtime exceptions
    await expect(page.getByPlaceholder(/Tên hành trình|Tour title/i)).toHaveValue('Quota Simulation Draft');
    expect(errors).toEqual([]);
  });
});
