import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  ExternalLink,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { DeviceUploadField } from '../../components/DeviceUploadField';
import { usePortal } from '../../context/PortalContext';
import { formatBytes } from '../../lib/mediaProcessor';
import type { MediaAsset, MediaCategory } from '../../types/portal';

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

export const AdminMediaManager: React.FC<{ storageOnly?: boolean }> = ({ storageOnly = false }) => {
  const { state, adminSession, saveItem, deleteItem } = usePortal();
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

  const loadBlobUsage = async () => {
    try {
      const res = await fetch('/api/blob/usage', {
        credentials: 'include',
        headers: adminSession?.token ? { Authorization: `Bearer ${adminSession.token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setBlobStats({
          configured: Boolean(data.configured),
          totalBytes: data.totalBytes || 0,
          fileCount: data.fileCount || 0,
        });
      }
    } catch {
      // Ignore network error
    }
  };

  useEffect(() => {
    void loadBlobUsage();
  }, [adminSession?.token]);

  const activeMedia = state.media.filter((m) => m.status === 'active');
  const trashMedia = state.media.filter((m) => m.status === 'trash');

  const usedBytes = activeMedia.reduce((acc, m) => acc + (m.finalSize || 0), 0);
  const quotaMb = state.settings.blobQuotaMb || 1024;
  const quotaBytes = quotaMb * 1024 * 1024;
  const usagePct = quotaBytes > 0 ? Math.min(100, Math.round((usedBytes / quotaBytes) * 100)) : 0;

  // Check where a URL is actively used across the portal
  const findAssetUsages = (url: string): string[] => {
    const usages: string[] = [];
    if (state.news.some((n) => n.coverImageUrl === url)) usages.push('Notícias');
    if (state.companies.some((c) => c.logoUrl === url || c.coverUrl === url))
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
            {storageOnly ? 'Armazenamento Vercel Blob' : 'GERENCIADOR DE ARQUIVOS E MÍDIA'}
          </h1>
          <p className="text-xs text-stone-500">
            Envio direto do dispositivo com compressão automática WebP e monitoramento de cota
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadBlobUsage()}
          className="inline-flex items-center gap-1.5 px-3 py-2 border border-stone-200 text-xs font-semibold rounded-lg hover:bg-stone-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Atualizar Consumo Blob
        </button>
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
            {formatBytes(blobStats?.configured ? blobStats.totalBytes : usedBytes)} utilizados de{' '}
            {quotaMb} MB configurados ({blobStats?.configured ? blobStats.fileCount : activeMedia.length}{' '}
            arquivos)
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
            Configure a variável <code className="font-mono">BLOB_READ_WRITE_TOKEN</code> na Vercel para ativar uploads e medição ao vivo do Vercel Blob.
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
              onUploaded={() => void loadBlobUsage()}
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
