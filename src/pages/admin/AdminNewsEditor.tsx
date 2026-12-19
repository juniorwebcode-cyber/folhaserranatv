import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  Download,
  Edit3,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { DeviceUploadField } from '../../components/DeviceUploadField';
import { usePortal } from '../../context/PortalContext';
import { sortNewsNewestFirst } from '../../utils/newsOrder';
import { FIELD_LIMITS, type NewsArticle } from '../../types/portal';

function toFriendlySlug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
}

const EMPTY_ARTICLE: NewsArticle = {
  title: '',
  slug: '',
  summary: '',
  content: '',
  category: 'Iracema',
  author: 'Repórter Francisco Filho — Folha Serrana TV',
  authorId: 'system',
  coverImageUrl: '',
  coverCaption: '',
  coverCredit: 'Folha Serrana TV',
  youtubeUrl: '',
  status: 'draft',
  featured: false,
  breaking: false,
  seoTitle: '',
  seoDescription: '',
  views: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export const AdminNewsEditor: React.FC = () => {
  const {
    state,
    saveItem,
    deleteItem,
    firebaseUser,
    adminSession,
    firestoreQuotaExceeded,
    lastFirestoreError,
    refreshPublicData,
    refreshAdminData,
    importNewsBatch,
  } = usePortal();
  const [editing, setEditing] = useState<NewsArticle | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [aiNotes, setAiNotes] = useState('');
  const [aiTask, setAiTask] = useState<'draft_article' | 'correct' | 'rewrite' | 'seo'>(
    'draft_article'
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveIsError, setSaveIsError] = useState(false);
  const [syncingNews, setSyncingNews] = useState(false);
  const [listNotice, setListNotice] = useState<string | null>(null);
  const [listIsError, setListIsError] = useState(false);
  const [bumpDateOnRepublish, setBumpDateOnRepublish] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const newsCategories = state.categories.filter((c) => c.type === 'news');
  const filteredNews = sortNewsNewestFirst(
    filterStatus === 'all'
      ? state.news
      : state.news.filter((n) => n.status === filterStatus)
  );

  const handleOpenNew = () => {
    setEditing({
      ...EMPTY_ARTICLE,
      authorId: firebaseUser?.uid || 'admin',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setBumpDateOnRepublish(false);
    setSaveMsg(null);
    setAiError(null);
  };

  const handleForceSync = async () => {
    setSyncingNews(true);
    setListNotice(null);
    try {
      await refreshPublicData(true);
      if (firebaseUser) {
        await refreshAdminData(true);
      }
      setListIsError(false);
      setListNotice('Sincronização com Firestore e armazenamento em nuvem concluída.');
    } catch {
      setListIsError(true);
      setListNotice('Não foi possível sincronizar no momento.');
    } finally {
      setSyncingNews(false);
    }
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(sortNewsNewestFirst(state.news), null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `folha-serrana-noticias-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setListNotice(`Backup exportado com ${state.news.length} matéria(s).`);
  };

  const handleImportJsonFile = async (evt: React.ChangeEvent<HTMLInputElement>) => {
    const file = evt.target.files?.[0];
    evt.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.news)
        ? parsed.news
        : [];
      if (list.length === 0) {
        setListNotice('O arquivo JSON selecionado não contém matérias válidas.');
        return;
      }
      const { imported } = await importNewsBatch(list as NewsArticle[]);
      setListNotice(`${imported} matéria(s) restaurada(s) e colocada(s) no topo do portal.`);
    } catch {
      setListNotice('Erro ao ler o arquivo JSON de notícias.');
    }
  };

  const handleRunAi = async () => {
    if (!editing) return;
    const input = aiTask === 'draft_article' ? aiNotes : editing.content || editing.title;
    if (!input || input.trim().length < 5) {
      setAiError('Informe notas de apuração ou conteúdo da matéria para a IA processar.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/editorial', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSession?.token || ''}`,
        },
        body: JSON.stringify({
          task: aiTask,
          input,
          context: { category: editing.category },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao consultar assistente editorial.');

      if (aiTask === 'draft_article' && data.result) {
        const r = data.result;
        setEditing((prev) =>
          prev
            ? {
                ...prev,
                title: r.title || prev.title,
                slug: toFriendlySlug(r.title || prev.title),
                summary: r.summary || prev.summary,
                content: r.content || prev.content,
                seoTitle: r.seoTitle || prev.seoTitle,
                seoDescription: r.seoDescription || prev.seoDescription,
                coverCaption: r.imageCaption || prev.coverCaption,
                status: 'draft', // Mandatory human approval before publishing
              }
            : null
        );
      } else if (data.text) {
        if (aiTask === 'seo') {
          setEditing((prev) =>
            prev ? { ...prev, seoDescription: String(data.text).slice(0, 300) } : null
          );
        } else {
          setEditing((prev) =>
            prev ? { ...prev, content: String(data.text), status: 'draft' } : null
          );
        }
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Erro no assistente de IA.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSave = async (targetStatus?: NewsArticle['status']) => {
    if (!editing) return;
    if (editing.title.trim().length < 5 || editing.content.trim().length < 20) {
      setSaveIsError(true);
      setSaveMsg('Título (mín. 5 caracteres) e conteúdo (mín. 20 caracteres) são obrigatórios.');
      return;
    }
    setSaving(true);
    setSaveMsg(null);
    setSaveIsError(false);
    const nextStatus = targetStatus || editing.status;
    let cleanSlug = toFriendlySlug(editing.slug || editing.title) || `noticia-${Date.now()}`;
    const slugCollision = state.news.some(
      (n) => n.slug === cleanSlug && (!editing.id || n.id !== editing.id)
    );
    if (slugCollision) {
      cleanSlug = `${cleanSlug.slice(0, 110)}-${Date.now().toString(36).slice(-4)}`;
    }
    const nowIso = new Date().toISOString();
    const shouldStampPublishedNow =
      nextStatus === 'published' &&
      (editing.status !== 'published' || !editing.publishedAt || bumpDateOnRepublish);

    const payload: NewsArticle = {
      ...editing,
      title: editing.title.trim().slice(0, FIELD_LIMITS.titleMax),
      slug: cleanSlug,
      summary: (editing.summary.trim() || editing.content.trim().slice(0, 180)).slice(
        0,
        FIELD_LIMITS.summaryMax
      ),
      content: editing.content.trim().slice(0, FIELD_LIMITS.contentMax),
      status: nextStatus,
      publishedAt: shouldStampPublishedNow ? nowIso : editing.publishedAt,
      updatedAt: nowIso,
    };
    try {
      const saved = await saveItem<NewsArticle>(
        'news',
        'news',
        payload,
        `Notícia ${nextStatus === 'published' ? 'publicada' : 'salva'}: ${payload.title}`
      );
      setEditing(saved);
      setBumpDateOnRepublish(false);
      setSaveIsError(false);
      setSaveMsg(
        nextStatus === 'published'
          ? firebaseUser
            ? 'Matéria publicada permanentemente no site, no Firestore e no armazenamento em nuvem! Ela permanecerá no ar até que você a exclua.'
            : adminSession?.token
            ? 'Matéria publicada permanentemente no armazenamento em nuvem (Vercel Blob)! Ela ficará no ar até que você a exclua. Conecte sua conta Google se quiser espelhar também no Firestore.'
            : 'Matéria salva neste aparelho. Faça login administrativo para gravar permanentemente na nuvem.'
          : `Matéria salva como ${nextStatus}.`
      );
    } catch (err) {
      setSaveIsError(true);
      setSaveMsg(err instanceof Error ? err.message : 'Erro ao salvar matéria.');
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-editorial text-xl font-bold text-[#222222]">
              {editing.id ? 'Editar Reportagem' : 'Nova Reportagem'}
            </h1>
            <p className="text-xs text-stone-500">
              Status atual: <strong className="uppercase">{editing.status}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-stone-200 text-xs font-semibold rounded-lg hover:bg-stone-50"
            >
              <Eye className="w-3.5 h-3.5" />
              Visualizar
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('draft')}
              className="px-3 py-2 bg-stone-100 hover:bg-stone-200 disabled:opacity-60 disabled:cursor-not-allowed text-xs font-semibold rounded-lg"
            >
              Salvar Rascunho
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('published')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#006a4f] hover:bg-[#205d39] disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              {saving ? 'Publicando...' : 'Publicar Agora'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-3 py-2 text-xs text-stone-500 hover:text-stone-900"
            >
              Voltar à Lista
            </button>
          </div>
        </div>

        {saveMsg && (
          <div
            className={`text-xs font-medium px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
              saveIsError
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <span>{saveMsg}</span>
            {!saveIsError && editing.status === 'published' && editing.slug && (
              <a
                href={`/noticia/${editing.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 bg-[#006a4f] text-white font-semibold rounded-md hover:bg-[#205d39]"
              >
                Abrir matéria no site →
              </a>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main Editorial Column */}
          <div className="lg:col-span-8 space-y-5 bg-white border border-stone-200 rounded-xl p-6">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">Título da Matéria *</label>
              <input
                type="text"
                value={editing.title}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    title: e.target.value,
                    slug: editing.id ? editing.slug : toFriendlySlug(e.target.value),
                  })
                }
                placeholder="Digite a manchete..."
                className="w-full px-3 py-2.5 text-base font-semibold border border-stone-200 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">URL Amigável (Slug)</label>
                <input
                  type="text"
                  value={editing.slug}
                  onChange={(e) => setEditing({ ...editing, slug: toFriendlySlug(e.target.value) })}
                  className="w-full px-3 py-2 text-xs font-mono border border-stone-200 rounded-lg bg-stone-50"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Categoria</label>
                <select
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
                >
                  {(newsCategories.length > 0
                    ? newsCategories.map((c) => c.name)
                    : ['Iracema', 'Ceará', 'Brasil', 'Política', 'Polícia', 'Agricultura', 'Saúde', 'Educação', 'Esportes', 'Cultura']
                  ).map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">Resumo / Linha-fina</label>
              <textarea
                rows={2}
                value={editing.summary}
                onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                placeholder="Resumo objetivo da notícia..."
                className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">Texto Completo *</label>
              <textarea
                rows={12}
                value={editing.content}
                onChange={(e) => setEditing({ ...editing, content: e.target.value })}
                placeholder="Redija a reportagem completa (use parágrafos separados por linha em branco)..."
                className="w-full px-3 py-2 text-sm leading-relaxed border border-stone-200 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Assinatura / Autor</label>
                <input
                  type="text"
                  value={editing.author}
                  onChange={(e) => setEditing({ ...editing, author: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-stone-200 rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Vídeo do YouTube (opcional)</label>
                <input
                  type="url"
                  value={editing.youtubeUrl || ''}
                  onChange={(e) => setEditing({ ...editing, youtubeUrl: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 text-xs border border-stone-200 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-stone-100">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">SEO Title</label>
                <input
                  type="text"
                  value={editing.seoTitle || ''}
                  onChange={(e) => setEditing({ ...editing, seoTitle: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-stone-200 rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">SEO Meta Description</label>
                <input
                  type="text"
                  value={editing.seoDescription || ''}
                  onChange={(e) => setEditing({ ...editing, seoDescription: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-stone-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Sidebar: Upload + AI + Scheduling */}
          <div className="lg:col-span-4 space-y-5">
            <DeviceUploadField
              label="Imagem de Capa da Matéria"
              category="noticias"
              defaultTargetSize="noticia"
              currentUrl={editing.coverImageUrl}
              referenceId={editing.id}
              onUploaded={(url) =>
                setEditing((prev) => (prev ? { ...prev, coverImageUrl: url } : null))
              }
            />

            <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Legenda da Foto</label>
                <input
                  type="text"
                  value={editing.coverCaption || ''}
                  onChange={(e) => setEditing({ ...editing, coverCaption: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-stone-200 rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Crédito da Foto</label>
                <input
                  type="text"
                  value={editing.coverCredit || ''}
                  onChange={(e) => setEditing({ ...editing, coverCredit: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-stone-200 rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-stone-700 pt-1">
                <input
                  type="checkbox"
                  checked={editing.featured}
                  onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                />
                Destacar na Manchete Principal
              </label>
              {editing.status === 'published' && (
                <label className="flex items-center gap-2 text-xs font-medium text-stone-700">
                  <input
                    type="checkbox"
                    checked={bumpDateOnRepublish}
                    onChange={(e) => setBumpDateOnRepublish(e.target.checked)}
                  />
                  Atualizar data para o topo (Mais Recentes)
                </label>
              )}
              <div className="space-y-1 pt-2 border-t border-stone-100">
                <label className="text-xs font-semibold text-stone-700">
                  Agendar Publicação (opcional)
                </label>
                <div className="flex gap-2">
                  <input
                    type="datetime-local"
                    value={editing.scheduledFor ? editing.scheduledFor.slice(0, 16) : ''}
                    onChange={(e) => setEditing({ ...editing, scheduledFor: e.target.value })}
                    className="flex-1 px-2 py-1.5 text-xs border border-stone-200 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSave('scheduled')}
                    className="px-3 py-1.5 bg-amber-600 text-white text-xs font-semibold rounded-lg"
                  >
                    Agendar
                  </button>
                </div>
              </div>
            </div>

            {/* Gemini AI Journalism Assistant */}
            <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#006a4f]">
                <Sparkles className="w-4 h-4 text-[#ff5200]" />
                <span>Assistente Editorial com IA</span>
              </div>
              <p className="text-[11px] text-stone-500">
                A IA nunca inventa fatos e salva o resultado apenas como rascunho para revisão humana.
              </p>
              <select
                value={aiTask}
                onChange={(e) => setAiTask(e.target.value as any)}
                className="w-full px-2.5 py-1.5 text-xs border border-stone-200 rounded-lg bg-stone-50"
              >
                <option value="draft_article">Gerar rascunho a partir de notas</option>
                <option value="correct">Corrigir ortografia e gramática</option>
                <option value="rewrite">Reescrever com fluidez</option>
                <option value="seo">Gerar descrição SEO</option>
              </select>
              {aiTask === 'draft_article' && (
                <textarea
                  rows={4}
                  value={aiNotes}
                  onChange={(e) => setAiNotes(e.target.value)}
                  placeholder="Cole aqui os fatos apurados, nomes, locais e declarações reais..."
                  className="w-full px-3 py-2 text-xs border border-stone-200 rounded-lg"
                />
              )}
              {aiError && <p className="text-[11px] text-red-600">{aiError}</p>}
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void handleRunAi()}
                className="w-full py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                Processar com IA (Rascunho)
              </button>
            </div>
          </div>
        </div>

        {/* Live Preview Modal */}
        {previewOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
              <div className="flex justify-between items-center border-b border-stone-200 pb-3">
                <span className="text-xs font-bold uppercase text-[#205d39]">
                  Pré-visualização Editorial
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="text-xs font-semibold text-stone-600 hover:text-stone-900"
                >
                  Fechar
                </button>
              </div>
              <h2 className="font-editorial text-2xl font-bold">{editing.title}</h2>
              <p className="text-sm text-stone-600">{editing.summary}</p>
              {editing.coverImageUrl && (
                <img
                  src={editing.coverImageUrl}
                  alt={editing.title}
                  className="w-full rounded-xl max-h-72 object-cover"
                />
              )}
              <div className="text-sm text-stone-800 whitespace-pre-line leading-relaxed">
                {editing.content}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {firestoreQuotaExceeded && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-start gap-2.5 max-w-3xl">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Cota diária gratuita do Firebase Firestore atingida no Google Cloud (429 RESOURCE_EXHAUSTED)
              </p>
              <p className="text-amber-900/90 mt-0.5">
                {lastFirestoreError ||
                  'Enquanto o limite gratuito diário não reinicia, o portal preserva o cache local e a sincronização do servidor. Se você tiver um backup JSON das matérias publicadas, use "Importar JSON" ao lado.'}
              </p>
              <a
                href="https://console.firebase.google.com/project/augmented-cedar-fbpf3/firestore/databases/ai-studio-remixremixremixf-acd47389-8c5a-4c50-8bea-b2c3a3246347/data?openUpgradeDialog=true"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block mt-1.5 font-bold underline text-amber-950 hover:text-[#006a4f]"
              >
                Abrir painel do Firebase para consultar/ampliar cota →
              </a>
            </div>
          </div>
          <button
            type="button"
            disabled={syncingNews}
            onClick={() => void handleForceSync()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-900 text-white font-semibold rounded-lg hover:bg-amber-800 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingNews ? 'animate-spin' : ''}`} />
            Tentar Sincronizar Agora
          </button>
        </div>
      )}

      {listNotice && (
        <div
          className={`text-xs font-medium px-4 py-2.5 rounded-xl flex items-center justify-between gap-3 border ${
            listIsError
              ? 'bg-red-50 border-red-200 text-red-950'
              : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          <span>{listNotice}</span>
          <button
            type="button"
            onClick={() => {
              setListNotice(null);
              setListIsError(false);
            }}
            className={`hover:underline font-semibold ${
              listIsError ? 'text-red-800' : 'text-emerald-800'
            }`}
          >
            Fechar
          </button>
        </div>
      )}

      <div className="bg-white border border-stone-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#222222]">
            Sistema de Notícias
          </h1>
          <p className="text-xs text-stone-500">
            Crie, edite, agende, revise com IA e publique matérias do portal
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportJsonFile(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={syncingNews}
            onClick={() => void handleForceSync()}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold rounded-lg disabled:opacity-60"
            title="Forçar nova leitura das notícias no Firebase Firestore"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingNews ? 'animate-spin' : ''}`} />
            Sincronizar Firestore
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold rounded-lg"
            title="Baixar cópia de segurança (JSON) de todas as notícias"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar JSON
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold rounded-lg"
            title="Restaurar matérias de um arquivo JSON"
          >
            <Upload className="w-3.5 h-3.5" />
            Importar JSON
          </button>
          <button
            type="button"
            onClick={handleOpenNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            Nova Reportagem
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ['all', 'Todas'],
          ['published', 'Publicadas'],
          ['draft', 'Rascunhos'],
          ['scheduled', 'Agendadas'],
          ['archived', 'Arquivadas'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilterStatus(id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
              filterStatus === id
                ? 'bg-[#006a4f] text-white'
                : 'bg-white border border-stone-200 text-stone-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <th className="py-3 px-4 font-semibold">Título</th>
                <th className="py-3 px-4 font-semibold">Categoria</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Autor</th>
                <th className="py-3 px-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredNews.map((item) => (
                <tr key={item.id} className="hover:bg-stone-50/70">
                  <td className="py-3 px-4 font-semibold text-stone-900 max-w-md truncate">
                    {item.title}
                  </td>
                  <td className="py-3 px-4 text-stone-600">{item.category}</td>
                  <td className="py-3 px-4 uppercase font-semibold text-[#205d39]">
                    {item.status}
                  </td>
                  <td className="py-3 px-4 text-stone-500 max-w-xs truncate">{item.author}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                    {item.status !== 'published' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await saveItem(
                              'news',
                              'news',
                              {
                                ...item,
                                status: 'published',
                                publishedAt: item.publishedAt || new Date().toISOString(),
                                updatedAt: new Date().toISOString(),
                              },
                              'Notícia publicada'
                            );
                            setListIsError(false);
                            setListNotice(
                              `Matéria "${item.title}" publicada permanentemente no portal.`
                            );
                          } catch (err) {
                            setListIsError(true);
                            setListNotice(
                              err instanceof Error ? err.message : 'Erro ao publicar notícia.'
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#006a4f] hover:bg-[#205d39] rounded text-white font-semibold"
                        title="Publicar permanentemente"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Publicar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(item);
                        setBumpDateOnRepublish(false);
                        setSaveMsg(null);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-stone-100 hover:bg-stone-200 rounded text-stone-800"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await saveItem(
                            'news',
                            'news',
                            { ...item, status: 'archived', updatedAt: new Date().toISOString() },
                            'Notícia arquivada'
                          );
                          setListIsError(false);
                          setListNotice(`Matéria "${item.title}" arquivada permanentemente.`);
                        } catch (err) {
                          setListIsError(true);
                          setListNotice(
                            err instanceof Error ? err.message : 'Erro ao arquivar notícia.'
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-stone-200 hover:bg-stone-50 rounded text-stone-600"
                      title="Arquivar"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!item.id) return;
                        try {
                          await deleteItem('news', 'news', item.id, 'Notícia excluída');
                          setListIsError(false);
                          setListNotice(`Matéria "${item.title}" excluída permanentemente.`);
                        } catch (err) {
                          setListIsError(true);
                          setListNotice(
                            err instanceof Error ? err.message : 'Erro ao excluir notícia.'
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-red-200 hover:bg-red-50 rounded text-red-700"
                      title="Excluir"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
