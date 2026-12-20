import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createSeedDatabase } from '../data/seed/nestraSeed';
import {
  bootDemoRepository,
  persistDemoState,
  resetDemoRepository,
  validateBackupPayload,
} from '../repositories/demoRepository';
import { loadCurrentUserId, saveCurrentUserId, type StorageBackend } from '../repositories/storageRepository';
import type { AutoSearchAlert } from '../types/rental';
import type { BrandOverrides, FeatureFlags, RoomStatus, TicketStatus } from '../types/saas';
import type {
  AppointmentStatus,
  DemoUser,
  MaintenanceTicket,
  MarketplaceListingView,
  PaymentMethod,
  UnifiedDatabaseState,
} from '../types/domain';
import { buildMarketplaceListings, createUnifiedListing, deleteUnifiedListing, toggleListingVerification, type CreateUnifiedListingInput } from '../services/listingService';
import { confirmRoomsBulk, updateRoomStatusSafe } from '../services/availabilityService';
import { createRoom, updateRoomPricing, type CreateRoomInput } from '../services/propertyService';
import { createAppointment, transitionAppointmentStatus, type CreateAppointmentInput } from '../services/bookingService';
import { createAndActivateContract, renewContract, terminateAndSettleContract, type CreateContractInput } from '../services/contractService';
import { recordMeterReadings, type RecordMeterReadingInput } from '../services/utilityService';
import { generateInvoicesForPeriod } from '../services/invoiceService';
import { recordInvoicePayment, refundPayment, type RecordPaymentInput } from '../services/paymentService';
import { createMaintenanceTicket, updateMaintenanceTicketStatus } from '../services/maintenanceService';
import { markAllNotificationsReadForUser, markNotificationRead } from '../services/notificationService';
import { claimContractByInviteCode } from '../services/tenantService';
import { BRAND } from '../config/brand';

export interface ToastNotice {
  id: number;
  message: string;
  tone: 'success' | 'info';
}

interface AppStoreContextValue {
  ready: boolean;
  storageBackend: StorageBackend;
  db: UnifiedDatabaseState;
  currentUser: DemoUser;
  marketplaceListings: MarketplaceListingView[];
  allListingsIncludingStale: MarketplaceListingView[];
  toast: ToastNotice | null;
  dismissToast: () => void;
  showToast: (message: string, tone?: 'success' | 'info') => void;
  switchDemoUser: (userId: string) => void;
  toggleSaveListing: (listingId: string) => void;
  toggleCompareListing: (listingId: string) => void;
  clearCompareListings: () => void;
  createListing: (input: CreateUnifiedListingInput) => { ok: boolean; error?: string };
  deleteListing: (listingId: string) => void;
  toggleVerify: (listingId: string) => void;
  createAlert: (data: Omit<AutoSearchAlert, 'id' | 'createdAt' | 'active'>) => void;
  toggleAlert: (id: string) => void;
  deleteAlert: (id: string) => void;
  bookViewing: (input: CreateAppointmentInput) => { ok: boolean; error?: string };
  updateAppointmentStatus: (id: string, status: AppointmentStatus, hostNote?: string, newDate?: string, newTimeSlot?: string) => void;
  addRoom: (input: CreateRoomInput) => { ok: boolean; error?: string };
  updateRoomPrice: (roomId: string, baseRent: number, deposit?: number) => { ok: boolean; error?: string };
  updateRoomStatus: (roomId: string, status: RoomStatus) => { ok: boolean; error?: string };
  confirmRooms: (roomIds: string[]) => void;
  activateContract: (input: CreateContractInput) => { ok: boolean; error?: string; inviteCode?: string };
  renewContractById: (contractId: string, newEndDate: string, newRent?: number) => { ok: boolean; error?: string };
  terminateContract: (contractId: string, deduction: number, reason: string) => { ok: boolean; error?: string };
  recordMeters: (input: RecordMeterReadingInput) => { ok: boolean; error?: string };
  generateInvoices: (period: string, organizationId: string | 'all') => void;
  recordPayment: (input: RecordPaymentInput) => { ok: boolean; error?: string };
  refundPaymentById: (paymentId: string, reason: string) => { ok: boolean; error?: string };
  createTicket: (roomId: string, title: string, category: MaintenanceTicket['category'], priority: MaintenanceTicket['priority'], description: string, contractId?: string) => { ok: boolean; error?: string };
  updateTicketStatus: (ticketId: string, status: TicketStatus) => void;
  claimInviteCode: (code: string) => { ok: boolean; error?: string };
  readNotification: (id: string) => void;
  readAllNotifications: () => void;
  toggleFeatureFlag: (flag: keyof FeatureFlags) => void;
  saveBrandSettings: (next: BrandOverrides) => void;
  resetBrandSettings: () => void;
  exportBackupJson: () => void;
  importBackupJson: (jsonText: string) => { ok: boolean; error?: string };
  resetDemoData: () => Promise<void>;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<UnifiedDatabaseState>(() => createSeedDatabase());
  const [ready, setReady] = useState(false);
  const [storageBackend, setStorageBackend] = useState<StorageBackend>('indexeddb');
  const [currentUserId, setCurrentUserId] = useState<string>(() => loadCurrentUserId('usr-landlord-1'));
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'info' = 'success') => {
    setToast({ id: Date.now(), message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  // Boot & migrate from IndexedDB / legacy localStorage
  useEffect(() => {
    let active = true;
    bootDemoRepository().then(({ state, backend }) => {
      if (!active) return;
      setDb(state);
      setStorageBackend(backend);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist changes asynchronously after hydration
  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      persistDemoState(db).then((backend) => setStorageBackend(backend));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [db, ready]);

  // Keep document title synchronized with centralized brand config
  useEffect(() => {
    document.title = `${db.brandSettings.name} – ${BRAND.productNameVi}`;
  }, [db.brandSettings.name]);

  const currentUser = useMemo<DemoUser>(
    () => db.users.find((u) => u.id === currentUserId) || db.users[0],
    [db.users, currentUserId]
  );

  const marketplaceListings = useMemo(
    () => buildMarketplaceListings(db, { includeHiddenStale: false }),
    [db]
  );

  const allListingsIncludingStale = useMemo(
    () => buildMarketplaceListings(db, { includeHiddenStale: true }),
    [db]
  );

  const switchDemoUser = useCallback(
    (userId: string) => {
      const target = db.users.find((u) => u.id === userId);
      if (!target) return;
      setCurrentUserId(target.id);
      saveCurrentUserId(target.id);
      showToast(`Đã chuyển sang tài khoản Demo: ${target.fullName}.`, 'info');
    },
    [db.users, showToast]
  );

  const toggleSaveListing = useCallback(
    (listingId: string) => {
      setDb((prev) => {
        const exists = prev.savedListingIds.includes(listingId);
        showToast(exists ? 'Đã bỏ lưu tin khỏi yêu thích.' : 'Đã lưu tin vào danh sách yêu thích.', exists ? 'info' : 'success');
        return {
          ...prev,
          savedListingIds: exists
            ? prev.savedListingIds.filter((id) => id !== listingId)
            : [listingId, ...prev.savedListingIds],
        };
      });
    },
    [showToast]
  );

  const toggleCompareListing = useCallback(
    (listingId: string) => {
      setDb((prev) => {
        if (prev.compareListingIds.includes(listingId)) {
          return { ...prev, compareListingIds: prev.compareListingIds.filter((id) => id !== listingId) };
        }
        if (prev.compareListingIds.length >= 5) {
          showToast('Chỉ hỗ trợ so sánh tối đa 5 phòng cùng lúc.', 'info');
          return prev;
        }
        showToast(`Đã thêm vào danh sách so sánh (${prev.compareListingIds.length + 1}/5).`);
        return { ...prev, compareListingIds: [...prev.compareListingIds, listingId] };
      });
    },
    [showToast]
  );

  const clearCompareListings = useCallback(() => {
    setDb((prev) => ({ ...prev, compareListingIds: [] }));
  }, []);

  const createListing = useCallback(
    (input: CreateUnifiedListingInput) => {
      const res = createUnifiedListing(db, input, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast('Đăng tin thành công! Phòng đã được đồng bộ vào hệ thống.');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const deleteListing = useCallback(
    (listingId: string) => {
      setDb((prev) => deleteUnifiedListing(prev, listingId));
      showToast('Đã xóa tin đăng của bạn.', 'info');
    },
    [showToast]
  );

  const toggleVerify = useCallback(
    (listingId: string) => {
      const target = db.listings.find((l) => l.id === listingId);
      setDb((prev) => toggleListingVerification(prev, listingId, currentUser));
      if (target) {
        showToast(!target.verified ? 'Đã cấp nhãn NESTRA Verify.' : 'Đã thu hồi nhãn xác thực.', 'info');
      }
    },
    [db.listings, currentUser, showToast]
  );

  const createAlert = useCallback(
    (data: Omit<AutoSearchAlert, 'id' | 'createdAt' | 'active'>) => {
      const alert: AutoSearchAlert = {
        ...data,
        id: `alert-${Date.now()}`,
        createdAt: new Date().toISOString(),
        active: true,
      };
      setDb((prev) => ({ ...prev, alerts: [alert, ...prev.alerts] }));
      showToast('Đã kích hoạt tìm trọ tự động theo tiêu chí của bạn.');
    },
    [showToast]
  );

  const toggleAlert = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === id ? { ...a, active: !a.active } : a)),
    }));
  }, []);

  const deleteAlert = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, alerts: prev.alerts.filter((a) => a.id !== id) }));
      showToast('Đã xóa tiêu chí tìm trọ tự động.', 'info');
    },
    [showToast]
  );

  const bookViewing = useCallback(
    (input: CreateAppointmentInput) => {
      const res = createAppointment(db, {
        ...input,
        seekerUserId: input.seekerUserId ?? (currentUser.role === 'seeker' || currentUser.role === 'tenant' ? currentUser.id : undefined),
      });
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã đặt lịch xem phòng ngày ${input.date} (${input.timeSlot}).`);
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const updateAppointmentStatus = useCallback(
    (id: string, status: AppointmentStatus, hostNote?: string, newDate?: string, newTimeSlot?: string) => {
      const res = transitionAppointmentStatus(db, id, status, currentUser, { hostNote, newDate, newTimeSlot });
      if (!res.ok) {
        showToast(res.error, 'info');
        return;
      }
      setDb(res.nextState);
      showToast('Đã cập nhật trạng thái lịch xem phòng.');
    },
    [db, currentUser, showToast]
  );

  const addRoom = useCallback(
    (input: CreateRoomInput) => {
      const res = createRoom(db, input, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã thêm phòng ${res.room.code}.`);
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const updateRoomPrice = useCallback(
    (roomId: string, baseRent: number, deposit?: number) => {
      const res = updateRoomPricing(db, roomId, baseRent, deposit, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast('Đã cập nhật giá phòng và đồng bộ sang tin đăng.');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const updateRoomStatus = useCallback(
    (roomId: string, status: RoomStatus) => {
      const res = updateRoomStatusSafe(db, roomId, status, currentUser);
      if (!res.ok) {
        showToast(res.error, 'info');
        return { ok: false, error: res.error };
      }
      setDb(res.nextState);
      showToast('Đã cập nhật trạng thái phòng.');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const confirmRooms = useCallback(
    (roomIds: string[]) => {
      const res = confirmRoomsBulk(db, roomIds, currentUser);
      setDb(res.nextState);
      if (res.confirmedCount > 0) {
        showToast(`Đã xác nhận còn trống ${res.confirmedCount} phòng (đã cập nhật thứ hạng hiển thị).`);
      } else {
        showToast('Không có phòng trống hợp lệ để xác nhận.', 'info');
      }
    },
    [db, currentUser, showToast]
  );

  const activateContract = useCallback(
    (input: CreateContractInput) => {
      const res = createAndActivateContract(db, input, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã kích hoạt hợp đồng phòng ${res.contract.roomCode}. Mã mời cư dân: ${res.contract.inviteCode}`);
      return { ok: true, inviteCode: res.contract.inviteCode };
    },
    [db, currentUser, showToast]
  );

  const renewContractById = useCallback(
    (contractId: string, newEndDate: string, newRent?: number) => {
      const res = renewContract(db, contractId, newEndDate, newRent, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã gia hạn hợp đồng đến ${newEndDate}.`);
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const terminateContract = useCallback(
    (contractId: string, deduction: number, reason: string) => {
      const res = terminateAndSettleContract(db, contractId, deduction, reason, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã thanh lý hợp đồng. Tiền cọc hoàn trả: ${res.refundedAmount.toLocaleString('vi-VN')} đ (Demo).`);
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const recordMeters = useCallback(
    (input: RecordMeterReadingInput) => {
      const res = recordMeterReadings(db, input, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã ghi chỉ số điện nước kỳ ${input.period}.`);
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const generateInvoices = useCallback(
    (period: string, organizationId: string | 'all') => {
      const res = generateInvoicesForPeriod(db, period, organizationId, currentUser);
      setDb(res.nextState);
      showToast(
        res.createdCount > 0
          ? `Đã phát hành ${res.createdCount} hóa đơn kỳ ${period} (bỏ qua ${res.skippedDuplicates} trùng).`
          : `Tất cả hợp đồng kỳ ${period} đã có hóa đơn (bỏ qua ${res.skippedDuplicates} trùng).`,
        res.createdCount > 0 ? 'success' : 'info'
      );
    },
    [db, currentUser, showToast]
  );

  const recordPayment = useCallback(
    (input: RecordPaymentInput) => {
      const res = recordInvoicePayment(db, { ...input, method: (input.method || 'QR_DEMO') as PaymentMethod }, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(
        res.duplicate
          ? 'Giao dịch trùng mã idempotency — đã giữ nguyên bản ghi trước đó.'
          : `Đã ghi nhận thanh toán ${res.payment.amount.toLocaleString('vi-VN')} đ (${res.payment.referenceCode}).`
      );
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const refundPaymentById = useCallback(
    (paymentId: string, reason: string) => {
      const res = refundPayment(db, paymentId, reason, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast('Đã ghi nhận hoàn tiền giao dịch (Demo).', 'info');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const createTicket = useCallback(
    (
      roomId: string,
      title: string,
      category: MaintenanceTicket['category'],
      priority: MaintenanceTicket['priority'],
      description: string,
      contractId?: string
    ) => {
      const res = createMaintenanceTicket(db, { roomId, title, category, priority, description, contractId }, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast('Đã gửi yêu cầu bảo trì tới chủ nhà.');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const updateTicketStatus = useCallback(
    (ticketId: string, status: TicketStatus) => {
      setDb((prev) => updateMaintenanceTicketStatus(prev, ticketId, status, currentUser));
      showToast('Đã cập nhật trạng thái bảo trì.');
    },
    [currentUser, showToast]
  );

  const claimInviteCode = useCallback(
    (code: string) => {
      const res = claimContractByInviteCode(db, currentUser, code);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã liên kết thành công vào phòng ${res.contract.roomCode}.`);
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const readNotification = useCallback((id: string) => {
    setDb((prev) => markNotificationRead(prev, id));
  }, []);

  const readAllNotifications = useCallback(() => {
    setDb((prev) => markAllNotificationsReadForUser(prev, currentUser));
  }, [currentUser]);

  const toggleFeatureFlag = useCallback((flag: keyof FeatureFlags) => {
    setDb((prev) => ({
      ...prev,
      featureFlags: { ...prev.featureFlags, [flag]: !prev.featureFlags[flag] },
    }));
  }, []);

  const saveBrandSettings = useCallback(
    (next: BrandOverrides) => {
      setDb((prev) => ({ ...prev, brandSettings: next }));
      showToast('Đã cập nhật cấu hình thương hiệu.');
    },
    [showToast]
  );

  const resetBrandSettings = useCallback(() => {
    setDb((prev) => ({
      ...prev,
      brandSettings: {
        name: BRAND.name,
        taglineVi: BRAND.taglineVi,
        taglineEn: BRAND.taglineEn,
        supportEmail: BRAND.supportEmail,
        hotline: BRAND.hotline,
      },
    }));
    showToast('Đã khôi phục thương hiệu NESTRA mặc định.', 'info');
  }, [showToast]);

  const exportBackupJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nestra-v1.1-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất bản sao lưu JSON đầy đủ.');
  }, [db, showToast]);

  const importBackupJson = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText);
        const validated = validateBackupPayload(parsed);
        if (!validated.ok) return { ok: false, error: validated.error };
        setDb(validated.state);
        showToast('Đã khôi phục dữ liệu từ bản sao lưu JSON.');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Không thể đọc tệp JSON. Vui lòng kiểm tra định dạng.' };
      }
    },
    [showToast]
  );

  const resetDemoData = useCallback(async () => {
    const fresh = await resetDemoRepository();
    setDb(fresh);
    showToast('Đã khôi phục toàn bộ dữ liệu Demo về trạng thái mặc định.', 'info');
  }, [showToast]);

  return (
    <AppStoreContext.Provider
      value={{
        ready,
        storageBackend,
        db,
        currentUser,
        marketplaceListings,
        allListingsIncludingStale,
        toast,
        dismissToast,
        showToast,
        switchDemoUser,
        toggleSaveListing,
        toggleCompareListing,
        clearCompareListings,
        createListing,
        deleteListing,
        toggleVerify,
        createAlert,
        toggleAlert,
        deleteAlert,
        bookViewing,
        updateAppointmentStatus,
        addRoom,
        updateRoomPrice,
        updateRoomStatus,
        confirmRooms,
        activateContract,
        renewContractById,
        terminateContract,
        recordMeters,
        generateInvoices,
        recordPayment,
        refundPaymentById,
        createTicket,
        updateTicketStatus,
        claimInviteCode,
        readNotification,
        readAllNotifications,
        toggleFeatureFlag,
        saveBrandSettings,
        resetBrandSettings,
        exportBackupJson,
        importBackupJson,
        resetDemoData,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside AppStoreProvider');
  }
  return ctx;
}
