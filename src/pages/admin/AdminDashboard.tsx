import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Database, RefreshCw } from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { formatBytes } from '../../lib/mediaProcessor';

export type DateFilterPreset =
  | 'hoje'
  | 'ontem'
  | '7d'
  | '30d'
  | '90d'
  | 'mes'
  | 'mes_anterior'
  | 'ano'
  | 'custom';

export function filterByDateRange<T extends { createdAt?: string; paidAt?: string }>(
  items: T[],
  preset: DateFilterPreset,
  customStart: string,
  customEnd: string
): T[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let start = new Date(0);
  let end = new Date(now.getTime() + 86400000);

  switch (preset) {
    case 'hoje':
      start = startOfToday;
      break;
    case 'ontem':
      start = new Date(startOfToday.getTime() - 86400000);
      end = startOfToday;
      break;
    case '7d':
      start = new Date(now.getTime() - 7 * 86400000);
      break;
    case '30d':
      start = new Date(now.getTime() - 30 * 86400000);
      break;
    case '90d':
      start = new Date(now.getTime() - 90 * 86400000);
      break;
    case 'mes':
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'mes_anterior':
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      end = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'ano':
      start = new Date(now.getFullYear(), 0, 1);
      break;
    case 'custom':
      if (customStart) start = new Date(customStart);
      if (customEnd) end = new Date(`${customEnd}T23:59:59`);
      break;
  }

  return items.filter((item) => {
    const raw = item.paidAt || item.createdAt;
    if (!raw) return false;
    const dt = new Date(raw);
    return dt >= start && dt <= end;
  });
}

export const AdminDashboard: React.FC = () => {
  const {
    state,
    firebaseUser,
    firestoreSeeded,
    firestoreQuotaExceeded,
    lastFirestoreError,
    refreshPublicData,
    refreshAdminData,
    seedInitialFirestore,
  } = usePortal();
  const [preset, setPreset] = useState<DateFilterPreset>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [seedMsg, setSeedMsg] = useState<string | null>(null);

  const filteredEvents = useMemo(
    () => filterByDateRange(state.analyticsEvents, preset, customStart, customEnd),
    [customEnd, customStart, preset, state.analyticsEvents]
  );

  const filteredPayments = useMemo(
    () => filterByDateRange(state.payments, preset, customStart, customEnd),
    [customEnd, customStart, preset, state.payments]
  );

  const pageviews = filteredEvents.filter((e) => e.eventType === 'pageview');
  const uniqueSessions = new Set(filteredEvents.map((e) => e.sessionId));

  const publishedNewsCount = state.news.filter((n) => n.status === 'published').length;
  const draftNewsCount = state.news.filter((n) => n.status === 'draft').length;
  const activeAdsCount = state.advertisements.filter((a) => a.status === 'active').length;
  const pendingAdsCount = state.advertisements.filter((a) => a.status === 'pending').length;
  const activeJobsCount = state.jobs.filter((j) => j.status === 'active').length;
  const activeClassifiedsCount = state.classifieds.filter((c) => c.status === 'active').length;
  const activeSubsCount = state.subscriptions.filter((s) => s.status === 'active').length;

  const approvedPayments = filteredPayments.filter((p) => p.status === 'approved');
  const pendingPayments = filteredPayments.filter((p) => p.status === 'pending');

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const yearStart = new Date(now.getFullYear(), 0, 1);

  const monthlyRevenue = state.payments
    .filter((p) => p.status === 'approved' && new Date(p.paidAt || p.createdAt) >= monthStart)
    .reduce((acc, p) => acc + (p.amount || 0), 0);

  const annualRevenue = state.payments
    .filter((p) => p.status === 'approved' && new Date(p.paidAt || p.createdAt) >= yearStart)
    .reduce((acc, p) => acc + (p.amount || 0), 0);

  const activeMedia = state.media.filter((m) => m.status === 'active');
  const totalBlobBytes = activeMedia.reduce((acc, m) => acc + (m.finalSize || 0), 0);
  const quotaBytes = (state.settings.blobQuotaMb || 1024) * 1024 * 1024;
  const quotaPct = quotaBytes > 0 ? Math.min(100, Math.round((totalBlobBytes / quotaBytes) * 100)) : 0;

  // Real daily series grouped strictly from recorded events
  const audienceSeries = useMemo(() => {
    const map = new Map<string, { date: string; visualizacoes: number; sessoes: Set<string> }>();
    filteredEvents.forEach((evt) => {
      const day = new Date(evt.createdAt).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
      });
      const entry = map.get(day) || { date: day, visualizacoes: 0, sessoes: new Set<string>() };
      if (evt.eventType === 'pageview') entry.visualizacoes += 1;
      entry.sessoes.add(evt.sessionId);
      map.set(day, entry);
    });
    return Array.from(map.values()).map((d) => ({
      date: d.date,
      visualizacoes: d.visualizacoes,
      sessoes: d.sessoes.size,
    }));
  }, [filteredEvents]);

  const categoryBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    state.news.forEach((n) => {
      counts.set(n.category, (counts.get(n.category) || 0) + 1);
    });
    return Array.from(counts.entries()).map(([categoria, total]) => ({ categoria, total }));
  }, [state.news]);

  const handleSeed = async () => {
    setSeeding(true);
    setSeedMsg(null);
    const res = await seedInitialFirestore();
    setSeedMsg(res.message);
    setSeeding(false);
  };

  const handleForceSync = async () => {
    setSyncing(true);
    try {
      await refreshPublicData(true);
      if (firebaseUser) await refreshAdminData(true);
    } finally {
      setSyncing(false);
    }
  };

  const kpiCards = [
    { label: 'Total de visitantes', value: uniqueSessions.size },
    { label: 'Visitantes únicos', value: uniqueSessions.size },
    { label: 'Visualizações de páginas', value: pageviews.length },
    { label: 'Sessões', value: uniqueSessions.size },
    { label: 'Notícias publicadas', value: publishedNewsCount },
    { label: 'Notícias em rascunho', value: draftNewsCount },
    { label: 'Empresas cadastradas', value: state.companies.length },
    { label: 'Anúncios ativos', value: activeAdsCount },
    { label: 'Anúncios pendentes', value: pendingAdsCount },
    { label: 'Vagas publicadas', value: activeJobsCount },
    { label: 'Classificados ativos', value: activeClassifiedsCount },
    { label: 'Usuários cadastrados', value: state.users.length },
    { label: 'Leads comerciais', value: state.commercialLeads.length },
    { label: 'Assinaturas ativas', value: activeSubsCount },
    { label: 'Pagamentos recebidos', value: approvedPayments.length },
    { label: 'Pagamentos pendentes', value: pendingPayments.length },
    {
      label: 'Faturamento mensal',
      value: `R$ ${monthlyRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
    },
    {
      label: 'Faturamento anual',
      value: `R$ ${annualRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
    },
    { label: 'Consumo do armazenamento', value: `${quotaPct}%` },
    { label: 'Quantidade de arquivos', value: activeMedia.length },
    { label: 'Espaço no Vercel Blob', value: formatBytes(totalBlobBytes) },
  ];

  return (
    <div className="space-y-6">
      {firestoreQuotaExceeded && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs text-amber-950">
          <div className="flex items-start gap-3 max-w-3xl">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Cota diária gratuita do Firestore temporariamente esgotada (429 RESOURCE_EXHAUSTED)
              </p>
              <p className="text-amber-900/90 mt-0.5">
                {lastFirestoreError ||
                  'Os dados em cache local e sincronização do servidor seguem ativos. Assim que a cota diária do Google Cloud reiniciar, o portal recarregará automaticamente.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleForceSync()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-900 text-white text-xs font-semibold rounded-lg hover:bg-amber-800 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Sincronizando...' : 'Tentar Sincronizar Agora'}
          </button>
        </div>
      )}

      {/* Firestore Sync Banner if authenticated via Google Firebase and DB not seeded yet */}
      {firebaseUser && !firestoreSeeded && !firestoreQuotaExceeded && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs text-emerald-950">
            <Database className="w-5 h-5 text-[#205d39] shrink-0" />
            <span>
              Seu banco Firebase Firestore recém-criado está pronto. Clique ao lado para gravar as categorias, planos, rádio e matérias iniciais na nuvem.
            </span>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeed()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#006a4f] text-white text-xs font-semibold rounded-lg hover:bg-[#205d39] disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${seeding ? 'animate-spin' : ''}`} />
            {seeding ? 'Sincronizando...' : 'Sincronizar Base Inicial no Firestore'}
          </button>
        </div>
      )}

      {seedMsg && (
        <div className="bg-white border border-stone-200 rounded-xl p-3 text-xs text-[#205d39] font-medium">
          {seedMsg}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#222222]">
            Dashboard Administrativo
          </h1>
          <p className="text-xs text-stone-500">
            Indicadores reais do banco de dados, audiência e armazenamento
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as DateFilterPreset)}
            className="px-3 py-2 text-xs border border-stone-200 rounded-lg bg-stone-50"
          >
            <option value="hoje">Hoje</option>
            <option value="ontem">Ontem</option>
            <option value="7d">Últimos 7 dias</option>
            <option value="30d">Últimos 30 dias</option>
            <option value="90d">Últimos 90 dias</option>
            <option value="mes">Este mês</option>
            <option value="mes_anterior">Mês anterior</option>
            <option value="ano">Este ano</option>
            <option value="custom">Período personalizado</option>
          </select>

          {preset === 'custom' && (
            <>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2 py-1.5 text-xs border border-stone-200 rounded-lg"
              />
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2 py-1.5 text-xs border border-stone-200 rounded-lg"
              />
            </>
          )}
        </div>
      </div>

      {/* 21 Real KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
        {kpiCards.map((card) => (
          <div key={card.label} className="bg-white border border-stone-200 rounded-xl p-3.5">
            <p className="text-[11px] text-stone-500 truncate">{card.label}</p>
            <p className="text-lg font-bold text-[#222222] tabular-nums mt-1">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Real Data Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#222222]">
            Evolução de Visualizações e Sessões
          </h2>
          {audienceSeries.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-stone-500 border border-dashed border-stone-200 rounded-lg">
              Ainda não existem eventos de audiência registrados para o período selecionado.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={audienceSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="visualizacoes"
                    name="Visualizações"
                    stroke="#205d39"
                    fill="#DCFCE7"
                  />
                  <Area
                    type="monotone"
                    dataKey="sessoes"
                    name="Sessões"
                    stroke="#1D4ED8"
                    fill="#DBEAFE"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#222222]">Matérias por Categoria</h2>
          {categoryBreakdown.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-stone-500 border border-dashed border-stone-200 rounded-lg">
              Ainda não existem matérias registradas.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="categoria" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="total" name="Matérias" fill="#006a4f" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
