import { upload } from '@vercel/blob/client';
import type { MediaCategory } from '../types/portal';

export type CompressionQuality = 'alta' | 'equilibrada' | 'economica' | 'ultra';
export type ImageTargetSize = 'miniatura' | 'card' | 'noticia' | 'capa';

export const QUALITY_MAP: Record<CompressionQuality, number> = {
  alta: 0.88,
  equilibrada: 0.74,
  economica: 0.58,
  ultra: 0.44,
};

export const TARGET_WIDTH_MAP: Record<ImageTargetSize, number> = {
  miniatura: 360,
  card: 720,
  noticia: 1080,
  capa: 1440,
};

// Target byte ceilings for Vercel Blob CDN uploads (sharp visuals, tiny bandwidth)
export const BLOB_MAX_BYTES_MAP: Record<ImageTargetSize, number> = {
  miniatura: 28 * 1024,
  card: 72 * 1024,
  noticia: 120 * 1024,
  capa: 180 * 1024,
};

// Strict base64 character caps when inline fallback inside Firestore is needed.
// Keeps docs well below 1 MiB and slashes Firestore Enterprise 4 KiB read / 1 KiB write units.
export const INLINE_MAX_DATA_URL_CHARS_MAP: Record<ImageTargetSize, number> = {
  miniatura: 22000, // ~16 KB binary
  card: 38000, // ~28 KB binary
  noticia: 58000, // ~43 KB binary
  capa: 72000, // ~54 KB binary
};

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'video/mp4',
  'video/webm',
  'application/pdf',
]);

export interface ProcessedFilePreview {
  originalFile: File;
  processedFile: File;
  previewUrl: string;
  originalSize: number;
  finalSize: number;
  bytesSaved: number;
  percentSaved: number;
  contentHash?: string;
  firestoreReadUnitsSaved?: number;
  width?: number;
  height?: number;
  durationSeconds?: number;
  quality: CompressionQuality;
  targetSize: ImageTargetSize;
  videoRecommendation?: string;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function estimateUtf8Bytes(text: string): number {
  if (!text) return 0;
  try {
    return new TextEncoder().encode(text).length;
  } catch {
    return text.length;
  }
}

export function estimateDocBytes(value: unknown): number {
  try {
    return estimateUtf8Bytes(JSON.stringify(value));
  } catch {
    return 0;
  }
}

export function estimateDataUrlBytes(url?: string): number {
  if (!url || !url.startsWith('data:')) return 0;
  const commaIdx = url.indexOf(',');
  if (commaIdx < 0) return 0;
  const b64 = url.slice(commaIdx + 1);
  return Math.round((b64.length * 3) / 4);
}

// Firebase Enterprise Edition billing unit sizing:
// 1 read unit = up to 4 KiB; 1 write unit = up to 1 KiB.
export function calculateFirestoreUnits(bytes: number): { readUnits: number; writeUnits: number } {
  const safe = Math.max(0, bytes);
  if (safe === 0) return { readUnits: 0, writeUnits: 0 };
  return {
    readUnits: Math.ceil(safe / 4096),
    writeUnits: Math.ceil(safe / 1024),
  };
}

export async function computeContentHash(blob: Blob): Promise<string> {
  try {
    const buffer = await blob.arrayBuffer();
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      const bytes = new Uint8Array(digest);
      let hex = '';
      for (let i = 0; i < 8; i += 1) {
        hex += bytes[i].toString(16).padStart(2, '0');
      }
      return hex;
    }
  } catch {
    // fallback below
  }
  return `${blob.size.toString(36)}-${(blob.type || 'bin').replace(/[^a-z0-9]/gi, '').slice(0, 6)}`;
}

export function sanitizeFileName(name: string): string {
  const parts = name.split('.');
  const ext = parts.length > 1 ? parts.pop()?.toLowerCase() || '' : '';
  const base = parts
    .join('-')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 56);
  return ext ? `${base || 'arquivo'}.${ext}` : base || 'arquivo';
}

export function validateFileSecurity(file: File, maxSizeMb = 25): string | null {
  const lower = file.name.toLowerCase();
  const forbidden = ['.exe', '.bat', '.cmd', '.sh', '.js', '.html', '.htm', '.php', '.svg'];
  if (forbidden.some((ext) => lower.endsWith(ext))) {
    return 'Tipo de arquivo bloqueado por política de segurança.';
  }
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(file.type)) {
    return `Formato não autorizado (${file.type || 'desconhecido'}). Utilize JPG, PNG, WebP, AVIF, MP4, WebM ou PDF.`;
  }
  if (file.size > maxSizeMb * 1024 * 1024) {
    return `Arquivo excede o limite máximo de ${maxSizeMb} MB para manter a cota da Vercel segura.`;
  }
  return null;
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    } catch {
      resolve(null);
    }
  });
}

async function encodeCanvasSmallest(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<{ blob: Blob; mime: string }> {
  const [webpBlob, jpegBlob] = await Promise.all([
    canvasToBlob(canvas, 'image/webp', quality),
    canvasToBlob(canvas, 'image/jpeg', quality),
  ]);

  if (webpBlob && jpegBlob) {
    return webpBlob.size <= jpegBlob.size
      ? { blob: webpBlob, mime: 'image/webp' }
      : { blob: jpegBlob, mime: 'image/jpeg' };
  }
  if (webpBlob) return { blob: webpBlob, mime: 'image/webp' };
  if (jpegBlob) return { blob: jpegBlob, mime: 'image/jpeg' };
  throw new Error('Falha ao codificar imagem comprimida.');
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    el.src = src;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Falha ao converter imagem comprimida.'));
    reader.readAsDataURL(blob);
  });
}

export interface AdaptiveCompressOptions {
  maxWidth: number;
  maxBytes: number;
  startQuality?: number;
  minQuality?: number;
  minWidth?: number;
}

export async function compressImageToTarget(
  img: HTMLImageElement,
  options: AdaptiveCompressOptions
): Promise<{ blob: Blob; mime: string; width: number; height: number; qualityUsed: number }> {
  const naturalW = Math.max(1, img.naturalWidth || img.width || 1);
  const naturalH = Math.max(1, img.naturalHeight || img.height || 1);
  const minW = Math.max(180, Math.min(options.minWidth ?? 320, naturalW));
  const minQ = Math.max(0.32, options.minQuality ?? 0.42);
  let width = Math.min(naturalW, options.maxWidth);
  let quality = Math.min(0.92, Math.max(minQ, options.startQuality ?? 0.76));

  let best: { blob: Blob; mime: string; width: number; height: number; qualityUsed: number } | null =
    null;

  for (let pass = 0; pass < 7; pass += 1) {
    const height = Math.max(1, Math.round((naturalH / naturalW) * width));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Contexto gráfico indisponível no navegador.');
    ctx.drawImage(img, 0, 0, width, height);

    const encoded = await encodeCanvasSmallest(canvas, quality);
    if (!best || encoded.blob.size < best.blob.size) {
      best = { blob: encoded.blob, mime: encoded.mime, width, height, qualityUsed: quality };
    }

    if (encoded.blob.size <= options.maxBytes) {
      return best;
    }

    if (quality > minQ + 0.05) {
      quality = Math.max(minQ, Number((quality - 0.1).toFixed(2)));
    } else if (width > minW) {
      width = Math.max(minW, Math.round(width * 0.82));
    } else {
      break;
    }
  }

  return best!;
}

export async function compressDataUrlForFirestore(
  dataUrl: string,
  targetSize: ImageTargetSize = 'noticia',
  maxCharsOverride?: number
): Promise<{
  dataUrl: string;
  originalBytes: number;
  finalBytes: number;
  savedBytes: number;
  percentSaved: number;
  changed: boolean;
}> {
  const originalBytes = estimateUtf8Bytes(dataUrl);
  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    return {
      dataUrl,
      originalBytes,
      finalBytes: originalBytes,
      savedBytes: 0,
      percentSaved: 0,
      changed: false,
    };
  }

  const maxChars = maxCharsOverride ?? INLINE_MAX_DATA_URL_CHARS_MAP[targetSize];
  const maxBinaryBytes = Math.max(8 * 1024, Math.floor((maxChars - 32) * 0.75));
  const img = await loadImageElement(dataUrl);
  const result = await compressImageToTarget(img, {
    maxWidth: TARGET_WIDTH_MAP[targetSize],
    maxBytes: maxBinaryBytes,
    startQuality: targetSize === 'capa' ? 0.72 : 0.68,
    minQuality: 0.38,
    minWidth: targetSize === 'miniatura' ? 220 : 320,
  });

  const nextDataUrl = await blobToDataUrl(result.blob);
  const finalBytes = estimateUtf8Bytes(nextDataUrl);
  if (finalBytes >= originalBytes) {
    return {
      dataUrl,
      originalBytes,
      finalBytes: originalBytes,
      savedBytes: 0,
      percentSaved: 0,
      changed: false,
    };
  }

  const savedBytes = originalBytes - finalBytes;
  return {
    dataUrl: nextDataUrl,
    originalBytes,
    finalBytes,
    savedBytes,
    percentSaved: originalBytes > 0 ? Math.round((savedBytes / originalBytes) * 100) : 0,
    changed: true,
  };
}

export async function compressFileForInlineFirestore(
  file: File,
  targetSize: ImageTargetSize = 'noticia',
  maxCharsOverride?: number
): Promise<{ dataUrl: string; finalBytes: number; mime: string }> {
  const maxChars = maxCharsOverride ?? INLINE_MAX_DATA_URL_CHARS_MAP[targetSize];
  const maxBinaryBytes = Math.max(8 * 1024, Math.floor((maxChars - 32) * 0.75));
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const result = await compressImageToTarget(img, {
      maxWidth: TARGET_WIDTH_MAP[targetSize],
      maxBytes: maxBinaryBytes,
      startQuality: 0.68,
      minQuality: 0.38,
      minWidth: targetSize === 'miniatura' ? 220 : 320,
    });
    const dataUrl = await blobToDataUrl(result.blob);
    return { dataUrl, finalBytes: result.blob.size, mime: result.mime };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function processDeviceFile(
  file: File,
  quality: CompressionQuality = 'equilibrada',
  targetSize: ImageTargetSize = 'noticia'
): Promise<ProcessedFilePreview> {
  const secError = validateFileSecurity(file);
  if (secError) {
    throw new Error(secError);
  }

  if (file.type.startsWith('image/')) {
    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await loadImageElement(imgUrl);
      const qValue = QUALITY_MAP[quality];
      const baseMaxBytes = BLOB_MAX_BYTES_MAP[targetSize];
      const adjustedMaxBytes =
        quality === 'alta'
          ? Math.round(baseMaxBytes * 1.45)
          : quality === 'economica'
          ? Math.round(baseMaxBytes * 0.72)
          : quality === 'ultra'
          ? Math.round(baseMaxBytes * 0.48)
          : baseMaxBytes;

      const compressed = await compressImageToTarget(img, {
        maxWidth: TARGET_WIDTH_MAP[targetSize],
        maxBytes: adjustedMaxBytes,
        startQuality: qValue,
        minQuality: quality === 'ultra' ? 0.36 : 0.44,
        minWidth: targetSize === 'miniatura' ? 220 : 340,
      });

      const useCompressed = compressed.blob.size < file.size;
      const finalBlob = useCompressed ? compressed.blob : file;
      const finalMime = useCompressed ? compressed.mime : file.type;
      const ext = finalMime === 'image/webp' ? '.webp' : finalMime === 'image/jpeg' ? '.jpg' : '';
      const baseSafe = sanitizeFileName(file.name);
      const safeName = useCompressed && ext ? baseSafe.replace(/\.[a-z0-9]+$/, ext) : baseSafe;

      const processedFile = new File([finalBlob], safeName, {
        type: finalMime,
      });
      const contentHash = await computeContentHash(processedFile);

      const originalSize = file.size;
      const finalSize = processedFile.size;
      const bytesSaved = Math.max(0, originalSize - finalSize);
      const percentSaved = originalSize > 0 ? Math.round((bytesSaved / originalSize) * 100) : 0;
      const origUnits = calculateFirestoreUnits(Math.round(originalSize * 1.33)).readUnits;
      const finalUnits = calculateFirestoreUnits(Math.round(finalSize * 1.33)).readUnits;

      return {
        originalFile: file,
        processedFile,
        previewUrl: URL.createObjectURL(processedFile),
        originalSize,
        finalSize,
        bytesSaved,
        percentSaved,
        contentHash,
        firestoreReadUnitsSaved: Math.max(0, origUnits - finalUnits),
        width: compressed.width,
        height: compressed.height,
        quality,
        targetSize,
      };
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  }

  if (file.type.startsWith('video/')) {
    const vidUrl = URL.createObjectURL(file);
    let durationSeconds = 0;
    let width = 0;
    let height = 0;
    try {
      const meta = await new Promise<{ duration: number; width: number; height: number }>((resolve) => {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.onloadedmetadata = () => {
          resolve({
            duration: Math.round(video.duration || 0),
            width: video.videoWidth || 0,
            height: video.videoHeight || 0,
          });
        };
        video.onerror = () => resolve({ duration: 0, width: 0, height: 0 });
        video.src = vidUrl;
      });
      durationSeconds = meta.duration;
      width = meta.width;
      height = meta.height;
    } catch {
      // Ignore metadata error
    }

    const contentHash = await computeContentHash(file);
    const rec =
      file.size > 12 * 1024 * 1024
        ? 'Vídeo acima de 12 MB. Recomendamos MP4 720p comprimido ou link do YouTube (@FolhaSerranaTV) para não esgotar a cota gratuita da Vercel.'
        : 'Formato compacto compatível com o portal e Vercel Blob.';

    return {
      originalFile: file,
      processedFile: file,
      previewUrl: vidUrl,
      originalSize: file.size,
      finalSize: file.size,
      bytesSaved: 0,
      percentSaved: 0,
      contentHash,
      width,
      height,
      durationSeconds,
      quality,
      targetSize,
      videoRecommendation: rec,
    };
  }

  const contentHash = await computeContentHash(file);
  return {
    originalFile: file,
    processedFile: file,
    previewUrl: '',
    originalSize: file.size,
    finalSize: file.size,
    bytesSaved: 0,
    percentSaved: 0,
    contentHash,
    quality,
    targetSize,
  };
}

export async function uploadToVercelBlob(options: {
  file: File;
  category: MediaCategory;
  bearerToken: string;
  currentUsedBytes: number;
  quotaMb: number;
  contentHash?: string;
}): Promise<{ url: string; storedName: string }> {
  const quotaBytes = options.quotaMb * 1024 * 1024;
  if (options.currentUsedBytes + options.file.size > quotaBytes) {
    throw new Error(
      `Limite de armazenamento atingido (${options.quotaMb} MB configurados). Libere espaço no Gerenciador de Mídia ou amplie a cota.`
    );
  }

  const hashPrefix = options.contentHash
    ? options.contentHash.slice(0, 12)
    : Date.now().toString(36);
  const storedName = `${hashPrefix}-${sanitizeFileName(options.file.name)}`;
  const pathname = `folha-serrana/${options.category}/${storedName}`;

  const blob = await upload(pathname, options.file, {
    access: 'public',
    handleUploadUrl: '/api/blob/upload',
    headers: {
      Authorization: `Bearer ${options.bearerToken}`,
    },
    multipart: options.file.size > 4.5 * 1024 * 1024,
  });

  return {
    url: blob.url,
    storedName,
  };
}
