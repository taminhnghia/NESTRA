export const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface ParsedTimeSlot {
  startMinutes: number;
  endMinutes: number;
  displayLabel: string;
}

/**
 * Formats a UTC ISO timestamp as YYYY-MM-DD in Asia/Ho_Chi_Minh timezone.
 */
export function getVietnamDateString(nowIso: string = new Date().toISOString()): string {
  const ms = new Date(nowIso).getTime();
  if (!Number.isFinite(ms)) return '';
  const vnDate = new Date(ms + VN_OFFSET_MS);
  const y = vnDate.getUTCFullYear();
  const m = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vnDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns minutes since midnight (0..1439) in Asia/Ho_Chi_Minh timezone.
 */
export function getVietnamMinutesOfDay(nowIso: string = new Date().toISOString()): number {
  const ms = new Date(nowIso).getTime();
  if (!Number.isFinite(ms)) return 0;
  const vnDate = new Date(ms + VN_OFFSET_MS);
  return vnDate.getUTCHours() * 60 + vnDate.getUTCMinutes();
}

/**
 * Strict YYYY-MM-DD validation (checks calendar validity such as Feb 30).
 */
export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const test = new Date(Date.UTC(y, m - 1, d));
  return (
    test.getUTCFullYear() === y &&
    test.getUTCMonth() === m - 1 &&
    test.getUTCDate() === d
  );
}

/**
 * Parses a time slot string such as "09:00 – 10:30", "09:00 - 10:30", or "18:30-20:00".
 */
export function parseTimeSlot(slot: string): ParsedTimeSlot | null {
  if (!slot || typeof slot !== 'string') return null;
  const m = slot.trim().match(/^(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const sh = Number(m[1]);
  const sm = Number(m[2]);
  const eh = Number(m[3]);
  const em = Number(m[4]);
  if (sh < 0 || sh > 23 || eh < 0 || eh > 23 || sm < 0 || sm > 59 || em < 0 || em > 59) {
    return null;
  }
  const startMinutes = sh * 60 + sm;
  const endMinutes = eh * 60 + em;
  if (endMinutes <= startMinutes) return null;
  return {
    startMinutes,
    endMinutes,
    displayLabel: `${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')} – ${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`,
  };
}

/**
 * Checks whether a YYYY-MM-DD + timeSlot is in the past relative to nowIso in Asia/Ho_Chi_Minh.
 */
export function evaluateBookingDateTimeVN(
  dateStr: string,
  timeSlot: string,
  nowIso: string = new Date().toISOString()
): { valid: true; scheduledStartIso: string; normalizedSlot: string } | { valid: false; error: string } {
  if (!isValidDateString(dateStr)) {
    return { valid: false, error: 'Ngày hẹn không hợp lệ. Vui lòng chọn đúng định dạng YYYY-MM-DD.' };
  }
  const parsed = parseTimeSlot(timeSlot);
  if (!parsed) {
    return { valid: false, error: 'Khung giờ không hợp lệ. Vui lòng chọn khung giờ hợp lệ (ví dụ: 09:00 – 10:30).' };
  }

  const todayVN = getVietnamDateString(nowIso);
  const nowMinutesVN = getVietnamMinutesOfDay(nowIso);

  if (dateStr < todayVN) {
    return {
      valid: false,
      error: `Không thể đặt lịch cho ngày đã qua (${dateStr}). Hôm nay là ${todayVN} (giờ Việt Nam).`,
    };
  }

  if (dateStr === todayVN && parsed.startMinutes <= nowMinutesVN) {
    return {
      valid: false,
      error: `Khung giờ ${parsed.displayLabel} hôm nay đã qua hoặc đã bắt đầu (theo giờ Việt Nam). Vui lòng chọn khung giờ khác.`,
    };
  }

  const [y, m, d] = dateStr.split('-').map(Number);
  const sh = Math.floor(parsed.startMinutes / 60);
  const sm = parsed.startMinutes % 60;
  // Convert VN local time (+07:00) to UTC ISO string for business storage
  const utcMs = Date.UTC(y, m - 1, d, sh, sm) - VN_OFFSET_MS;

  return {
    valid: true,
    scheduledStartIso: new Date(utcMs).toISOString(),
    normalizedSlot: parsed.displayLabel,
  };
}

export function formatVietnamDisplayDate(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}
