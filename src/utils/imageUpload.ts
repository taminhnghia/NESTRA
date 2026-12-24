export const ALLOWED_UPLOAD_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const;

export const MAX_UPLOAD_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB (matches Supabase Storage bucket limit)
export const MAX_LISTING_IMAGES = 6;

const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp|avif);base64,[A-Za-z0-9+/=]+$/i;

export function isSafeImageUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (SAFE_DATA_IMAGE_RE.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateImageFile(
  file: { type: string; size: number },
  lang: 'vi' | 'en' = 'vi'
): { ok: true } | { ok: false; error: string } {
  const mime = (file.type || '').toLowerCase();
  if (!(ALLOWED_UPLOAD_IMAGE_TYPES as readonly string[]).includes(mime)) {
    return {
      ok: false,
      error:
        lang === 'en'
          ? 'Only JPG, PNG, WebP, or AVIF images are supported.'
          : 'Chỉ hỗ trợ ảnh định dạng JPG, PNG, WebP hoặc AVIF.',
    };
  }
  if (!file.size || file.size <= 0 || file.size > MAX_UPLOAD_IMAGE_BYTES) {
    return {
      ok: false,
      error:
        lang === 'en'
          ? 'Each image must be between 1 byte and 5 MB.'
          : 'Mỗi ảnh phải có dung lượng tối đa 5 MB.',
    };
  }
  return { ok: true };
}

export function normalizeListingImages(
  images: string[] | undefined,
  fallbackImageUrl: string,
  maxCount: number = MAX_LISTING_IMAGES
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const candidates = [...(images || []), fallbackImageUrl];
  for (const raw of candidates) {
    const cleaned = (raw || '').trim();
    if (!cleaned || !isSafeImageUrl(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
    if (result.length >= maxCount) break;
  }
  return result.length > 0 ? result : [fallbackImageUrl];
}

export async function readImageAsOptimizedDataUrl(
  file: File,
  options: { maxDimension?: number; quality?: number } = {}
): Promise<string> {
  const maxDimension = options.maxDimension ?? 1280;
  const quality = options.quality ?? 0.8;

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Invalid image read result.'));
    };
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return rawDataUrl;
  }

  return await new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const largest = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const scale = largest > maxDimension ? maxDimension / largest : 1;
        const targetW = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
        const targetH = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/webp', quality);
        resolve(SAFE_DATA_IMAGE_RE.test(compressed) ? compressed : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
