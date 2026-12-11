import { upload } from '@vercel/blob/client';
import type { MediaCategory } from '../types/portal';

export type CompressionQuality = 'alta' | 'equilibrada' | 'economica';
export type ImageTargetSize = 'miniatura' | 'card' | 'noticia' | 'capa';

export const QUALITY_MAP: Record<CompressionQuality, number> = {
  alta: 0.9,
  equilibrada: 0.78,
  economica: 0.6,
};

export const TARGET_WIDTH_MAP: Record<ImageTargetSize, number> = {
  miniatura: 400,
  card: 800,
  noticia: 1280,
  capa: 1920,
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
    .slice(0, 60);
  return ext ? `${base || 'arquivo'}.${ext}` : base || 'arquivo';
}

export function validateFileSecurity(file: File, maxSizeMb = 50): string | null {
  const lower = file.name.toLowerCase();
  const forbidden = ['.exe', '.bat', '.cmd', '.sh', '.js', '.html', '.htm', '.php', '.svg'];
  if (forbidden.some((ext) => lower.endsWith(ext))) {
    return 'Tipo de arquivo bloqueado por política de segurança.';
  }
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(file.type)) {
    return `Formato não autorizado (${file.type || 'desconhecido'}). Utilize JPG, PNG, WebP, AVIF, MP4, WebM ou PDF.`;
  }
  if (file.size > maxSizeMb * 1024 * 1024) {
    return `Arquivo excede o limite máximo de ${maxSizeMb} MB.`;
  }
  return null;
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

  // Image automatic compression & EXIF stripping via Canvas
  if (file.type.startsWith('image/')) {
    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
        el.src = imgUrl;
      });

      const maxWidth = TARGET_WIDTH_MAP[targetSize];
      let targetW = img.naturalWidth;
      let targetH = img.naturalHeight;

      if (targetW > maxWidth) {
        const ratio = maxWidth / targetW;
        targetW = maxWidth;
        targetH = Math.round(targetH * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Contexto gráfico indisponível no navegador.');
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const qValue = QUALITY_MAP[quality];
      const outputMime = 'image/webp';
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error('Falha na compressão da imagem.'));
          },
          outputMime,
          qValue
        );
      });

      // Keep smaller file if original is already hyper-optimized
      const useCompressed = blob.size < file.size;
      const finalBlob = useCompressed ? blob : file;
      const safeName = sanitizeFileName(file.name).replace(/\.[a-z0-9]+$/, '.webp');
      const processedFile = new File([finalBlob], useCompressed ? safeName : sanitizeFileName(file.name), {
        type: useCompressed ? outputMime : file.type,
      });

      const originalSize = file.size;
      const finalSize = processedFile.size;
      const bytesSaved = Math.max(0, originalSize - finalSize);
      const percentSaved = originalSize > 0 ? Math.round((bytesSaved / originalSize) * 100) : 0;

      return {
        originalFile: file,
        processedFile,
        previewUrl: URL.createObjectURL(processedFile),
        originalSize,
        finalSize,
        bytesSaved,
        percentSaved,
        width: targetW,
        height: targetH,
        quality,
        targetSize,
      };
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  }

  // Video inspection (no heavy client transcoding that freezes mobile/desktop)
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

    const rec =
      file.size > 25 * 1024 * 1024
        ? 'Arquivo acima de 25 MB. Recomendamos MP4 (H.264, 720p) ou publicação via YouTube (@FolhaSerranaTV) para economia de banda.'
        : 'Formato compatível para Web TV e portal.';

    return {
      originalFile: file,
      processedFile: file,
      previewUrl: vidUrl,
      originalSize: file.size,
      finalSize: file.size,
      bytesSaved: 0,
      percentSaved: 0,
      width,
      height,
      durationSeconds,
      quality,
      targetSize,
      videoRecommendation: rec,
    };
  }

  // PDF Document
  return {
    originalFile: file,
    processedFile: file,
    previewUrl: '',
    originalSize: file.size,
    finalSize: file.size,
    bytesSaved: 0,
    percentSaved: 0,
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
}): Promise<{ url: string; storedName: string }> {
  const quotaBytes = options.quotaMb * 1024 * 1024;
  if (options.currentUsedBytes + options.file.size > quotaBytes) {
    throw new Error(
      `Limite de armazenamento atingido (${options.quotaMb} MB configurados). Libere espaço no Gerenciador de Mídia ou amplie a cota.`
    );
  }

  const storedName = `${Date.now()}-${sanitizeFileName(options.file.name)}`;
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
