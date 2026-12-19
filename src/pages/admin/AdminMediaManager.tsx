import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  HardDrive,
  Loader2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { DeviceUploadField } from '../../components/DeviceUploadField';
import { usePortal } from '../../context/PortalContext';
import {
  calculateFirestoreUnits,
  compressDataUrlForFirestore,
  estimateUtf8Bytes,
  formatBytes,
  type ImageTargetSize,
} from '../../lib/mediaProcessor';
import type {
  Banner,
  CommentItem,
  Company,
  MediaAsset,
  MediaCategory,
  MenuItem,
  NewsArticle,
  Restaurant,
  TourismSpot,
} from '../../types/portal';

const FIRESTORE_UPGRADE_URL =
  'https://console.firebase.google.com/project/augmented-cedar-fbpf3/firestore/databases/ai-studio-remixremixremixf-acd47389-8c5a-4c50-8bea-b2c3a3246347/data?openUpgradeDialog=true';

const CATEGORIES: MediaCategory[] = [
  'noticias',
  'capas',
  'galerias',
  'videos',
  'empresas',
  'logotipos',
  'turismo',
  'restaurantes',
  'cardapios',
  'banners',
  'publicidade',
  'documentos',
  'curriculos',
];

interface StorageStatsResponse {
  blobConfigured: boolean;
  storeId?: string | null;
  blobTotalBytes: number;
  blobFileCount: number;
  blobPath: string;
  portalSyncRawBytes: number;
  portalSyncCompressedBytes: number;
  compressionSavingsPct: number;
  portalSyncUpdatedAt: string | null;
}

interface OptimizationSummary {
  recordsOptimized: number;
  duplicateMediaCleaned: number;
  beforeBytes: number;
  afterBytes: number;
  savedBytes: number;
  savedPct: number;
  readUnitsSaved: number;
  quotaHit: boolean;
}

function isInlineImage(val?: string): val is string {
  return Boolean(val && val.startsWith('data:image/'));
}

export const AdminMediaManager: React.FC<{ storageOnly?: boolean }> = ({ storageOnly = false }) => {
  const { state, adminSession, saveItem, deleteItem, firestoreQuotaExceeded } = usePortal();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [formatFilter, setFormatFilter] = useState<string>('all');
  const [showTrash, setShowTrash] = useState(false);
  const [uploadCat, setUploadCat] = useState<MediaCategory>('noticias');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteWarning, setDeleteWarning] = useState<string | null>(null);
  const [blobStats, setBlobStats] = useState<{
    configured: boolean;
    totalBytes: number;
    fileCount: number;
  } | null>(null);
  const [storageStats, setStorageStats] = useState<StorageStatsResponse | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [optProgress, setOptProgress] = useState<string>('');
  const [optSummary, setOptSummary] = useState<OptimizationSummary | null>(null);

  const loadStorageStats = async () => {
    const headers: Record<string, string> = adminSession?.token
      ? { Authorization: `Bearer ${adminSession.token}` }
      : {};
    try {
      const [usageRes, statsRes] = await Promise.all([
        fetch('/api/blob/usage', { credentials: 'include', headers }),
        fetch('/api/storage/stats', { credentials: 'include', headers }),
      ]);
      if (usageRes.ok) {
        const data = await usageRes.json();
        setBlobStats({
          configured: Boolean(data.configured),
          totalBytes: data.totalBytes || 0,
          fileCount: data.fileCount || 0,
        });
      }
      if (statsRes.ok) {
        const data = (await statsRes.json()) as StorageStatsResponse;
        setStorageStats(data);
      }
    } catch {
      // Ignore network error
    }
  };

  useEffect(() => {
    void loadStorageStats();
  }, [adminSession?.token]);

  const activeMedia = state.media.filter((m) => m.status === 'active');
  const trashMedia = state.media.filter((m) => m.status === 'trash');

  const usedBytes = activeMedia.reduce((acc, m) => acc + (m.finalSize || 0), 0);
  const quotaMb = state.settings.blobQuotaMb || 1024;
  const quotaBytes = quotaMb * 1024 * 1024;
  const effectiveUsedBytes = blobStats?.configured ? blobStats.totalBytes : usedBytes;
  const usagePct =
    quotaBytes > 0 ? Math.min(100, Math.round((effectiveUsedBytes / quotaBytes) * 100)) : 0;

  // Live audit of inline base64 images stored directly inside Firestore documents
  const firestoreInlineAudit = useMemo(() => {
    const embeddedUrls = new Set<string>();
    const addUrl = (u?: string) => {
      if (isInlineImage(u)) embeddedUrls.add(u);
    };

    let newsBytes = 0;
    let newsHeavy = 0;
    for (const n of state.news) {
      if (isInlineImage(n.coverImageUrl)) {
        const b = estimateUtf8Bytes(n.coverImageUrl);
        newsBytes += b;
        addUrl(n.coverImageUrl);
        if (b > 58000) newsHeavy += 1;
      }
    }

    let companyBytes = 0;
    let companyHeavy = 0;
    for (const c of state.companies) {
      let rowHeavy = false;
      if (isInlineImage(c.logoUrl)) {
        const b = estimateUtf8Bytes(c.logoUrl);
        companyBytes += b;
        addUrl(c.logoUrl);
        if (b > 24000) rowHeavy = true;
      }
      if (isInlineImage(c.coverUrl)) {
        const b = estimateUtf8Bytes(c.coverUrl);
        companyBytes += b;
        addUrl(c.coverUrl);
        if (b > 42000) rowHeavy = true;
      }
      for (const g of c.galleryUrls || []) {
        if (isInlineImage(g)) {
          const b = estimateUtf8Bytes(g);
          companyBytes += b;
          addUrl(g);
          if (b > 42000) rowHeavy = true;
        }
      }
      for (const mi of c.menuItems || []) {
        if (isInlineImage(mi.imageUrl)) {
          const b = estimateUtf8Bytes(mi.imageUrl);
          companyBytes += b;
          addUrl(mi.imageUrl);
          if (b > 24000) rowHeavy = true;
        }
      }
      if (rowHeavy) companyHeavy += 1;
    }

    let otherBytes = 0;
    let otherHeavy = 0;
    for (const b of state.banners) {
      if (isInlineImage(b.imageUrl)) {
        const sz = estimateUtf8Bytes(b.imageUrl);
        otherBytes += sz;
        addUrl(b.imageUrl);
        if (sz > 72000) otherHeavy += 1;
      }
    }
    for (const t of state.tourism) {
      if (isInlineImage(t.imageUrl)) {
        const sz = estimateUtf8Bytes(t.imageUrl);
        otherBytes += sz;
        addUrl(t.imageUrl);
        if (sz > 42000) otherHeavy += 1;
      }
    }
    for (const r of state.restaurants) {
      if (isInlineImage(r.imageUrl)) {
        const sz = estimateUtf8Bytes(r.imageUrl);
        otherBytes += sz;
        addUrl(r.imageUrl);
        if (sz > 42000) otherHeavy += 1;
      }
    }
    for (const m of state.menus) {
      if (isInlineImage(m.imageUrl)) {
        const sz = estimateUtf8Bytes(m.imageUrl);
        otherBytes += sz;
        addUrl(m.imageUrl);
        if (sz > 24000) otherHeavy += 1;
      }
    }
    for (const cm of state.comments) {
      if (isInlineImage(cm.mediaUrl)) {
        const sz = estimateUtf8Bytes(cm.mediaUrl);
        otherBytes += sz;
        addUrl(cm.mediaUrl);
        if (sz > 32000) otherHeavy += 1;
      }
    }

    const duplicateMediaDocs = state.media.filter(
      (m) => m.id && isInlineImage(m.url) && embeddedUrls.has(m.url)
    );
    const duplicateMediaBytes = duplicateMediaDocs.reduce(
      (acc, m) => acc + estimateUtf8Bytes(m.url),
      0
    );

    const totalBytes = newsBytes + companyBytes + otherBytes + duplicateMediaBytes;
    const units = calculateFirestoreUnits(totalBytes);

    return {
      newsBytes,
      companyBytes,
      otherBytes,
      duplicateMediaDocs,
      duplicateMediaBytes,
      totalBytes,
      readUnits: units.readUnits,
      writeUnits: units.writeUnits,
      heavyCount: newsHeavy + companyHeavy + otherHeavy,
    };
  }, [
    state.banners,
    state.comments,
    state.companies,
    state.media,
    state.menus,
    state.news,
    state.restaurants,
    state.tourism,
  ]);

  // One-click adaptive compression across all heavy inline Firestore images + duplicate cleanup
  const handleOptimizeAll = async () => {
    if (optimizing) return;
    setOptimizing(true);
    setOptSummary(null);
    setOptProgress('Analisando imagens e registros...');

    let recordsOptimized = 0;
    let duplicateMediaCleaned = 0;
    let beforeBytes = 0;
    let afterBytes = 0;
    let quotaHit = false;

    const tryCompress = async (
      url: string | undefined,
      target: ImageTargetSize,
      maxChars?: number
    ): Promise<{ url: string; orig: number; next: number; improved: boolean }> => {
      if (!isInlineImage(url)) return { url: url || '', orig: 0, next: 0, improved: false };
      try {
        const res = await compressDataUrlForFirestore(url, target, maxChars);
        const improved = res.changed && res.percentSaved >= 10;
        return {
          url: improved ? res.dataUrl : url,
          orig: res.originalBytes,
          next: improved ? res.finalBytes : res.originalBytes,
          improved,
        };
      } catch {
        const orig = estimateUtf8Bytes(url);
        return { url, orig, next: orig, improved: false };
      }
    };

    try {
      // 1. News articles
      for (let i = 0; i < state.news.length; i += 1) {
        const article = state.news[i];
        if (!isInlineImage(article.coverImageUrl)) continue;
        setOptProgress(`Otimizando notícia ${i + 1}/${state.news.length}: ${article.title.slice(0, 36)}...`);
        const r = await tryCompress(article.coverImageUrl, 'noticia', 58000);
        beforeBytes += r.orig;
        afterBytes += r.next;
        if (r.improved) {
          await saveItem<NewsArticle>('news', 'news', { ...article, coverImageUrl: r.url });
          recordsOptimized += 1;
        }
      }

      // 2. Companies & Sponsors (logo, cover, gallery, menu/service items)
      for (let i = 0; i < state.companies.length; i += 1) {
        const comp = state.companies[i];
        setOptProgress(`Otimizando anunciante ${i + 1}/${state.companies.length}: ${comp.name.slice(0, 32)}...`);
        let changed = false;
        let nextLogo = comp.logoUrl;
        let nextCover = comp.coverUrl;
        const nextGallery = [...(comp.galleryUrls || [])];
        const nextMenuItems = (comp.menuItems || []).map((mi) => ({ ...mi }));

        if (isInlineImage(comp.logoUrl)) {
          const r = await tryCompress(comp.logoUrl, 'miniatura', 22000);
          beforeBytes += r.orig;
          afterBytes += r.next;
          if (r.improved) {
            nextLogo = r.url;
            changed = true;
          }
        }
        if (isInlineImage(comp.coverUrl)) {
          const r = await tryCompress(comp.coverUrl, 'card', 40000);
          beforeBytes += r.orig;
          afterBytes += r.next;
          if (r.improved) {
            nextCover = r.url;
            changed = true;
          }
        }
        for (let g = 0; g < nextGallery.length; g += 1) {
          if (isInlineImage(nextGallery[g])) {
            const r = await tryCompress(nextGallery[g], 'card', 38000);
            beforeBytes += r.orig;
            afterBytes += r.next;
            if (r.improved) {
              nextGallery[g] = r.url;
              changed = true;
            }
          }
        }
        for (let m = 0; m < nextMenuItems.length; m += 1) {
          if (isInlineImage(nextMenuItems[m].imageUrl)) {
            const r = await tryCompress(nextMenuItems[m].imageUrl, 'miniatura', 22000);
            beforeBytes += r.orig;
            afterBytes += r.next;
            if (r.improved) {
              nextMenuItems[m].imageUrl = r.url;
              changed = true;
            }
          }
        }
        if (changed) {
          await saveItem<Company>('companies', 'companies', {
            ...comp,
            logoUrl: nextLogo,
            coverUrl: nextCover,
            galleryUrls: nextGallery,
            menuItems: nextMenuItems,
          });
          recordsOptimized += 1;
        }
      }

      // 3. Banners, Tourism, Restaurants, Menus, Comments
      for (const b of state.banners) {
        if (!isInlineImage(b.imageUrl)) continue;
        setOptProgress(`Otimizando banner: ${b.title.slice(0, 32)}...`);
        const r = await tryCompress(b.imageUrl, 'capa', 70000);
        beforeBytes += r.orig;
        afterBytes += r.next;
        if (r.improved) {
          await saveItem<Banner>('banners', 'banners', { ...b, imageUrl: r.url });
          recordsOptimized += 1;
        }
      }
      for (const t of state.tourism) {
        if (!isInlineImage(t.imageUrl)) continue;
        const r = await tryCompress(t.imageUrl, 'card', 40000);
        beforeBytes += r.orig;
        afterBytes += r.next;
        if (r.improved) {
          await saveItem<TourismSpot>('tourism', 'tourism', { ...t, imageUrl: r.url });
          recordsOptimized += 1;
        }
      }
      for (const rest of state.restaurants) {
        if (!isInlineImage(rest.imageUrl)) continue;
        const r = await tryCompress(rest.imageUrl, 'card', 40000);
        beforeBytes += r.orig;
        afterBytes += r.next;
        if (r.improved) {
          await saveItem<Restaurant>('restaurants', 'restaurants', { ...rest, imageUrl: r.url });
          recordsOptimized += 1;
        }
      }
      for (const menu of state.menus) {
        if (!isInlineImage(menu.imageUrl)) continue;
        const r = await tryCompress(menu.imageUrl, 'miniatura', 22000);
        beforeBytes += r.orig;
        afterBytes += r.next;
        if (r.improved) {
          await saveItem<MenuItem>('menus', 'menus', { ...menu, imageUrl: r.url });
          recordsOptimized += 1;
        }
      }
      for (const cm of state.comments) {
        if (!isInlineImage(cm.mediaUrl)) continue;
        const r = await tryCompress(cm.mediaUrl, 'miniatura', 32000);
        beforeBytes += r.orig;
        afterBytes += r.next;
        if (r.improved) {
          await saveItem<CommentItem>('comments', 'comments', { ...cm, mediaUrl: r.url });
          recordsOptimized += 1;
        }
      }

      // 4. Clean redundant `media` docs that duplicate inline base64 already inside entities
      for (const dup of firestoreInlineAudit.duplicateMediaDocs) {
        if (!dup.id) continue;
        setOptProgress(`Removendo duplicata de mídia: ${dup.originalName.slice(0, 28)}...`);
        const dupBytes = estimateUtf8Bytes(dup.url);
        beforeBytes += dupBytes;
        await deleteItem('media', 'media', dup.id, 'Limpeza de duplicata inline');
        duplicateMediaCleaned += 1;
      }

      await loadStorageStats();
    } catch {
      quotaHit = true;
    } finally {
      const savedBytes = Math.max(0, beforeBytes - afterBytes);
      const savedPct = beforeBytes > 0 ? Math.round((savedBytes / beforeBytes) * 100) : 0;
      const beforeUnits = calculateFirestoreUnits(beforeBytes).readUnits;
      const afterUnits = calculateFirestoreUnits(afterBytes).readUnits;
      setOptSummary({
        recordsOptimized,
        duplicateMediaCleaned,
        beforeBytes,
        afterBytes,
        savedBytes,
        savedPct,
        readUnitsSaved: Math.max(0, beforeUnits - afterUnits),
        quotaHit: quotaHit || firestoreQuotaExceeded,
      });
      setOptProgress('');
      setOptimizing(false);
    }
  };

  // Check where a URL is actively used across the portal
  const findAssetUsages = (url: string): string[] => {
    const usages: string[] = [];
    if (state.news.some((n) => n.coverImageUrl === url)) usages.push('Notícias');
    if (
      state.companies.some(
        (c) =>
          c.logoUrl === url ||
          c.coverUrl === url ||
          (c.galleryUrls || []).includes(url) ||
          (c.menuItems || []).some((mi) => mi.imageUrl === url)
      )
    )
      usages.push('Empresas');
    if (state.banners.some((b) => b.imageUrl === url)) usages.push('Banners');
    if (state.advertisements.some((a) => a.imageUrl === url)) usages.push('Anúncios');
    if (state.tourism.some((t) => t.imageUrl === url)) usages.push('Turismo');
    if (state.restaurants.some((r) => r.imageUrl === url)) usages.push('Restaurantes');
    if (state.menus.some((m) => m.imageUrl === url)) usages.push('Cardápios');
    return usages;
  };

  const filteredList = useMemo(() => {
    const source = showTrash ? trashMedia : activeMedia;
    return source.filter((item) => {
      const q = search.trim().toLowerCase();
      const matchQ = !q || item.originalName.toLowerCase().includes(q);
      const matchCat = catFilter === 'all' || item.category === catFilter;
      const matchFmt =
        formatFilter === 'all' ||
        (formatFilter === 'image' && item.mimeType.startsWith('image/')) ||
        (formatFilter === 'video' && item.mimeType.startsWith('video/')) ||
        (formatFilter === 'pdf' && item.mimeType === 'application/pdf');
      return matchQ && matchCat && matchFmt;
    });
  }, [activeMedia, catFilter, formatFilter, search, showTrash, trashMedia]);

  const handleMoveToTrash = async (asset: MediaAsset) => {
    setDeleteWarning(null);
    const usages = findAssetUsages(asset.url);
    if (usages.length > 0) {
      setDeleteWarning(
        `Exclusão bloqueada: "${asset.originalName}" ainda está vinculado em ${usages.join(', ')}. Desvincule antes de excluir.`
      );
      return;
    }
    await saveItem('media', 'media', { ...asset, status: 'trash' }, 'Arquivo enviado para lixeira');
  };

  const handlePermanentDelete = async (asset: MediaAsset) => {
    setDeleteWarning(null);
    if (!window.confirm(`Confirmar exclusão definitiva de "${asset.originalName}" do Vercel Blob?`)) {
      return;
    }
    try {
      await fetch('/api/blob/delete', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSession?.token || ''}`,
        },
        body: JSON.stringify({ url: asset.url }),
      });
    } catch {
      // Proceed to remove metadata record
    }
    if (asset.id) {
      await deleteItem('media', 'media', asset.id, 'Arquivo excluído definitivamente');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-stone-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#222222]">
            {storageOnly ? 'Armazenamento & Compressão' : 'GERENCIADOR DE ARQUIVOS E MÍDIA'}
          </h1>
          <p className="text-xs text-stone-500">
            Compressão adaptativa WebP/JPEG para Firestore e Gzip nível 9 para Vercel Blob
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadStorageStats()}
          className="inline-flex items-center gap-1.5 px-3 py-2 border border-stone-200 text-xs font-semibold rounded-lg hover:bg-stone-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Atualizar Métricas
        </button>
      </div>

      {/* Central de Economia & Compressão (Vercel Blob + Firestore) */}
      <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#205d39]" />
              <h2 className="text-sm font-bold text-[#222222]">
                Central de Compressão & Proteção de Cota (Vercel + Firestore)
              </h2>
            </div>
            <p className="text-xs text-stone-600 max-w-2xl">
              Reduz automaticamente imagens, backups JSON e leituras/gravações repetidas para evitar
              estourar o limite diário gratuito mantendo 100% de compatibilidade com Vercel e Firestore.
            </p>
          </div>

          <button
            type="button"
            disabled={optimizing}
            onClick={() => void handleOptimizeAll()}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#006a4f] text-white text-xs font-bold rounded-lg hover:bg-[#205d39] disabled:opacity-60 transition-colors shrink-0"
          >
            {optimizing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Otimizando...
              </>
            ) : (
              <>
                <Minimize2 className="w-4 h-4" />
                Comprimir & Otimizar Tudo Agora
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Firestore Inline Audit */}
          <div className="border border-stone-200 rounded-lg p-3.5 bg-stone-50/70 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#222222]">
              <Database className="w-4 h-4 text-[#205d39]" />
              Imagens Inline no Firestore
            </div>
            <p className="text-lg font-extrabold text-[#222222] tabular-nums">
              {formatBytes(firestoreInlineAudit.totalBytes)}
            </p>
            <p className="text-[11px] text-stone-600 tabular-nums">
              ~{firestoreInlineAudit.readUnits} unid. leitura · ~{firestoreInlineAudit.writeUnits} unid. gravação por carga
            </p>
            <p className="text-[11px] text-stone-500">
              Notícias: {formatBytes(firestoreInlineAudit.newsBytes)} · Anunciantes:{' '}
              {formatBytes(firestoreInlineAudit.companyBytes)} · Outros:{' '}
              {formatBytes(firestoreInlineAudit.otherBytes)}
            </p>
            {(firestoreInlineAudit.heavyCount > 0 ||
              firestoreInlineAudit.duplicateMediaDocs.length > 0) && (
              <p className="text-[11px] font-semibold text-amber-700">
                {firestoreInlineAudit.heavyCount} registro(s) pesado(s)
                {firestoreInlineAudit.duplicateMediaDocs.length > 0
                  ? ` + ${firestoreInlineAudit.duplicateMediaDocs.length} duplicata(s) de mídia`
                  : ''}{' '}
                pronto(s) para comprimir.
              </p>
            )}
          </div>

          {/* Vercel Blob Gzip Compression */}
          <div className="border border-stone-200 rounded-lg p-3.5 bg-stone-50/70 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#222222]">
              <HardDrive className="w-4 h-4 text-[#006a4f]" />
              Backup Compactado Vercel (Gzip)
            </div>
            <p className="text-lg font-extrabold text-[#222222] tabular-nums">
              {storageStats && storageStats.portalSyncCompressedBytes > 0
                ? formatBytes(storageStats.portalSyncCompressedBytes)
                : '0 KB'}
              {storageStats && storageStats.compressionSavingsPct > 0 && (
                <span className="ml-2 text-xs font-bold text-[#205d39]">
                  -{storageStats.compressionSavingsPct}%
                </span>
              )}
            </p>
            <p className="text-[11px] text-stone-600 tabular-nums">
              Original JSON:{' '}
              {storageStats ? formatBytes(storageStats.portalSyncRawBytes) : '0 KB'} → Arquivo{' '}
              <code className="font-mono">.json.gz</code>
            </p>
            <p className="text-[11px] text-stone-500">
              {storageStats?.blobConfigured
                ? `Vercel Blob ativo${storageStats.storeId ? ` (${storageStats.storeId})` : ''} · ${storageStats.blobFileCount} arquivo(s) · ${formatBytes(storageStats.blobTotalBytes)}`
                : 'Configure BLOB_READ_WRITE_TOKEN na Vercel para tirar imagens pesadas do Firestore.'}
            </p>
          </div>

          {/* Active Protections */}
          <div className="border border-stone-200 rounded-lg p-3.5 bg-stone-50/70 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#222222]">
              <CheckCircle2 className="w-4 h-4 text-[#205d39]" />
              Proteções Ativas
            </div>
            <ul className="text-[11px] text-stone-700 space-y-1">
              <li>• Imagens em WebP/JPEG com teto adaptativo (EXIF removido)</li>
              <li>• Deduplicação SHA-256 (reutiliza URL se já existir)</li>
              <li>• Snapshot Gzip nível 9 + ETag / HTTP 304 na Vercel</li>
              <li>• Cache Edge 24h em fotos compartilhadas (WhatsApp/OG)</li>
              <li>• Métricas de visita locais (zero gasto no Firestore)</li>
            </ul>
          </div>
        </div>

        {optProgress && (
          <div className="text-xs text-[#205d39] bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>{optProgress}</span>
          </div>
        )}

        {optSummary && (
          <div className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg px-4 py-3 space-y-1">
            <p className="font-bold">
              Otimização concluída: {optSummary.recordsOptimized} registro(s) comprimido(s)
              {optSummary.duplicateMediaCleaned > 0
                ? ` e ${optSummary.duplicateMediaCleaned} duplicata(s) removida(s)`
                : ''}
              .
            </p>
            {optSummary.savedBytes > 0 ? (
              <p className="tabular-nums">
                Antes: {formatBytes(optSummary.beforeBytes)} → Depois:{' '}
                {formatBytes(optSummary.afterBytes)} · Economia total de{' '}
                <strong>{formatBytes(optSummary.savedBytes)} (-{optSummary.savedPct}%)</strong> · ~
                {optSummary.readUnitsSaved} unidade(s) de leitura economizada(s) por visita.
              </p>
            ) : (
              <p>Todos os arquivos verificados já estavam no tamanho mínimo recomendado.</p>
            )}
            {optSummary.quotaHit && (
              <p className="text-amber-800 pt-1">
                Atenção: a cota diária do Firestore está esgotada hoje (reseta à meia-noite no horário
                do Pacífico). As alterações ficaram salvas no cache local e no backup Gzip.{' '}
                <a
                  href={FIRESTORE_UPGRADE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold"
                >
                  Aumentar cota no Firebase
                </a>
                .
              </p>
            )}
          </div>
        )}

        {firestoreQuotaExceeded && !optSummary?.quotaHit && (
          <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <span>
              Cota diária gratuita do Firestore atingida hoje. O portal segue salvando no backup local/Gzip.
            </span>
            <a
              href={FIRESTORE_UPGRADE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold whitespace-nowrap"
            >
              Ver plano no Firebase
            </a>
          </div>
        )}
      </div>

      {/* Storage Quota Monitor (70% / 85% / 95% Alerts) */}
      <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-[#205d39]" />
            <span className="text-sm font-bold text-[#222222]">
              Consumo de Armazenamento ({usagePct}%)
            </span>
          </div>
          <span className="text-xs text-stone-600 tabular-nums">
            {formatBytes(effectiveUsedBytes)} utilizados de {quotaMb} MB configurados (
            {blobStats?.configured ? blobStats.fileCount : activeMedia.length} arquivos)
          </span>
        </div>

        <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
          <div
            style={{ width: `${usagePct}%` }}
            className={`h-full transition-all ${
              usagePct >= 95
                ? 'bg-red-600'
                : usagePct >= 85
                ? 'bg-amber-500'
                : usagePct >= 70
                ? 'bg-yellow-500'
                : 'bg-[#205d39]'
            }`}
          />
        </div>

        {usagePct >= 70 && (
          <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Alerta de capacidade: consumo atingiu {usagePct}% do limite configurado ({quotaMb} MB).
            </span>
          </div>
        )}

        {blobStats && !blobStats.configured && (
          <p className="text-xs text-stone-500">
            Configure a variável <code className="font-mono">BLOB_READ_WRITE_TOKEN</code> na Vercel
            para ativar uploads comprimidos via CDN (evita gravar qualquer imagem dentro do Firestore).
          </p>
        )}
      </div>

      {!storageOnly && (
        <>
          {/* Quick Upload Block */}
          <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#222222]">Enviar Novos Arquivos</h2>
              <select
                value={uploadCat}
                onChange={(e) => setUploadCat(e.target.value as MediaCategory)}
                className="px-3 py-1.5 text-xs border border-stone-200 rounded-lg bg-stone-50"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    Pasta: /folha-serrana/{c}/
                  </option>
                ))}
              </select>
            </div>
            <DeviceUploadField
              label="Selecionar fotos, vídeos ou documentos"
              category={uploadCat}
              multiple
              onUploaded={() => void loadStorageStats()}
            />
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar arquivo..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border border-stone-200 rounded-lg"
                />
              </div>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-white border border-stone-200 rounded-lg"
              >
                <option value="all">Todas as categorias</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={formatFilter}
                onChange={(e) => setFormatFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-white border border-stone-200 rounded-lg"
              >
                <option value="all">Todos os formatos</option>
                <option value="image">Imagens</option>
                <option value="video">Vídeos</option>
                <option value="pdf">Documentos PDF</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowTrash((v) => !v)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                showTrash
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-white border-stone-200 text-stone-700'
              }`}
            >
              {showTrash ? `Ver Ativos (${activeMedia.length})` : `Lixeira (${trashMedia.length})`}
            </button>
          </div>

          {deleteWarning && (
            <div className="bg-red-50 border border-red-200 text-red-800 text-xs px-4 py-3 rounded-xl">
              {deleteWarning}
            </div>
          )}

          {filteredList.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-12 text-center text-xs text-stone-500">
              Nenhum arquivo registrado nesta visualização ainda.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredList.map((asset) => {
                const usages = findAssetUsages(asset.url);
                return (
                  <div
                    key={asset.id}
                    className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="h-36 bg-stone-100 flex items-center justify-center overflow-hidden">
                      {asset.mimeType.startsWith('image/') ? (
                        <img
                          src={asset.url}
                          alt={asset.originalName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xs font-mono text-stone-500">{asset.mimeType}</span>
                      )}
                    </div>
                    <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between text-xs">
                      <div>
                        <p className="font-semibold text-stone-900 truncate">{asset.originalName}</p>
                        <p className="text-[11px] text-stone-500 tabular-nums mt-0.5">
                          {asset.category} · {formatBytes(asset.finalSize)}
                        </p>
                        {usages.length > 0 && (
                          <p className="text-[11px] text-[#205d39] mt-1">
                            Em uso: {usages.join(', ')}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await navigator.clipboard.writeText(asset.url);
                              setCopiedId(asset.id || null);
                              setTimeout(() => setCopiedId(null), 2000);
                            }}
                            className="p-1.5 rounded hover:bg-stone-100 text-stone-600"
                            title="Copiar URL"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <a
                            href={asset.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded hover:bg-stone-100 text-stone-600"
                            title="Abrir arquivo"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          {copiedId === asset.id && (
                            <span className="text-[10px] text-[#205d39] font-semibold">Copiado!</span>
                          )}
                        </div>

                        {showTrash ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                void saveItem('media', 'media', { ...asset, status: 'active' })
                              }
                              className="p-1.5 rounded hover:bg-emerald-50 text-[#205d39]"
                              title="Restaurar"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handlePermanentDelete(asset)}
                              className="p-1.5 rounded hover:bg-red-50 text-red-600"
                              title="Excluir definitivamente"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleMoveToTrash(asset)}
                            className="p-1.5 rounded hover:bg-red-50 text-red-600"
                            title="Mover para lixeira"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
