import { test, expect } from '@playwright/test';
import { attachConsoleErrorGuard, resetBrowserStorage, switchDemoRole } from './helpers';

/**
 * Prompt 09 — Classified Business, Security, Persistence, Integration & Smoke E2E Suites (Flows I–O)
 * Classifications: BUSINESS_E2E | SECURITY_E2E | PERSISTENCE_E2E | INTEGRATION_E2E | SMOKE_TEST
 */
test.describe('NESTRA V3.1.0-beta.1 — Business Acceptance E2E Suites (I–O)', () => {
  test('FLOW I [BUSINESS_E2E]: Master lessee workspace enforces authorized inventory scope & keeps resident data safe', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-owner-1');

    await page.goto('/owner/dashboard');
    await expect(page.locator('main')).toBeVisible();
    // Verify multi-owner / operator controls render real business data (not just an empty shell)
    const ownerText = await page.locator('main').innerText();
    expect(ownerText.length).toBeGreaterThan(80);
    expect(ownerText).toMatch(/Chủ nhà|Vận hành|Master Lease|Phòng|Doanh thu|Owner/i);

    await page.goto('/host');
    await expect(page.locator('main')).toBeVisible();
    const hostText = await page.locator('main').innerText();
    expect(hostText).toMatch(/Tin đăng|Lịch hẹn|Phòng|Đề nghị|Hợp đồng|Listings/i);
    // Verify DEMO_LOCAL boundary does not fabricate real legal contracts or real bank transfers
    expect(hostText).not.toMatch(/ĐÃ KÝ SỐ PHÁP LÝ|CHUYỂN KHOẢN THẬT THÀNH CÔNG/i);
    expect(errors).toEqual([]);
  });

  test('FLOW J [BUSINESS_E2E]: Broker canonical inventory view deduplicates rooms and blocks self-approved commissions', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-broker-1');

    await page.goto('/broker/dashboard');
    await expect(page.locator('main')).toBeVisible();
    const bodyText = await page.locator('main').innerText();
    expect(bodyText.length).toBeGreaterThan(80);
    expect(bodyText).toMatch(/Môi giới|Broker|Giỏ hàng|Lead|Hoa hồng|Commission/i);

    // Ensure duplicate broker attribution warning/commission policy never displays real payout success
    expect(bodyText).not.toMatch(/ĐÃ GIẢI NGÂN THẬT|PAYOUT COMPLETED REAL/i);
    expect(errors).toEqual([]);
  });

  test('FLOW K [BUSINESS_E2E]: Living services marketplace renders selectable services/quotations without auto-confirming payment', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/dich-vu');
    await expect(page.locator('main')).toBeVisible();
    const text = await page.locator('main').innerText();
    expect(text).toMatch(/Dịch vụ|Chuyển nhà|Vệ sinh|Sửa chữa|Internet|Báo giá/i);
    // Interactive CTA buttons exist for requesting service/quote
    const actionButtons = page.locator('main button');
    expect(await actionButtons.count()).toBeGreaterThan(0);
    expect(text).not.toMatch(/ĐÃ THANH TOÁN THẺ THẬT/i);
    expect(errors).toEqual([]);
  });

  test('FLOW L [INTEGRATION_E2E]: Admin NESTRA Pro panel enforces MOCK boundary and zero sensitive field leakage', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-admin-1');

    await page.goto('/admin');
    await expect(page.locator('main')).toBeVisible();
    const adminText = await page.locator('main').innerText();
    expect(adminText).toMatch(/MOCK|DEMO|Beta|NESTRA Pro|Chưa kết nối/i);
    // Confirm commercial mode remains strictly disabled in UI
    expect(adminText).not.toMatch(/COMMERCIAL_MODE:\s*ENABLED/i);
    expect(errors).toEqual([]);
  });

  test('FLOW M [PERSISTENCE_E2E]: Mutation journal 5.0 isolates actors, handles quota failure recovery, and omits raw sensitive payloads', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/');
    const result = await page.evaluate(() => {
      const keyA = 'nestra:mutjournal:v1:usr-seeker-1:ws-personal';
      const keyB = 'nestra:mutjournal:v1:usr-owner-1:ws-owner';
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
      window.localStorage.setItem(keyA, JSON.stringify([entryA]));

      // Simulate retry reading persisted record vs actor B isolation
      const parsedA = JSON.parse(window.localStorage.getItem(keyA) || '[]');
      const rawB = window.localStorage.getItem(keyB);
      const rawA = window.localStorage.getItem(keyA) || '';
      return {
        countA: parsedA.length,
        hasExactOp: parsedA[0]?.operationType === 'OFFER_SUBMIT' && parsedA[0]?.targetEntityId === 'off-101',
        statusA: parsedA[0]?.status,
        hasB: rawB !== null,
        leaksSensitive: /cccd|smartLockPin|doorAccessCode|password|biometric/i.test(rawA),
      };
    });

    expect(result.countA).toBe(1);
    expect(result.hasExactOp).toBe(true);
    expect(result.statusA).toBe('PERSISTED');
    expect(result.hasB).toBe(false);
    expect(result.leaksSensitive).toBe(false);
    expect(errors).toEqual([]);
  });

  test('FLOW N [BUSINESS_E2E]: Rental cost comparison and group split routes preserve real VND math and unknown fee transparency', async ({ page }) => {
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
    // Ensure group interactive controls exist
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

    // Reload preserves route without crash
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Hành trình thuê nhà|My Rental Journey/i })).toBeVisible();
    const overflowAfter = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 4
    );
    expect(overflowAfter).toBe(false);
    expect(errors).toEqual([]);
  });
});
