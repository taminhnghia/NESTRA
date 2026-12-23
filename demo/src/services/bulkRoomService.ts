import type { BulkRoomTemplate, Room, UnifiedDatabaseState } from '../types/domain';
import type { RoomStatus } from '../types/saas';

export interface GeneratedRoomPreview {
  code: string;
  floor: number;
  area: number;
  baseRent: number;
  depositAmount: number;
  maxOccupants: number;
  isDuplicate: boolean;
}

/**
 * Generates room codes from a floor x roomsPerFloor template (e.g., 5 x 8 = 40 rooms).
 * Flags any duplicates against existing rooms in the same building.
 */
export function previewBulkRoomGeneration(
  state: UnifiedDatabaseState,
  template: BulkRoomTemplate
): GeneratedRoomPreview[] {
  const existingCodes = new Set(
    state.rooms
      .filter((r) => r.buildingId === template.buildingId)
      .map((r) => r.code.trim().toUpperCase())
  );
  const floors = Math.max(1, Math.min(30, Math.round(template.floors)));
  const perFloor = Math.max(1, Math.min(50, Math.round(template.roomsPerFloor)));
  const prefix = (template.codePrefix || '').trim().toUpperCase();

  const out: GeneratedRoomPreview[] = [];
  for (let f = 1; f <= floors; f++) {
    for (let r = 1; r <= perFloor; r++) {
      const code = `${prefix}${f}${String(r).padStart(2, '0')}`;
      out.push({
        code,
        floor: f,
        area: template.defaultArea,
        baseRent: template.defaultRent,
        depositAmount: template.defaultDeposit,
        maxOccupants: template.defaultMaxOccupants,
        isDuplicate: existingCodes.has(code.toUpperCase()),
      });
    }
  }
  return out;
}

export function applyBulkRoomCreation(
  state: UnifiedDatabaseState,
  template: BulkRoomTemplate,
  nowIso: string = new Date().toISOString()
):
  | { ok: true; nextState: UnifiedDatabaseState; createdCount: number; skippedDuplicates: number }
  | { ok: false; error: string } {
  const building = state.buildings.find((b) => b.id === template.buildingId);
  if (!building) return { ok: false, error: 'Không tìm thấy tòa nhà.' };

  const previews = previewBulkRoomGeneration(state, template);
  const valid = previews.filter((p) => !p.isDuplicate);
  const skippedDuplicates = previews.length - valid.length;
  if (valid.length === 0) {
    return { ok: false, error: 'Tất cả mã phòng đều đã tồn tại trong tòa nhà này.' };
  }

  const newRooms: Room[] = valid.map((p, idx) => ({
    id: `rm-bulk-${Date.now()}-${idx + 1}`,
    organizationId: building.organizationId,
    buildingId: building.id,
    floorId: `fl-${building.id}-${p.floor}`,
    floor: p.floor,
    code: p.code,
    category: 'phong-tro',
    area: p.area,
    maxOccupants: p.maxOccupants,
    baseRent: p.baseRent,
    depositAmount: p.depositAmount,
    status: 'AVAILABLE',
    lastConfirmedAt: nowIso,
    electricityRate: 3500,
    electricityMode: 'PER_KWH',
    waterRate: 100000,
    waterMode: 'PER_PERSON',
    internetFee: 100000,
    internetMode: 'FLAT',
    parkingFee: 120000,
    parkingMode: 'FLAT',
    garbageFee: 30000,
    managementFee: 0,
    amenities: ['dieu-hoa', 'wifi', 'may-giat'],
    prevElectricityReading: 0,
    currElectricityReading: 0,
    prevWaterReading: 0,
    currWaterReading: 0,
    updatedAt: nowIso,
  }));

  return {
    ok: true,
    createdCount: newRooms.length,
    skippedDuplicates,
    nextState: {
      ...state,
      rooms: [...state.rooms, ...newRooms],
      updatedAt: nowIso,
    },
  };
}

export interface BulkUpdatePreviewItem {
  roomId: string;
  code: string;
  oldRent: number;
  newRent: number;
  oldStatus: RoomStatus;
  newStatus: RoomStatus;
}

export function previewBulkRoomUpdate(
  state: UnifiedDatabaseState,
  roomIds: string[],
  patch: { baseRent?: number; status?: RoomStatus; availableFromDate?: string }
): BulkUpdatePreviewItem[] {
  const idSet = new Set(roomIds);
  return state.rooms
    .filter((r) => idSet.has(r.id))
    .map((r) => ({
      roomId: r.id,
      code: r.code,
      oldRent: r.baseRent,
      newRent: patch.baseRent !== undefined ? patch.baseRent : r.baseRent,
      oldStatus: r.status,
      newStatus: patch.status !== undefined ? patch.status : r.status,
    }));
}

export function exportRoomsToCsv(rooms: Room[]): string {
  const header = 'code,floor,area,baseRent,depositAmount,maxOccupants,status';
  const rows = rooms.map(
    (r) => `${r.code},${r.floor},${r.area},${r.baseRent},${r.depositAmount},${r.maxOccupants},${r.status}`
  );
  return [header, ...rows].join('\n');
}

export interface CsvRoomRow {
  code: string;
  floor: number;
  area: number;
  baseRent: number;
  depositAmount: number;
  maxOccupants: number;
  status: RoomStatus;
  error?: string;
}

export function parseAndValidateRoomsCsv(csvText: string): {
  validRows: CsvRoomRow[];
  invalidRows: CsvRoomRow[];
  duplicateCodes: string[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length <= 1) {
    return { validRows: [], invalidRows: [], duplicateCodes: [] };
  }

  const validStatuses = new Set<string>(['AVAILABLE', 'AVAILABLE_SOON', 'OCCUPIED', 'RESERVED', 'MAINTENANCE', 'INACTIVE']);
  const seen = new Set<string>();
  const duplicateCodes: string[] = [];
  const validRows: CsvRoomRow[] = [];
  const invalidRows: CsvRoomRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const [codeRaw, floorRaw, areaRaw, rentRaw, depRaw, occRaw, statusRaw] = lines[i]
      .split(',')
      .map((s) => (s || '').trim());
    const code = (codeRaw || '').toUpperCase();
    const floor = Number(floorRaw);
    const area = Number(areaRaw);
    const baseRent = Number(rentRaw);
    const depositAmount = Number(depRaw);
    const maxOccupants = Number(occRaw);
    const status = (statusRaw || 'AVAILABLE').toUpperCase() as RoomStatus;

    let error: string | undefined;
    if (!code) error = 'Thiếu mã phòng';
    else if (seen.has(code)) {
      error = 'Trùng mã phòng trong CSV';
      duplicateCodes.push(code);
    } else if (!Number.isFinite(floor) || floor < 0) error = 'Tầng không hợp lệ';
    else if (!Number.isFinite(area) || area <= 0) error = 'Diện tích phải > 0';
    else if (!Number.isFinite(baseRent) || baseRent <= 0) error = 'Giá thuê phải > 0';
    else if (!Number.isFinite(depositAmount) || depositAmount < 0) error = 'Tiền cọc không hợp lệ';
    else if (!Number.isFinite(maxOccupants) || maxOccupants <= 0) error = 'Số người tối đa phải > 0';
    else if (!validStatuses.has(status)) error = `Trạng thái không hợp lệ (${status})`;

    const row: CsvRoomRow = {
      code,
      floor,
      area,
      baseRent,
      depositAmount,
      maxOccupants,
      status,
      error,
    };

    if (error) invalidRows.push(row);
    else {
      seen.add(code);
      validRows.push(row);
    }
  }

  return { validRows, invalidRows, duplicateCodes };
}
