import type { DemoUser, MeterReading, UnifiedDatabaseState } from '../types/domain';

export interface RecordMeterReadingInput {
  roomId: string;
  period: string; // MM/YYYY
  electricityValue: number;
  waterValue: number;
  isMeterReplacement?: boolean;
  replacementNote?: string;
}

export function recordMeterReadings(
  state: UnifiedDatabaseState,
  input: RecordMeterReadingInput,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const room = state.rooms.find((r) => r.id === input.roomId);
  if (!room) return { ok: false, error: 'Không tìm thấy phòng.' };

  if (
    !Number.isFinite(input.electricityValue) ||
    !Number.isFinite(input.waterValue) ||
    input.electricityValue < 0 ||
    input.waterValue < 0
  ) {
    return { ok: false, error: 'Chỉ số điện/nước phải là số không âm hợp lệ.' };
  }

  const isReplacement = Boolean(input.isMeterReplacement);
  if (!isReplacement) {
    if (input.electricityValue < room.prevElectricityReading) {
      return {
        ok: false,
        error: `Chỉ số điện mới (${input.electricityValue}) nhỏ hơn chỉ số kỳ trước (${room.prevElectricityReading}). Nếu vừa thay công tơ, hãy bật tùy chọn "Thay công tơ mới".`,
      };
    }
    if (input.waterValue < room.prevWaterReading) {
      return {
        ok: false,
        error: `Chỉ số nước mới (${input.waterValue}) nhỏ hơn chỉ số kỳ trước (${room.prevWaterReading}). Nếu vừa thay đồng hồ, hãy bật tùy chọn "Thay công tơ mới".`,
      };
    }
  }

  const elecUsage = isReplacement
    ? Math.round(input.electricityValue)
    : Math.round(input.electricityValue - room.prevElectricityReading);
  const waterUsage = isReplacement
    ? Math.round(input.waterValue)
    : Math.round(input.waterValue - room.prevWaterReading);

  const ts = Date.now();
  const newReadings: MeterReading[] = [
    {
      id: `mr-e-${ts}`,
      organizationId: room.organizationId,
      roomId: room.id,
      meterType: 'ELECTRICITY',
      period: input.period,
      previousValue: isReplacement ? 0 : room.prevElectricityReading,
      currentValue: Math.round(input.electricityValue),
      usage: elecUsage,
      isMeterReplacement: isReplacement,
      replacementNote: input.replacementNote?.trim(),
      recordedByUserId: actor.id,
      recordedAt: nowIso,
    },
    {
      id: `mr-w-${ts}`,
      organizationId: room.organizationId,
      roomId: room.id,
      meterType: 'WATER',
      period: input.period,
      previousValue: isReplacement ? 0 : room.prevWaterReading,
      currentValue: Math.round(input.waterValue),
      usage: waterUsage,
      isMeterReplacement: isReplacement,
      replacementNote: input.replacementNote?.trim(),
      recordedByUserId: actor.id,
      recordedAt: nowIso,
    },
  ];

  return {
    ok: true,
    nextState: {
      ...state,
      rooms: state.rooms.map((r) =>
        r.id === room.id
          ? {
              ...r,
              prevElectricityReading: isReplacement ? 0 : r.prevElectricityReading,
              currElectricityReading: Math.round(input.electricityValue),
              prevWaterReading: isReplacement ? 0 : r.prevWaterReading,
              currWaterReading: Math.round(input.waterValue),
              updatedAt: nowIso,
            }
          : r
      ),
      meterReadings: [...newReadings, ...state.meterReadings],
      auditLogs: [
        {
          id: `aud-mtr-${ts}`,
          organizationId: room.organizationId,
          actorUserId: actor.id,
          actorName: actor.fullName,
          action: isReplacement ? 'METER_REPLACED_RECORDED' : 'METER_RECORDED',
          entityType: 'ROOM',
          entityId: room.id,
          summary: `Ghi chỉ số ${room.code} kỳ ${input.period}: Điện ${elecUsage} kWh, Nước ${waterUsage} m³${isReplacement ? ' (Thay công tơ mới)' : ''}.`,
          createdAt: nowIso,
        },
        ...state.auditLogs,
      ],
      updatedAt: nowIso,
    },
  };
}
