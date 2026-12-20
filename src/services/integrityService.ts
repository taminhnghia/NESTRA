import type { UnifiedDatabaseState } from '../types/domain';

export interface IntegrityIssue {
  id: string;
  severity: 'error' | 'warning';
  category: string;
  message: string;
}

/**
 * Live consistency audit over the unified database for Admin visibility.
 */
export function runDatabaseIntegrityCheck(state: UnifiedDatabaseState): IntegrityIssue[] {
  const issues: IntegrityIssue[] = [];

  // 1. OCCUPIED room without active contract
  for (const room of state.rooms) {
    const activeContracts = state.contracts.filter(
      (c) => c.roomId === room.id && (c.status === 'ACTIVE' || c.status === 'EXPIRING_SOON')
    );
    if (room.status === 'OCCUPIED' && activeContracts.length === 0) {
      issues.push({
        id: `occ-no-ctr-${room.id}`,
        severity: 'error',
        category: 'Phòng / Hợp đồng',
        message: `Phòng ${room.code} đang ở trạng thái OCCUPIED nhưng không có hợp đồng hiệu lực.`,
      });
    }
    if (room.status === 'AVAILABLE' && activeContracts.length > 0) {
      issues.push({
        id: `avail-with-ctr-${room.id}`,
        severity: 'error',
        category: 'Phòng / Hợp đồng',
        message: `Phòng ${room.code} đang hiển thị CÒN TRỐNG nhưng có hợp đồng hiệu lực (${activeContracts[0].tenantName}).`,
      });
    }
    if (activeContracts.length > 1) {
      issues.push({
        id: `multi-ctr-${room.id}`,
        severity: 'error',
        category: 'Chồng lấn hợp đồng',
        message: `Phòng ${room.code} có ${activeContracts.length} hợp đồng đang hiệu lực cùng lúc.`,
      });
    }
  }

  // 2. Duplicate invoice (contractId + period)
  const seenInv = new Set<string>();
  for (const inv of state.invoices) {
    const key = `${inv.contractId}:${inv.period}`;
    if (seenInv.has(key)) {
      issues.push({
        id: `dup-inv-${inv.id}`,
        severity: 'error',
        category: 'Hóa đơn trùng',
        message: `Hợp đồng ${inv.contractId} có nhiều hơn 1 hóa đơn trong kỳ ${inv.period}.`,
      });
    }
    seenInv.add(key);

    // 3. Invoice paidAmount vs PaymentAllocation sum
    const allocSum = state.paymentAllocations
      .filter((a) => a.invoiceId === inv.id)
      .reduce((s, a) => s + a.amount, 0);
    const expectedPaid = Math.min(inv.totalAmount, Math.max(0, allocSum));
    if (Math.abs(inv.paidAmount - expectedPaid) > 1) {
      issues.push({
        id: `pay-mismatch-${inv.id}`,
        severity: 'warning',
        category: 'Đối soát thanh toán',
        message: `Hóa đơn ${inv.roomCode} (${inv.period}): paidAmount=${inv.paidAmount} ≠ tổng allocation=${expectedPaid}.`,
      });
    }
  }

  // 4. Orphaned listings (missing linked room)
  for (const lu of state.listingUnits) {
    if (!state.rooms.some((r) => r.id === lu.roomId)) {
      issues.push({
        id: `orphan-lu-${lu.id}`,
        severity: 'warning',
        category: 'Tin đăng mồ côi',
        message: `ListingUnit ${lu.id} trỏ đến roomId không tồn tại (${lu.roomId}).`,
      });
    }
  }

  return issues;
}
