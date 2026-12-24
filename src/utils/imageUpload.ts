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

/**
 * Inspect binary file magic bytes to prevent renamed non-image uploads (e.g., HTML/SVG/JS disguised as .jpg).
 */
export function detectImageMimeFromMagicBytes(bytes: Uint8Array): (typeof ALLOWED_UPLOAD_IMAGE_TYPES)[number] | null {
  if (!bytes || bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  // AVIF / HEIF ISO BMFF: ....ftyp(avif|avis|mif1)
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (brand === 'avif' || brand === 'avis' || brand === 'mif1' || brand === 'msf1') {
      return 'image/avif';
    }
  }
  return null;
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

export async function validateImageContent(
  file: Blob & { type: string; size: number },
  lang: 'vi' | 'en' = 'vi'
): Promise<{ ok: true; detectedMime: string } | { ok: false; error: string }> {
  const basic = validateImageFile(file, lang);
  if (!basic.ok) return basic;
  try {
    const slice = file.slice(0, 16);
    const buffer = await slice.arrayBuffer();
    const detected = detectImageMimeFromMagicBytes(new Uint8Array(buffer));
    if (!detected) {
      return {
        ok: false,
        error:
          lang === 'en'
            ? 'File content does not match a valid JPG, PNG, WebP, or AVIF image.'
            : 'Nội dung tệp không phải ảnh JPG, PNG, WebP hoặc AVIF hợp lệ.',
      };
    }
    return { ok: true, detectedMime: detected };
  } catch {
    return {
      ok: false,
      error:
        lang === 'en'
          ? 'Unable to verify image binary header.'
          : 'Không thể kiểm tra nội dung tệp ảnh.',
    };
  }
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

export async function compressImageFileForUpload(
  file: File,
  options: { maxDimension?: number; quality?: number } = {}
): Promise<File> {
  if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof URL === 'undefined') {
    return file;
  }
  const maxDimension = options.maxDimension ?? 1600;
  const quality = options.quality ?? 0.82;
  const objUrl = URL.createObjectURL(file);
  try {
    const compressedBlob = await new Promise<Blob | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const w = img.naturalWidth || img.width;
          const h = img.naturalHeight || img.height;
          const largest = Math.max(w, h);
          const scale = largest > maxDimension ? maxDimension / largest : 1;
          const targetW = Math.max(1, Math.round(w * scale));
          const targetH = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          canvas.toBlob((blob) => resolve(blob), 'image/webp', quality);
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = objUrl;
    });
    if (compressedBlob && compressedBlob.size > 0 && compressedBlob.size < file.size) {
      const safeName = file.name.replace(/\.[^.]+$/, '') || 'photo';
      return new File([compressedBlob], `${safeName}.webp`, { type: 'image/webp' });
    }
    return file;
  } finally {
    URL.revokeObjectURL(objUrl);
  }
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
