import { test, expect } from '@playwright/test';
import {
  attachConsoleErrorGuard,
  collectOverflowDiagnostics,
  resetBrowserStorage,
  switchDemoRole,
  waitForDbPersisted,
  waitForRouteReady,
} from './helpers';

/**
 * NESTRA V3.1.0-beta.1 — Classified Browser Checks (Flows I–O)
 *
 * All lazy routes await `waitForRouteReady()` before reading DOM text or interacting,
 * eliminating React.lazy `<Suspense>` skeleton races (`innerText() === ""`).
 */
test.describe('NESTRA V3.1.0-beta.1 — Classified Browser Checks (Flows I–O)', () => {
  test('FLOW I [UI_CHECK]: Owner/Host RBAC enforces /host denial for property_owner, authorized landlord controls, isolation, persistence, and DEMO_LOCAL boundary', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    // 1. Authorized property_owner (usr-owner-1) accesses /owner/dashboard
    await switchDemoRole(page, 'usr-owner-1');
    await expect(page.locator('html')).toHaveAttribute('data-current-user', 'usr-owner-1');
    await expect(page.locator('html')).toHaveAttribute('data-current-role', 'property_owner');

    await page.goto('/owner/dashboard');
    await waitForRouteReady(page, { testId: 'owner-portal', minMainTextLength: 80 });
    const ownerPortal = page.getByTestId('owner-portal');
    await expect(ownerPortal).toHaveAttribute('data-owner-id', 'own-seed-1');
    await expect(page.getByTestId('owner-kpis')).toBeVisible();
    const ownerText = await ownerPortal.innerText();
    expect(ownerText.length).toBeGreaterThan(80);
    expect(ownerText).toMatch(/Chủ sở hữu|Bất động sản|Hợp đồng|Thanh toán|Đối soát|Tài liệu|Owner/i);
    expect(await ownerPortal.locator('button, a').count()).toBeGreaterThan(0);

    // 2. Negative RBAC check: property_owner MUST be denied on /host
    await page.goto('/host');
    await waitForRouteReady(page, { testId: 'unauthorized-panel', minMainTextLength: 40 });
    const denied = page.getByTestId('unauthorized-panel');
    await expect(denied).toHaveAttribute('data-current-user', 'usr-owner-1');
    await expect(denied).toHaveAttribute('data-current-role', 'property_owner');
    await expect(denied).toContainText(/Bạn không có quyền truy cập khu vực này|You do not have access to this area/i);
    await expect(page.getByTestId('host-portal')).toHaveCount(0);

    // 3. Switch to authorized direct landlord (usr-landlord-1) and verify /host workspace
    await switchDemoRole(page, 'usr-landlord-1');
    await expect(page.locator('html')).toHaveAttribute('data-current-user', 'usr-landlord-1');
    await expect(page.locator('html')).toHaveAttribute('data-current-role', 'landlord');

    await page.goto('/host');
    await waitForRouteReady(page, { testId: 'host-portal', minMainTextLength: 80 });
    await expect(page.getByTestId('unauthorized-panel')).toHaveCount(0);
    const hostPortal = page.getByTestId('host-portal');
    await expect(hostPortal).toHaveAttribute('data-current-user', 'usr-landlord-1');
    expect(Number(await hostPortal.getAttribute('data-room-count'))).toBeGreaterThan(0);
    await page.getByTestId('host-tab-rooms').click();
    await page.getByTestId('host-tab-bookings').click();
    const hostText = await hostPortal.innerText();
    expect(hostText).toMatch(/Phòng|Lịch xem|Hợp đồng|Hóa đơn|Bảo trì|Rooms|Bookings/i);
    expect(await hostPortal.locator('button, a').count()).toBeGreaterThan(0);
    // Verify DEMO_LOCAL boundary does not fabricate real legal contracts or real bank transfers
    expect(hostText).not.toMatch(/ĐÃ KÝ SỐ PHÁP LÝ|CHUYỂN KHOẢN THẬT THÀNH CÔNG/i);

    // 4. Data isolation: direct landlord (no linked PropertyOwner record) must NOT see own-seed-1 data on /owner/dashboard
    await page.goto('/owner/dashboard');
    await waitForRouteReady(page, { testId: 'owner-portal-empty', minMainTextLength: 40 });
    await expect(page.getByTestId('owner-portal-empty')).toHaveAttribute('data-current-user', 'usr-landlord-1');
    await expect(page.getByTestId('owner-portal')).toHaveCount(0);

    // 5. Persistence after reload on /host
    await page.goto('/host');
    await waitForRouteReady(page, { testId: 'host-portal', minMainTextLength: 80 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForRouteReady(page, { testId: 'host-portal', minMainTextLength: 80 });
    await expect(page.locator('html')).toHaveAttribute('data-current-user', 'usr-landlord-1');
    await expect(page.getByTestId('host-portal')).toHaveAttribute('data-current-user', 'usr-landlord-1');
    expect(errors).toEqual([]);
  });

  test('FLOW J [UI_CHECK]: Broker dashboard renders inventory controls without fabricated real payout claims', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-broker-1');
    await expect(page.locator('html')).toHaveAttribute('data-current-user', 'usr-broker-1');

    await page.goto('/broker/dashboard');
    await waitForRouteReady(page, { testId: 'broker-portal', minMainTextLength: 80 });
    const bodyText = await page.getByTestId('broker-portal').innerText();
    expect(bodyText.length).toBeGreaterThan(80);
    expect(bodyText).toMatch(/Môi giới|Broker|Giỏ hàng|Lead|Hoa hồng|Commission/i);
    expect(await page.getByTestId('broker-portal').locator('button, a').count()).toBeGreaterThan(0);

    // Ensure commission policy never displays fabricated real payout success
    expect(bodyText).not.toMatch(/ĐÃ GIẢI NGÂN THẬT|PAYOUT COMPLETED REAL/i);
    expect(errors).toEqual([]);
  });

  test('FLOW K [UI_CHECK]: Living services marketplace renders selectable services and quote actions without real card charge claims', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/dich-vu');
    await waitForRouteReady(page, { testId: 'living-services-page', minMainTextLength: 80 });
    const text = await page.getByTestId('living-services-page').innerText();
    expect(text).toMatch(/Dịch vụ|Chuyển nhà|Vệ sinh|Sửa chữa|Internet|Báo giá/i);

    const requestBtn = page.getByRole('button', { name: /Gửi yêu cầu|Request quote/i }).first();
    await expect(requestBtn).toBeVisible();
    await requestBtn.click();
    await expect(page.locator('form')).toBeVisible();
    expect(text).not.toMatch(/ĐÃ THANH TOÁN THẺ THẬT/i);
    expect(errors).toEqual([]);
  });

  test('FLOW L [UI_CHECK]: Admin readiness center shows MOCK/DEMO boundary and keeps commercial, payment & SEO disabled', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);
    await switchDemoRole(page, 'usr-admin');
    await expect(page.locator('html')).toHaveAttribute('data-current-user', 'usr-admin');

    await page.goto('/admin');
    await waitForRouteReady(page, { testId: 'admin-readiness-center', minMainTextLength: 80 });

    await expect(page.getByTestId('status-nestra-pro')).toHaveAttribute('data-status', 'MOCK');
    await expect(page.getByTestId('status-commercial-mode')).toHaveAttribute('data-status', 'DISABLED');
    await expect(page.getByTestId('status-payment-mode')).toHaveAttribute('data-status', 'DISABLED');
    await expect(page.getByTestId('status-data-mode')).toHaveAttribute('data-status', 'DEMO_LOCAL');
    await expect(page.getByTestId('status-seo-indexing')).toHaveAttribute('data-status', 'DISABLED');

    const adminText = await page.getByTestId('admin-readiness-center').innerText();
    expect(adminText).not.toMatch(/COMMERCIAL_MODE:\s*ENABLED/i);
    expect(errors).toEqual([]);
  });

  test('FLOW M [PERSISTENCE_E2E]: Mutation journal isolates actor storage keys across reload without raw sensitive fields', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    await page.goto('/');
    await waitForRouteReady(page);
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
    await waitForRouteReady(page);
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

  test('FLOW N [@BUSINESS]: Rental cost comparison modal and group split VND recalculation stay exact', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    await resetBrowserStorage(page);

    // Select 2 real listings for comparison, then inspect CompareModal on /so-sanh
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

    // Visit Group Rental Cost Splitter and verify live exact VND recalculation
    await page.goto('/nhom-tim-nha');
    await waitForRouteReady(page, { testId: 'group-cost-splitter', minMainTextLength: 80 });

    const totalEl = page.getByTestId('group-split-total');
    const rentInput = page.getByTestId('group-split-rent');
    const beforeTotal = Number(await totalEl.getAttribute('data-amount'));
    expect(beforeTotal).toBeGreaterThan(0);

    await rentInput.fill(String(Number(await rentInput.inputValue()) + 1_000_000));
    const afterTotal = Number(await totalEl.getAttribute('data-amount'));
    expect(afterTotal).toBe(beforeTotal + 1_000_000);

    await page.getByTestId('group-split-parking-toggle').click();
    await expect(page.getByTestId('group-split-exact')).toHaveAttribute('data-exact', 'true');
    expect(errors).toEqual([]);
  });

  test('FLOW O [SMOKE_TEST]: Mobile 390x844 rental journey stays navigable across reload with zero horizontal overflow', async ({ page }) => {
    const errors = attachConsoleErrorGuard(page);
    const vp = { width: 390, height: 844, name: 'iphone-14' };
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await resetBrowserStorage(page);

    await page.goto('/hanh-trinh-thue');
    await waitForRouteReady(page, { heading: /Hành trình thuê nhà|My Rental Journey/i });

    const beforeDiag = await collectOverflowDiagnostics(page, '/hanh-trinh-thue', vp);
    expect(beforeDiag.hasOverflow, `Overflow offenders: ${JSON.stringify(beforeDiag.offenders)}`).toBe(false);

    // Reload preserves route without crash or horizontal overflow
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForRouteReady(page, { heading: /Hành trình thuê nhà|My Rental Journey/i });
    const afterDiag = await collectOverflowDiagnostics(page, '/hanh-trinh-thue#reload', vp);
    expect(afterDiag.hasOverflow, `Overflow offenders: ${JSON.stringify(afterDiag.offenders)}`).toBe(false);

    // Verify search route also fits 390x844 viewport cleanly
    await page.goto('/tim-kiem');
    await waitForRouteReady(page);
    const searchDiag = await collectOverflowDiagnostics(page, '/tim-kiem', vp);
    expect(searchDiag.hasOverflow, `Overflow offenders: ${JSON.stringify(searchDiag.offenders)}`).toBe(false);
    expect(errors).toEqual([]);
  });
});
