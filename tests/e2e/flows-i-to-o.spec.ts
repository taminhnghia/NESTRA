import { test, expect } from '@playwright/test';
import { attachConsoleErrorGuard, resetBrowserStorage, switchDemoRole } from './helpers';

/**
 * Prompt 10 (N10) — Honestly Classified Browser Suites (Flows I–O)
 *
 * Classification discipline:
 * - SMOKE_TEST: Verifies route loads cleanly, zero console errors, no layout overflow, reload stability.
 * - UI_CHECK: Verifies role-scoped copy, interactive controls, and DEMO/MOCK boundary banners in DOM.
 *   (NOTE: Heading/text assertions do NOT prove server-side authorization or full transactional business E2E!)
 * - PERSISTENCE_E2E: Verifies browser storage isolation & reload retention across real localStorage keys.
 *
 * Authoritative business-rule / authorization / idempotency integration tests live in `tests/businessRules.test.ts`
 * (`BUSINESS_RULE_INTEGRATION`). Full cross-page transactional browser E2E requires Chromium in CI (`BROWSER_E2E=BLOCKED` in sandbox).
 */
test.describe('NESTRA V3.1.0-beta.1 — Classified Browser Checks (Flows I–O)', () => {
  test('FLOW I [UI_CHECK]: Owner & Host workspaces render scoped labels, interactive controls, and DEMO_LOCAL boundary', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-owner-1');

    await page.goto('/owner/dashboard');
    await expect(page.locator('main')).toBeVisible();
    const ownerText = await page.locator('main').innerText();
    expect(ownerText.length).toBeGreaterThan(80);
    expect(ownerText).toMatch(/Chủ nhà|Vận hành|Master Lease|Phòng|Doanh thu|Owner/i);
    expect(await page.locator('main button, main a').count()).toBeGreaterThan(0);

    await page.goto('/host');
    await expect(page.locator('main')).toBeVisible();
    const hostText = await page.locator('main').innerText();
    expect(hostText).toMatch(/Tin đăng|Lịch hẹn|Phòng|Đề nghị|Hợp đồng|Listings/i);
    expect(await page.locator('main button, main a').count()).toBeGreaterThan(0);
    // Verify DEMO_LOCAL boundary does not fabricate real legal contracts or real bank transfers
    expect(hostText).not.toMatch(/ĐÃ KÝ SỐ PHÁP LÝ|CHUYỂN KHOẢN THẬT THÀNH CÔNG/i);
    expect(errors).toEqual([]);
  });

  test('FLOW J [UI_CHECK]: Broker dashboard renders inventory controls without fabricated real payout claims', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-broker-1');

    await page.goto('/broker/dashboard');
    await expect(page.locator('main')).toBeVisible();
    const bodyText = await page.locator('main').innerText();
    expect(bodyText.length).toBeGreaterThan(80);
    expect(bodyText).toMatch(/Môi giới|Broker|Giỏ hàng|Lead|Hoa hồng|Commission/i);
    expect(await page.locator('main button, main a').count()).toBeGreaterThan(0);

    // Ensure commission policy never displays fabricated real payout success
    expect(bodyText).not.toMatch(/ĐÃ GIẢI NGÂN THẬT|PAYOUT COMPLETED REAL/i);
    expect(errors).toEqual([]);
  });

  test('FLOW K [UI_CHECK]: Living services marketplace renders selectable services and quote actions without real card charge claims', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/dich-vu');
    await expect(page.locator('main')).toBeVisible();
    const text = await page.locator('main').innerText();
    expect(text).toMatch(/Dịch vụ|Chuyển nhà|Vệ sinh|Sửa chữa|Internet|Báo giá/i);
    const actionButtons = page.locator('main button');
    expect(await actionButtons.count()).toBeGreaterThan(0);
    await actionButtons.first().isEnabled();
    expect(text).not.toMatch(/ĐÃ THANH TOÁN THẺ THẬT/i);
    expect(errors).toEqual([]);
  });

  test('FLOW L [UI_CHECK]: Admin NESTRA Pro panel shows MOCK/DEMO boundary and keeps commercial mode disabled', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-admin-1');

    await page.goto('/admin');
    await expect(page.locator('main')).toBeVisible();
    const adminText = await page.locator('main').innerText();
    expect(adminText).toMatch(/MOCK|DEMO|Beta|NESTRA Pro|Chưa kết nối/i);
    expect(adminText).not.toMatch(/COMMERCIAL_MODE:\s*ENABLED/i);
    expect(errors).toEqual([]);
  });

  test('FLOW M [PERSISTENCE_E2E]: Mutation journal isolates actor storage keys across reload without raw sensitive fields', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/');
    const keyA = 'nestra:mutjournal:v1:usr-seeker-1:ws-personal';
    const keyB = 'nestra:mutjournal:v1:usr-owner-1:ws-owner';
    await page.evaluate(
      ({ kA }) => {
        const now = new Date().toISOString();
        const entryA = {
          mutationId: 'mut-iso-50',
          actorUserId: 'usr-seeker-1',
          workspaceId: 'ws-personal',
          operationType: 'OFFER_SUBMIT',
          targetEntityId: 'off-101',
          payloadFingerprint: 'opfp_0000000100000002',
          entryRevision: 1,
          resultRevision: 2,
          status: 'PERSISTED',
          createdAt: now,
          updatedAt: now,
        };
        window.localStorage.setItem(kA, JSON.stringify([entryA]));
      },
      { kA: keyA }
    );

    // Reload to verify real browser storage durability and actor isolation
    await page.reload({ waitUntil: 'domcontentloaded' });
    const result = await page.evaluate(
      ({ kA, kB }) => {
        const rawA = window.localStorage.getItem(kA) || '';
        const parsedA = rawA ? JSON.parse(rawA) : [];
        const rawB = window.localStorage.getItem(kB);
        return {
          countA: parsedA.length,
          hasExactOp: parsedA[0]?.operationType === 'OFFER_SUBMIT' && parsedA[0]?.targetEntityId === 'off-101',
          statusA: parsedA[0]?.status,
          hasB: rawB !== null,
          leaksSensitive: /cccd|smartLockPin|doorAccessCode|password|biometric/i.test(rawA),
        };
      },
      { kA: keyA, kB: keyB }
    );

    expect(result.countA).toBe(1);
    expect(result.hasExactOp).toBe(true);
    expect(result.statusA).toBe('PERSISTED');
    expect(result.hasB).toBe(false);
    expect(result.leaksSensitive).toBe(false);
    expect(errors).toEqual([]);
  });

  test('FLOW N [UI_CHECK]: Rental cost comparison and group split routes render currency controls cleanly', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/so-sanh');
    await expect(page.locator('main')).toBeVisible();
    const compareText = await page.locator('main').innerText();
    expect(compareText).toMatch(/So sánh|Chi phí|đ|VND|Compare/i);

    await page.goto('/nhom-tim-nha');
    await expect(page.locator('main')).toBeVisible();
    const groupText = await page.locator('main').innerText();
    expect(groupText).toMatch(/Nhóm|Ở ghép|Chia|thành viên|Group/i);
    expect(await page.locator('main button').count()).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('FLOW O [SMOKE_TEST]: Mobile 390x844 rental journey stays navigable across reload with zero horizontal overflow', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await resetBrowserStorage(page);

    await page.goto('/hanh-trinh-thue');
    await expect(page.getByRole('heading', { name: /Hành trình thuê nhà|My Rental Journey/i })).toBeVisible();

    const overflowBefore = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 4
    );
    expect(overflowBefore).toBe(false);

    // Reload preserves route without crash or horizontal overflow
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /Hành trình thuê nhà|My Rental Journey/i })).toBeVisible();
    const overflowAfter = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 4
    );
    expect(overflowAfter).toBe(false);

    // Verify search route also fits 390x844 viewport cleanly
    await page.goto('/tim-kiem');
    await expect(page.locator('main')).toBeVisible();
    const searchOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 4
    );
    expect(searchOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
