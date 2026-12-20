export function toSlug(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

export function buildListingUrl(slug: string): string {
  if (typeof window === 'undefined') return `/phong/${slug}`;
  return `${window.location.origin}/phong/${slug}`;
}

export function formatRelativeTimeVi(isoTimestamp: string, nowMs: number = Date.now()): string {
  const ts = new Date(isoTimestamp).getTime();
  if (!Number.isFinite(ts)) return 'Không rõ';
  const diffHours = Math.max(0, Math.floor((nowMs - ts) / 3_600_000));
  if (diffHours < 1) return 'Vừa cập nhật';
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Hôm qua';
  return `${diffDays} ngày trước`;
}
