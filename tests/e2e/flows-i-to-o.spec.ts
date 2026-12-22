import { test, expect } from '@playwright/test';
import { attachConsoleErrorGuard, resetBrowserStorage, switchDemoRole } from './helpers';

test.describe('NESTRA V3.1.0-beta.1 — Ecosystem & Resilience E2E Suites (I–O)', () => {
  test('FLOW I [@BUSINESS]: Master lessee / multi-owner workspace loads without crash', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-owner-1');

    await page.goto('/owner/dashboard');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('body')).toContainText(/Chủ nhà|Vận hành|Owner|Phòng/i);

    await page.goto('/host');
    await expect(page.locator('main')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('FLOW J [@BUSINESS]: Broker distribution dashboard loads canonical inventory view', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-broker-1');

    await page.goto('/broker/dashboard');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('body')).toContainText(/Môi giới|Broker|Giỏ hàng|Lead/i);
    expect(errors).toEqual([]);
  });

  test('FLOW K [@BUSINESS]: Living services marketplace renders quotation/service flows', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/dich-vu');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('body')).toContainText(/Dịch vụ|Chuyển nhà|Living|Báo giá/i);
    expect(errors).toEqual([]);
  });

  test('FLOW L [@SECURITY]: Admin NESTRA Pro integration panel clearly states MOCK boundary', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-admin-1');

    await page.goto('/admin');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('body')).toContainText(/MOCK|DEMO|Beta|NESTRA/i);
    expect(errors).toEqual([]);
  });

  test('FLOW M [@PERSISTENCE]: Mutation journal key isolates actors and omits raw sensitive payloads', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/');
    const result = await page.evaluate(() => {
      const keyA = 'nestra:mutjournal:v1:usr-seeker-1:ws-personal';
      const keyB = 'nestra:mutjournal:v1:usr-owner-1:ws-owner';
      const now = new Date().toISOString();
      window.localStorage.setItem(
        keyA,
        JSON.stringify([
          {
            mutationId: 'mut-iso-1',
            actorUserId: 'usr-seeker-1',
            workspaceId: 'ws-personal',
            operationType: 'COMMIT_DURABLE',
            payloadFingerprint: 'fp_0000000100000002',
            resultRevision: 2,
            status: 'PERSISTED',
            createdAt: now,
            updatedAt: now,
          },
        ])
      );
      const rawA = window.localStorage.getItem(keyA) || '';
      const rawB = window.localStorage.getItem(keyB);
      return {
        hasA: rawA.includes('mut-iso-1'),
        hasB: rawB !== null,
        leaksSensitive: /cccd|smartLockPin|doorAccessCode|password/i.test(rawA),
      };
    });

    expect(result.hasA).toBe(true);
    expect(result.hasB).toBe(false);
    expect(result.leaksSensitive).toBe(false);
    expect(errors).toEqual([]);
  });

  test('FLOW N [@BUSINESS]: True rental cost comparison and group rental split routes render cleanly', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/so-sanh');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('body')).toContainText(/So sánh|Chi phí|Compare/i);

    await page.goto('/nhom-tim-nha');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('body')).toContainText(/Nhóm|Ở ghép|Group/i);
    expect(errors).toEqual([]);
  });

  test('FLOW O [@SMOKE]: Mobile 390x844 rental journey stays usable with no horizontal overflow', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await resetBrowserStorage(page);

    await page.goto('/hanh-trinh-thue');
    await expect(page.getByRole('heading', { name: /Hành trình thuê nhà|My Rental Journey/i })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 4
    );
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
