import React, { useRef, useState } from 'react';
import { Check, FileUp, Image as ImageIcon, Loader2, Sparkles, Upload, X } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  calculateFirestoreUnits,
  compressFileForInlineFirestore,
  estimateUtf8Bytes,
  formatBytes,
  INLINE_MAX_DATA_URL_CHARS_MAP,
  processDeviceFile,
  uploadToVercelBlob,
  type CompressionQuality,
  type ImageTargetSize,
  type ProcessedFilePreview,
} from '../lib/mediaProcessor';
import type { MediaAsset, MediaCategory } from '../types/portal';

interface DeviceUploadFieldProps {
  label?: string;
  category: MediaCategory;
  currentUrl?: string;
  multiple?: boolean;
  accept?: string;
  defaultTargetSize?: ImageTargetSize;
  maxDataUrlChars?: number;
  helperText?: string;
  referenceId?: string;
  visibility?: 'public' | 'private';
  onUploaded: (url: string, asset: MediaAsset) => void;
}

export const DeviceUploadField: React.FC<DeviceUploadFieldProps> = ({
  label = 'Imagem ou Mídia',
  category,
  currentUrl,
  multiple = false,
  accept = 'image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,application/pdf',
  defaultTargetSize = 'noticia',
  maxDataUrlChars,
  helperText,
  referenceId,
  visibility = 'public',
  onUploaded,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { state, adminSession, saveItem } = usePortal();
  const [quality, setQuality] = useState<CompressionQuality>('equilibrada');
  const [targetSize, setTargetSize] = useState<ImageTargetSize>(defaultTargetSize);
  const [previews, setPreviews] = useState<ProcessedFilePreview[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const usedBytes = state.media
    .filter((m) => m.status === 'active')
    .reduce((acc, m) => acc + (m.finalSize || 0), 0);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setSuccessMsg(null);
    try {
      const processed: ProcessedFilePreview[] = [];
      for (const file of Array.from(fileList)) {
        const res = await processDeviceFile(file, quality, targetSize);
        processed.push(res);
      }
      setPreviews(processed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar arquivo.');
    }
  };

  const handleUploadNow = async () => {
    if (previews.length === 0) return;
    setUploading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const token = adminSession?.token || '';
      const quotaMb = state.settings.blobQuotaMb || 1024;
      // Dynamic byte ceiling tuned for both Vercel Blob and Firestore free tier
      const effectiveMaxInlineChars = maxDataUrlChars
        ? Math.min(maxDataUrlChars, 115000)
        : INLINE_MAX_DATA_URL_CHARS_MAP[targetSize];

      let uploadedCount = 0;
      let reusedCount = 0;
      let inlineCount = 0;
      let totalFinalBytes = 0;

      for (const item of previews) {
        let url = '';
        let storedName = `${Date.now()}-${item.processedFile.name}`;
        let finalBytes = item.finalSize;
        let usedBlob = false;
        let reusedExisting = false;

        // Deduplication: if an identical compressed file is already in Vercel Blob, reuse its URL
        const hashPrefix = item.contentHash ? item.contentHash.slice(0, 12) : '';
        if (hashPrefix) {
          const existing = state.media.find(
            (m) =>
              m.status === 'active' &&
              m.url &&
              !m.url.startsWith('data:') &&
              (m.storedName || '').startsWith(`${hashPrefix}-`)
          );
          if (existing?.url) {
            url = existing.url;
            storedName = existing.storedName;
            finalBytes = existing.finalSize || item.finalSize;
            usedBlob = true;
            reusedExisting = true;
            reusedCount += 1;
            onUploaded(url, existing);
            uploadedCount += 1;
            totalFinalBytes += finalBytes;
            continue;
          }
        }

        try {
          const uploaded = await uploadToVercelBlob({
            file: item.processedFile,
            category,
            bearerToken: token,
            currentUsedBytes: usedBytes,
            quotaMb,
            contentHash: item.contentHash,
          });
          url = uploaded.url;
          storedName = uploaded.storedName;
          usedBlob = true;
        } catch (blobErr) {
          if (item.processedFile.type.startsWith('image/')) {
            const inline = await compressFileForInlineFirestore(
              item.processedFile,
              targetSize,
              effectiveMaxInlineChars
            );
            url = inline.dataUrl;
            finalBytes = estimateUtf8Bytes(url);
            inlineCount += 1;
          } else if (item.processedFile.type.startsWith('video/')) {
            throw new Error(
              'Para enviar vídeos MP4/WebM diretamente do celular ou computador na nuvem, configure a variável BLOB_READ_WRITE_TOKEN na Vercel (Armazenamento Vercel Blob). Enquanto isso, você pode colar o link do YouTube, Vimeo ou vídeo MP4 direto no campo de URL ao lado.'
            );
          } else {
            throw blobErr;
          }
        }

        const assetPayload: MediaAsset = {
          originalName: item.originalFile.name,
          storedName,
          url,
          mimeType: item.processedFile.type || 'application/octet-stream',
          originalSize: item.originalSize,
          finalSize: finalBytes,
          category,
          visibility,
          referenceId,
          uploadedBy: adminSession?.email || 'admin',
          status: 'active',
          createdAt: new Date().toISOString(),
        };

        // Only write a metadata doc to Firestore `media` when stored on Vercel Blob.
        // For inline `data:` fallbacks, avoid duplicating the same base64 payload in two collections!
        if (usedBlob && !reusedExisting) {
          const saved = await saveItem<MediaAsset>(
            'media',
            'media',
            assetPayload,
            `Upload de mídia (${category})`
          );
          onUploaded(url, saved);
        } else {
          onUploaded(url, assetPayload);
        }

        uploadedCount += 1;
        totalFinalBytes += finalBytes;
      }

      const units = calculateFirestoreUnits(totalFinalBytes);
      if (reusedCount > 0 && reusedCount === uploadedCount) {
        setSuccessMsg(
          `Arquivo idêntico detectado — URL reutilizada sem duplicar espaço na Vercel nem no Firestore!`
        );
      } else if (inlineCount > 0) {
        setSuccessMsg(
          `${uploadedCount} arquivo(s) ultracomprimido(s) (${formatBytes(totalFinalBytes)} · ~${units.readUnits} unid. leitura no Firestore, sem duplicar na coleção de mídia).`
        );
      } else {
        setSuccessMsg(
          `${uploadedCount} arquivo(s) enviado(s) com compressão (${formatBytes(totalFinalBytes)} no Vercel Blob · 0 KB de imagem no Firestore)!`
        );
      }
      setPreviews([]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao enviar arquivo. Verifique se BLOB_READ_WRITE_TOKEN está configurado.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="border border-stone-200 rounded-xl p-4 bg-white space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-[#222222]">{label}</span>
        <div className="flex items-center gap-2 text-xs">
          <select
            value={quality}
            onChange={(e) => setQuality(e.target.value as CompressionQuality)}
            className="border border-stone-200 rounded-md px-2 py-1 text-stone-700 bg-stone-50"
            title="Qualidade de compressão"
          >
            <option value="alta">Alta (Compacta)</option>
            <option value="equilibrada">Equilibrada (Padrão)</option>
            <option value="economica">Econômica (Mais Leve)</option>
            <option value="ultra">Ultra Leve (Cota Mínima)</option>
          </select>
          <select
            value={targetSize}
            onChange={(e) => setTargetSize(e.target.value as ImageTargetSize)}
            className="border border-stone-200 rounded-md px-2 py-1 text-stone-700 bg-stone-50"
            title="Dimensão máxima otimizada"
          >
            <option value="miniatura">Miniatura (360px)</option>
            <option value="card">Card (720px)</option>
            <option value="noticia">Notícia (1080px)</option>
            <option value="capa">Capa (1440px)</option>
          </select>
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors ${
          isDragging ? 'border-[#205d39] bg-emerald-50/40' : 'border-stone-200 bg-stone-50/60'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={(e) => void handleFiles(e.target.files)}
          className="hidden"
        />

        <div className="flex flex-col items-center gap-2">
          <FileUp className="w-6 h-6 text-[#205d39]" />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="px-4 py-2 bg-[#006a4f] text-white text-xs font-semibold rounded-lg hover:bg-[#205d39] transition-colors whitespace-nowrap"
          >
            SELECIONAR ARQUIVO DO DISPOSITIVO
          </button>
          <p className="text-xs text-stone-500">
            {helperText ||
              'Celular, computador ou arraste e solte aqui · Compressão adaptativa WebP/JPEG com deduplicação'}
          </p>
        </div>
      </div>

      {currentUrl && previews.length === 0 && (
        <div className="flex items-center gap-3 p-2 bg-stone-50 rounded-lg border border-stone-200">
          {currentUrl.match(/\.(mp4|webm)/i) ? (
            <div className="w-14 h-14 rounded bg-stone-800 text-white flex items-center justify-center text-xs">
              Vídeo
            </div>
          ) : (
            <img
              src={currentUrl}
              alt="Arquivo atual"
              referrerPolicy="no-referrer"
              className={`w-14 h-14 rounded border border-stone-200 ${
                category === 'logotipos' ? 'object-contain bg-white p-1' : 'object-cover'
              }`}
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-stone-800 truncate">
              {currentUrl.startsWith('data:')
                ? `Imagem inline otimizada (${formatBytes(estimateUtf8Bytes(currentUrl))})`
                : 'Arquivo vinculado (CDN externa)'}
            </p>
            <p className="text-[11px] text-stone-500 truncate">{currentUrl}</p>
          </div>
        </div>
      )}

      {previews.length > 0 && (
        <div className="space-y-2 border-t border-stone-200 pt-3">
          {previews.map((p, idx) => (
            <div
              key={`${p.originalFile.name}-${idx}`}
              className="flex items-center gap-3 p-2.5 bg-stone-50 rounded-lg border border-stone-200"
            >
              {p.previewUrl && p.processedFile.type.startsWith('image/') ? (
                <img
                  src={p.previewUrl}
                  alt={p.originalFile.name}
                  className="w-14 h-14 object-cover rounded border border-stone-200 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded bg-stone-200 flex items-center justify-center shrink-0">
                  <ImageIcon className="w-5 h-5 text-stone-600" />
                </div>
              )}

              <div className="flex-1 min-w-0 text-xs">
                <p className="font-semibold text-stone-900 truncate">{p.processedFile.name}</p>
                <p className="text-stone-600 tabular-nums mt-0.5">
                  Original: {formatBytes(p.originalSize)} · Final: {formatBytes(p.finalSize)}
                  {p.bytesSaved > 0 && (
                    <span className="text-[#205d39] font-semibold">
                      {' '}
                      (Economia de {formatBytes(p.bytesSaved)} · -{p.percentSaved}%)
                    </span>
                  )}
                </p>
                {p.width ? (
                  <p className="text-[11px] text-stone-500 tabular-nums">
                    Dimensão: {p.width}×{p.height}px
                    {p.durationSeconds ? ` · Duração: ${p.durationSeconds}s` : ''}
                    {p.firestoreReadUnitsSaved && p.firestoreReadUnitsSaved > 0
                      ? ` · -${p.firestoreReadUnitsSaved} unid. leitura Firestore`
                      : ''}
                  </p>
                ) : null}
                {p.videoRecommendation && (
                  <p className="text-[11px] text-amber-700 mt-0.5">{p.videoRecommendation}</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setPreviews((prev) => prev.filter((_, i) => i !== idx))}
                className="p-1 text-stone-400 hover:text-red-600"
                title="Remover da fila"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPreviews([])}
              className="px-3 py-1.5 text-xs text-stone-600 hover:text-stone-900"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => void handleUploadNow()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#205d39] text-white text-xs font-semibold rounded-lg hover:bg-[#006a4f] disabled:opacity-60"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Comprimindo e enviando...
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  Confirmar Envio ({previews.length})
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex items-start gap-2">
          <Sparkles className="w-4 h-4 shrink-0 mt-0.5 hidden" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
    </div>
  );
};
