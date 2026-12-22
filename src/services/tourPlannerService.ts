import type { MarketplaceListingView, TourChecklistItem, TourPlan, TourStop } from '../types/domain';
import { haversineDistanceKm } from './locationService';

export const DEFAULT_TOUR_CHECKLIST_LABELS = [
  'Kiểm tra diện tích thực tế',
  'Cửa sổ',
  'Ánh sáng',
  'Điện nước',
  'Nội thất',
  'Khóa cửa',
  'Lối thoát',
  'Tiện ích',
  'Tiếng ồn',
  'Chỗ để xe',
  'Nội quy',
  'Chi phí',
  'Tiền cọc',
  'Điều kiện hoàn cọc',
  'Thời hạn hợp đồng',
];

export function createDefaultTourChecklist(): TourChecklistItem[] {
  return DEFAULT_TOUR_CHECKLIST_LABELS.map((label, idx) => ({
    id: `chk-${idx + 1}`,
    label,
    status: 'unchecked',
  }));
}

/**
 * Nearest-neighbor geographic ordering based strictly on straight-line Haversine distance.
 * Does NOT claim real road routing or travel time optimization.
 */
export function suggestStraightLineTourOrder(
  stops: TourStop[],
  listings: MarketplaceListingView[]
): TourStop[] {
  if (stops.length <= 2) {
    return stops.map((s, idx) => ({ ...s, order: idx + 1 }));
  }

  const withCoords = (stop: TourStop) => {
    const l = listings.find((x) => x.id === stop.listingId);
    if (!l || typeof l.latitude !== 'number' || typeof l.longitude !== 'number') return null;
    return { lat: l.latitude, lng: l.longitude };
  };

  const remaining = [...stops];
  const ordered: TourStop[] = [remaining.shift()!];

  while (remaining.length > 0) {
    const current = ordered[ordered.length - 1];
    const currCoord = withCoords(current);
    if (!currCoord) {
      ordered.push(remaining.shift()!);
      continue;
    }

    let bestIdx = 0;
    let bestDist = Infinity;
    remaining.forEach((candidate, idx) => {
      const cCoord = withCoords(candidate);
      if (!cCoord) return;
      const d = haversineDistanceKm(currCoord.lat, currCoord.lng, cCoord.lat, cCoord.lng);
      if (d !== null && d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    ordered.push(remaining.splice(bestIdx, 1)[0]);
  }

  return ordered.map((s, idx) => ({ ...s, order: idx + 1 }));
}

function escapeIcsText(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function toIcsUtcStamp(dateStr: string, hhmm: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  // Convert Asia/Ho_Chi_Minh (+07:00) to UTC
  const dt = new Date(Date.UTC(y, m - 1, d, (hh || 9) - 7, mm || 0));
  return dt.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

export function generateTourPlanIcs(plan: TourPlan, listings: MarketplaceListingView[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NESTRA//Room Tour Planner v1.2//VI',
    'CALSCALE:GREGORIAN',
  ];

  const ordered = [...plan.stops].sort((a, b) => a.order - b.order);
  ordered.forEach((stop) => {
    const l = listings.find((x) => x.id === stop.listingId);
    const startMatch = stop.timeSlot.match(/(\d{1,2}:\d{2})/);
    const startTime = startMatch ? startMatch[1] : '09:00';
    const dtStart = toIcsUtcStamp(stop.scheduledDate, startTime);
    const startMs = new Date(
      Date.UTC(
        Number(stop.scheduledDate.slice(0, 4)),
        Number(stop.scheduledDate.slice(5, 7)) - 1,
        Number(stop.scheduledDate.slice(8, 10)),
        Number(startTime.slice(0, 2)) - 7,
        Number(startTime.slice(3, 5))
      )
    ).getTime();
    const dtEnd = new Date(startMs + stop.durationMinutes * 60_000).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${stop.listingId}-${stop.scheduledDate}@nestra.asia`);
    lines.push(`DTSTART:${dtStart}`);
    lines.push(`DTEND:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcsText(`Xem phòng #${stop.order}: ${l?.title || stop.listingId}`)}`);
    lines.push(`LOCATION:${escapeIcsText(l ? `${l.address}, ${l.city}` : '')}`);
    lines.push(`DESCRIPTION:${escapeIcsText(stop.note || 'Kế hoạch xem phòng tạo bởi NESTRA Tour Planner')}`);
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
