import React, { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Maximize2,
  Music2,
  X,
} from 'lucide-react';

export type VozMediaKind = 'image' | 'video' | 'audio' | 'file';

export interface VozMediaInfo {
  kind: VozMediaKind;
  extension: string;
  label: string;
}

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'bmp']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogv', '3gp']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'm4a', 'ogg', 'aac', 'opus', 'flac']);

export function isSafeMediaUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return /^(https?:\/\/|data:(image|video|audio|application\/pdf)\/|blob:)/i.test(trimmed);
}

function extractExtension(raw?: string): string {
  if (!raw) return '';
  const withoutQuery = raw.split('?')[0].split('#')[0];
  const lastDot = withoutQuery.lastIndexOf('.');
  if (lastDot < 0) return '';
  return withoutQuery.slice(lastDot + 1).toLowerCase().slice(0, 8);
}

export function detectVozMediaKind(
  mediaUrl?: string,
  mediaName?: string,
  mimeType?: string
): VozMediaInfo {
  const mime = (mimeType || '').toLowerCase();
  const url = (mediaUrl || '').trim().toLowerCase();

  if (mime.startsWith('image/') || url.startsWith('data:image/')) {
    return {
      kind: 'image',
      extension: extractExtension(mediaName) || 'IMG',
      label: 'Foto',
    };
  }
  if (mime.startsWith('video/') || url.startsWith('data:video/')) {
    return {
      kind: 'video',
      extension: extractExtension(mediaName) || 'MP4',
      label: 'Vídeo',
    };
  }
  if (mime.startsWith('audio/') || url.startsWith('data:audio/')) {
    return {
      kind: 'audio',
      extension: extractExtension(mediaName) || 'ÁUDIO',
      label: 'Áudio',
    };
  }

  const ext = extractExtension(mediaName) || extractExtension(mediaUrl);
  if (IMAGE_EXTS.has(ext)) {
    return { kind: 'image', extension: ext.toUpperCase(), label: 'Foto' };
  }
  if (VIDEO_EXTS.has(ext)) {
    return { kind: 'video', extension: ext.toUpperCase(), label: 'Vídeo' };
  }
  if (AUDIO_EXTS.has(ext)) {
    return { kind: 'audio', extension: ext.toUpperCase(), label: 'Áudio' };
  }

  return {
    kind: 'file',
    extension: ext ? ext.toUpperCase() : 'ARQ',
    label: ext === 'pdf' ? 'Documento PDF' : 'Anexo',
  };
}

interface VozMediaViewerProps {
  mediaUrl?: string;
  mediaName?: string;
  mimeType?: string;
  variant?: 'spotlight' | 'admin' | 'compact';
  className?: string;
}

export const VozMediaViewer: React.FC<VozMediaViewerProps> = ({
  mediaUrl,
  mediaName,
  mimeType,
  variant = 'spotlight',
  className = '',
}) => {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [mediaLoadError, setMediaLoadError] = useState(false);

  useEffect(() => {
    setMediaLoadError(false);
  }, [mediaUrl]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen]);

  const hasSafeUrl = isSafeMediaUrl(mediaUrl);
  if (!hasSafeUrl && !mediaName) return null;

  const info = detectVozMediaKind(mediaUrl, mediaName, mimeType);
  const displayName = mediaName || `${info.label} enviado pela comunidade`;
  const isBlobLocal = Boolean(mediaUrl?.startsWith('blob:'));

  // Compact badge/thumbnail for secondary mural grid cards
  if (variant === 'compact') {
    if (info.kind === 'image' && hasSafeUrl && !mediaLoadError) {
      return (
        <div className={`relative w-full h-24 overflow-hidden bg-stone-900 border border-stone-200 ${className}`}>
          <img
            src={mediaUrl}
            alt={displayName}
            loading="lazy"
            onError={() => setMediaLoadError(true)}
            className="w-full h-full object-cover"
          />
          <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 bg-black/75 text-white text-[10px] font-bold uppercase tracking-wider">
            <ImageIcon className="w-2.5 h-2.5" />
            Foto
          </span>
        </div>
      );
    }

    const Icon =
      info.kind === 'video' ? Film : info.kind === 'audio' ? Music2 : FileText;
    return (
      <div
        className={`flex items-center gap-2 px-2.5 py-2 bg-stone-100 border border-stone-200 text-xs text-stone-800 ${className}`}
      >
        <Icon className="w-3.5 h-3.5 text-[#006a4f] shrink-0" />
        <span className="font-semibold truncate">{displayName}</span>
        <span className="ml-auto text-[10px] font-bold uppercase tracking-wider text-stone-500 shrink-0">
          {info.label}
        </span>
      </div>
    );
  }

  // Fallback when only filename exists or media fails to render inline
  if (!hasSafeUrl || mediaLoadError) {
    return (
      <div
        className={`flex flex-wrap items-center justify-between gap-3 p-3.5 bg-stone-100 border border-stone-200 text-xs text-stone-800 ${className}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 bg-[#0d261d] text-white flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-[#111111] truncate">{displayName}</p>
            <p className="text-[11px] text-stone-500">
              {mediaLoadError
                ? 'Não foi possível reproduzir neste navegador.'
                : `${info.label} anexado`}
            </p>
          </div>
        </div>
        {hasSafeUrl && !isBlobLocal && (
          <a
            href={mediaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#006a4f] hover:bg-[#205d39] text-white text-[11px] font-bold uppercase tracking-wider transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Abrir / Baixar
          </a>
        )}
      </div>
    );
  }

  if (info.kind === 'image') {
    const heightClass =
      variant === 'admin' ? 'max-h-72 w-auto max-w-full' : 'w-full max-h-[360px]';
    return (
      <>
        <div className={`relative group overflow-hidden bg-stone-950 border border-stone-200 ${className}`}>
          <img
            src={mediaUrl}
            alt={displayName}
            loading="lazy"
            onClick={() => setLightboxOpen(true)}
            onError={() => setMediaLoadError(true)}
            className={`${heightClass} object-cover mx-auto cursor-zoom-in transition-transform duration-300 group-hover:scale-[1.01]`}
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-2.5 flex items-center justify-between gap-2 text-white">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold truncate">
              <ImageIcon className="w-3.5 h-3.5 text-[#00df72] shrink-0" />
              <span className="truncate">{displayName}</span>
            </span>
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="inline-flex items-center gap-1 px-2 py-1 bg-white/15 hover:bg-white/25 text-[10px] font-bold uppercase tracking-wider shrink-0 transition-colors"
            >
              <Maximize2 className="w-3 h-3" />
              Ampliar
            </button>
          </div>
        </div>

        {lightboxOpen && (
          <div
            className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4"
            onClick={() => setLightboxOpen(false)}
          >
            <button
              type="button"
              aria-label="Fechar imagem"
              onClick={() => setLightboxOpen(false)}
              className="absolute top-4 right-4 w-10 h-10 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <div
              className="max-w-5xl max-h-[90vh] flex flex-col items-center gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={mediaUrl}
                alt={displayName}
                className="max-h-[80vh] max-w-full object-contain border border-white/15"
              />
              <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-white/90">
                <span className="font-medium">{displayName}</span>
                {!isBlobLocal && (
                  <a
                    href={mediaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#006a4f] hover:bg-[#205d39] text-white font-semibold"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Abrir original
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  if (info.kind === 'video') {
    const maxHeight = variant === 'admin' ? 'max-h-72' : 'max-h-[380px]';
    return (
      <div className={`bg-black border border-stone-800 overflow-hidden ${className}`}>
        <video
          src={mediaUrl}
          controls
          playsInline
          preload="metadata"
          onError={() => setMediaLoadError(true)}
          className={`w-full ${maxHeight} bg-black`}
        >
          Seu navegador não suporta a reprodução deste vídeo.
        </video>
        <div className="px-3 py-2 bg-[#0d1914] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-50">
          <span className="inline-flex items-center gap-1.5 font-semibold truncate">
            <Film className="w-3.5 h-3.5 text-[#ff5200] shrink-0" />
            <span className="truncate">{displayName}</span>
          </span>
          {!isBlobLocal && (
            <a
              href={mediaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#00df72] hover:underline font-semibold shrink-0"
            >
              <ExternalLink className="w-3 h-3" />
              Abrir vídeo
            </a>
          )}
        </div>
      </div>
    );
  }

  if (info.kind === 'audio') {
    return (
      <div className={`bg-[#0d261d] text-white border border-[#006a4f] p-3.5 space-y-2.5 ${className}`}>
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-2 font-bold truncate">
            <Music2 className="w-4 h-4 text-[#00df72] shrink-0" />
            <span className="truncate">{displayName}</span>
          </span>
          <span className="px-1.5 py-0.5 bg-white/10 text-[10px] font-bold uppercase tracking-wider shrink-0">
            Áudio
          </span>
        </div>
        <audio
          src={mediaUrl}
          controls
          preload="metadata"
          onError={() => setMediaLoadError(true)}
          className="w-full h-9"
        >
          Seu navegador não suporta a reprodução deste áudio.
        </audio>
      </div>
    );
  }

  // PDF / Document / Other attachment
  return (
    <div
      className={`bg-white border-l-4 border-[#006a4f] border border-stone-200 p-3.5 flex flex-wrap items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 bg-[#0d261d] text-white flex items-center justify-center shrink-0">
          <FileText className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#111111] truncate">{displayName}</p>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#006a4f]">
            {info.label} · {info.extension}
          </p>
        </div>
      </div>
      {!isBlobLocal && (
        <a
          href={mediaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#006a4f] hover:bg-[#205d39] text-white text-[11px] font-bold uppercase tracking-wider transition-colors shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Abrir / Baixar
        </a>
      )}
    </div>
  );
};
