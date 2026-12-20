import type { UnifiedDatabaseState } from '../types/domain';
import { computeSlotBookedCount, ACTIVE_APPOINTMENT_STATUSES } from './bookingService';
import { calculateRoomTrueCost, DEFAULT_USER_COST_PROFILE } from './costCalculatorService';

export interface IntegrityIssue {
  id: string;
  severity: 'error' | 'warning';
  category: string;
  message: string;
}

/**
 * Live consistency audit over the unified database for Admin Data Integrity Dashboard (V1.2).
 */
export function runDatabaseIntegrityCheck(state: UnifiedDatabaseState): IntegrityIssue[] {
  const issues: IntegrityIssue[] = [];

  const roomCodesByBuilding = new Map<string, string>();
  const listingSlugs = new Set<string>();

  for (const room of state.rooms) {
    // 1. Negative price / invalid area
    if (room.baseRent < 0) {
      issues.push({
        id: `neg-rent-${room.id}`,
        severity: 'error',
        category: 'Giá phòng',
        message: `Phòng ${room.code} có giá thuê âm (${room.baseRent}).`,
      });
    }
    if (!Number.isFinite(room.area) || room.area <= 0) {
      issues.push({
        id: `bad-area-${room.id}`,
        severity: 'error',
        category: 'Diện tích',
        message: `Phòng ${room.code} có diện tích không hợp lệ (${room.area}).`,
      });
    }

    // 2. Duplicate room code within same building
    const codeKey = `${room.buildingId}:${room.code}`;
    if (roomCodesByBuilding.has(codeKey)) {
      issues.push({
        id: `dup-code-${room.id}`,
        severity: 'error',
        category: 'Trùng mã phòng',
        message: `Phòng ${room.code} bị trùng mã trong cùng tòa nhà.`,
      });
    }
    roomCodesByBuilding.set(codeKey, room.id);

    // 3. Room / Contract / Occupancy consistency
    const activeContracts = state.contracts.filter(
      (c) => c.roomId === room.id && (c.status === 'ACTIVE' || c.status === 'EXPIRING_SOON')
    );
    const activeOccupancies = state.occupancies.filter(
      (o) => o.roomId === room.id && o.status === 'ACTIVE'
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
    if (room.status === 'AVAILABLE' && activeOccupancies.length > 0) {
      issues.push({
        id: `avail-with-occ-${room.id}`,
        severity: 'error',
        category: 'Phòng / Cư trú',
        message: `Phòng ${room.code} hiển thị CÒN TRỐNG nhưng vẫn còn occupancy ACTIVE.`,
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

  // 5. Duplicate invoice & payment allocation mismatch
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

  // 6. Orphaned listings & duplicate slugs
  for (const listing of state.listings) {
    if (listingSlugs.has(listing.slug)) {
      issues.push({
        id: `dup-slug-${listing.id}`,
        severity: 'error',
        category: 'Trùng slug',
        message: `Tin đăng "${listing.title}" bị trùng slug "${listing.slug}".`,
      });
    }
    listingSlugs.add(listing.slug);
    const hasUnit = state.listingUnits.some((lu) => lu.listingId === listing.id);
    if (!hasUnit) {
      issues.push({
        id: `unlinked-listing-${listing.id}`,
        severity: 'error',
        category: 'Tin không liên kết',
        message: `Tin đăng "${listing.title}" chưa liên kết phòng thực tế.`,
      });
    }
  }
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

  // 7. Viewing slot over-capacity check
  for (const slot of state.viewingSlots) {
    const activeCount = computeSlotBookedCount(state.appointments, slot.buildingId, slot.date, slot.timeSlot);
    if (activeCount > slot.capacity) {
      issues.push({
        id: `over-slot-${slot.id}`,
        severity: 'error',
        category: 'Quá tải khung giờ',
        message: `Khung giờ ${slot.date} (${slot.timeSlot}) có ${activeCount}/${slot.capacity} lượt đặt.`,
      });
    }
  }

  // 8. Invalid appointment room references
  for (const apt of state.appointments) {
    if (!ACTIVE_APPOINTMENT_STATUSES.includes(apt.status)) continue;
    if (!state.rooms.some((r) => r.id === apt.roomId)) {
      issues.push({
        id: `apt-bad-room-${apt.id}`,
        severity: 'error',
        category: 'Lịch hẹn lỗi',
        message: `Lịch hẹn ${apt.id} tham chiếu tới roomId không tồn tại (${apt.roomId}).`,
      });
    }
  }

  return issues;
}

/**
 * Advisory data quality report for Admin Dashboard (incomplete fees, ageing rooms, missing coords).
 */
export function runDataQualityWarnings(state: UnifiedDatabaseState): IntegrityIssue[] {
  const warnings: IntegrityIssue[] = [];
  for (const room of state.rooms) {
    const isListed = state.listingUnits.some((lu) => lu.roomId === room.id);
    if (isListed) {
      const cost = calculateRoomTrueCost(room, DEFAULT_USER_COST_PROFILE);
      if (cost.hasIncompleteInfo) {
        warnings.push({
          id: `incomplete-cost-${room.id}`,
          severity: 'warning',
          category: 'Chi phí chưa đầy đủ',
          message: `Phòng ${room.code} thiếu thông tin phí: ${cost.unknownFeeLabels.join(', ')}.`,
        });
      }
    }
  }
  for (const bld of state.buildings) {
    if (typeof bld.latitude !== 'number' || typeof bld.longitude !== 'number') {
      warnings.push({
        id: `missing-coords-${bld.id}`,
        severity: 'warning',
        category: 'Thiếu tọa độ GIS',
        message: `Tòa nhà ${bld.name} chưa có tọa độ để hiển thị bản đồ.`,
      });
    }
  }
  return warnings;
}
