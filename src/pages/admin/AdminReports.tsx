import React, { useMemo, useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { exportReportToPdf, exportRowsToCsv } from '../../lib/exportReports';
import { formatBytes } from '../../lib/mediaProcessor';
import { filterByDateRange, type DateFilterPreset } from './AdminDashboard';

type ReportTab =
  | 'audiencia'
  | 'jornalistico'
  | 'comercial'
  | 'financeiro'
  | 'empregos'
  | 'publicidade'
  | 'armazenamento'
  | 'radio_tv';

export const AdminReports: React.FC = () => {
  const { state } = usePortal();
  const [tab, setTab] = useState<ReportTab>('audiencia');
  const [preset, setPreset] = useState<DateFilterPreset>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const events = useMemo(
    () => filterByDateRange(state.analyticsEvents, preset, customStart, customEnd),
    [customEnd, customStart, preset, state.analyticsEvents]
  );

  const payments = useMemo(
    () => filterByDateRange(state.payments, preset, customStart, customEnd),
    [customEnd, customStart, preset, state.payments]
  );

  const reportPayload = useMemo(() => {
    switch (tab) {
      case 'audiencia': {
        const pageviews = events.filter((e) => e.eventType === 'pageview');
        const uniqueSessions = new Set(events.map((e) => e.sessionId)).size;
        const mobileCount = pageviews.filter((e) => e.device === 'mobile').length;
        const desktopCount = pageviews.filter((e) => e.device === 'desktop').length;
        const byPage = new Map<string, number>();
        pageviews.forEach((e) => byPage.set(e.path, (byPage.get(e.path) || 0) + 1));

        return {
          title: 'Relatório de Audiência',
          summary: [
            { label: 'Visualizações', value: String(pageviews.length) },
            { label: 'Visitantes únicos / Sessões', value: String(uniqueSessions) },
            { label: 'Acessos Mobile', value: String(mobileCount) },
            { label: 'Acessos Desktop', value: String(desktopCount) },
          ],
          headers: ['Página / Rota', 'Visualizações'],
          rows: Array.from(byPage.entries()).map(([p, total]) => [p, total]),
        };
      }

      case 'jornalistico': {
        const published = state.news.filter((n) => n.status === 'published');
        const drafts = state.news.filter((n) => n.status === 'draft');
        const scheduled = state.news.filter((n) => n.status === 'scheduled');
        return {
          title: 'Relatório Jornalístico',
          summary: [
            { label: 'Notícias publicadas', value: String(published.length) },
            { label: 'Rascunhos', value: String(drafts.length) },
            { label: 'Agendadas', value: String(scheduled.length) },
            { label: 'Total de matérias', value: String(state.news.length) },
          ],
          headers: ['Título', 'Categoria', 'Autor', 'Status', 'Visualizações'],
          rows: state.news.map((n) => [n.title, n.category, n.author, n.status, n.views]),
        };
      }

      case 'comercial': {
        const activeCo = state.companies.filter((c) => c.status === 'active').length;
        const pendingCo = state.companies.filter((c) => c.status === 'pending').length;
        const closedLeads = state.commercialLeads.filter((l) => l.stage === 'fechado').length;
        return {
          title: 'Relatório Comercial & CRM',
          summary: [
            { label: 'Empresas ativas', value: String(activeCo) },
            { label: 'Empresas pendentes', value: String(pendingCo) },
            { label: 'Leads comerciais', value: String(state.commercialLeads.length) },
            { label: 'Negócios fechados', value: String(closedLeads) },
          ],
          headers: ['Empresa', 'Contato', 'Plano de Interesse', 'Etapa', 'Valor Estimado'],
          rows: state.commercialLeads.map((l) => [
            l.companyName,
            l.contactName,
            l.interestedPlan || '-',
            l.stage,
            l.estimatedValue ? `R$ ${l.estimatedValue.toFixed(2)}` : '-',
          ]),
        };
      }

      case 'financeiro': {
        const approved = payments.filter((p) => p.status === 'approved');
        const pending = payments.filter((p) => p.status === 'pending');
        const refused = payments.filter((p) => p.status === 'refused');
        const refunded = payments.filter((p) => p.status === 'refunded');

        const receivedTotal = approved.reduce((acc, p) => acc + p.amount, 0);
        const pendingTotal = pending.reduce((acc, p) => acc + p.amount, 0);
        return {
          title: 'Relatório Financeiro (Recebido vs Previsto)',
          summary: [
            {
              label: 'Efetivamente Recebido (Aprovados)',
              value: `R$ ${receivedTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
            },
            {
              label: 'Aguardando Pagamento (Previsto)',
              value: `R$ ${pendingTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
            },
            { label: 'Recusados', value: String(refused.length) },
            { label: 'Reembolsos', value: String(refunded.length) },
          ],
          headers: ['Empresa', 'Plano', 'Método', 'Valor (R$)', 'Status', 'Data'],
          rows: payments.map((p) => [
            p.companyName,
            p.planName || '-',
            p.method.toUpperCase(),
            p.amount.toFixed(2),
            p.status,
            new Date(p.paidAt || p.createdAt).toLocaleDateString('pt-BR'),
          ]),
        };
      }

      case 'empregos': {
        return {
          title: 'Relatório de Empregos',
          summary: [
            { label: 'Vagas ativas', value: String(state.jobs.filter((j) => j.status === 'active').length) },
            { label: 'Vagas encerradas', value: String(state.jobs.filter((j) => j.status === 'closed').length) },
            { label: 'Currículos registrados', value: String(state.resumes.length) },
          ],
          headers: ['Vaga', 'Empresa', 'Cidade', 'Tipo', 'Status', 'Candidaturas'],
          rows: state.jobs.map((j) => [
            j.title,
            j.company,
            j.city,
            j.type,
            j.status,
            j.applicationsCount,
          ]),
        };
      }

      case 'publicidade': {
        const items = [
          ...state.banners.map((b) => ({
            nome: b.title,
            local: b.slot,
            impressoes: b.impressions,
            cliques: b.clicks,
          })),
          ...state.advertisements.map((a) => ({
            nome: a.title,
            local: a.placement,
            impressoes: a.impressions,
            cliques: a.clicks,
          })),
        ];
        const totalImp = items.reduce((a, b) => a + b.impressoes, 0);
        const totalCli = items.reduce((a, b) => a + b.cliques, 0);
        const ctr = totalImp > 0 ? ((totalCli / totalImp) * 100).toFixed(2) : '0.00';

        return {
          title: 'Relatório de Publicidade & Banners',
          summary: [
            { label: 'Campanhas e Banners', value: String(items.length) },
            { label: 'Impressões totais', value: String(totalImp) },
            { label: 'Cliques totais', value: String(totalCli) },
            { label: 'CTR médio', value: `${ctr}%` },
          ],
          headers: ['Campanha / Banner', 'Posição', 'Impressões', 'Cliques', 'CTR'],
          rows: items.map((i) => [
            i.nome,
            i.local,
            i.impressoes,
            i.cliques,
            i.impressoes > 0 ? `${((i.cliques / i.impressoes) * 100).toFixed(2)}%` : '0.00%',
          ]),
        };
      }

      case 'armazenamento': {
        const active = state.media.filter((m) => m.status === 'active');
        const photos = active.filter((m) => m.mimeType.startsWith('image/')).length;
        const videos = active.filter((m) => m.mimeType.startsWith('video/')).length;
        const docs = active.filter((m) => m.mimeType === 'application/pdf').length;
        const totalSize = active.reduce((acc, m) => acc + m.finalSize, 0);

        return {
          title: 'Relatório de Armazenamento Vercel Blob',
          summary: [
            { label: 'Total de arquivos ativos', value: String(active.length) },
            { label: 'Fotos / Imagens', value: String(photos) },
            { label: 'Vídeos', value: String(videos) },
            { label: 'Documentos PDF', value: String(docs) },
            { label: 'Espaço consumido', value: formatBytes(totalSize) },
          ],
          headers: ['Arquivo', 'Categoria', 'MIME', 'Original', 'Final', 'Data'],
          rows: active.map((m) => [
            m.originalName,
            m.category,
            m.mimeType,
            formatBytes(m.originalSize),
            formatBytes(m.finalSize),
            new Date(m.createdAt).toLocaleDateString('pt-BR'),
          ]),
        };
      }

      case 'radio_tv': {
        const plays = events.filter((e) => e.eventType === 'radio_play').length;
        const errors = events.filter((e) => e.eventType === 'radio_error').length;
        const tvViews = events.filter((e) => e.eventType === 'tv_view').length;
        const radioPageViews = events.filter(
          (e) => e.eventType === 'pageview' && e.path === '/web-radio'
        ).length;

        return {
          title: 'Relatório de Rádio Web & Web TV',
          summary: [
            { label: 'Inícios de reprodução na Rádio', value: String(plays) },
            { label: 'Eventos de erro de stream', value: String(errors) },
            { label: 'Acessos à página da Rádio', value: String(radioPageViews) },
            { label: 'Reproduções na Web TV', value: String(tvViews) },
          ],
          headers: ['Evento', 'Rota', 'Dispositivo', 'Data/Hora'],
          rows: events
            .filter(
              (e) =>
                e.eventType === 'radio_play' ||
                e.eventType === 'radio_error' ||
                e.eventType === 'tv_view'
            )
            .map((e) => [
              e.eventType,
              e.path,
              e.device,
              new Date(e.createdAt).toLocaleString('pt-BR'),
            ]),
        };
      }
    }
  }, [events, payments, state, tab]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-stone-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#205d39]">
            Central Analítica
          </p>
          <h1 className="font-editorial text-2xl font-bold text-[#222222]">
            RELATÓRIOS E INTELIGÊNCIA DO PORTAL
          </h1>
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
            <option value="ano">Este ano</option>
            <option value="custom">Personalizado</option>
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

          <button
            type="button"
            onClick={() =>
              exportRowsToCsv(
                `relatorio-${tab}-${new Date().toISOString().slice(0, 10)}.csv`,
                reportPayload.headers,
                reportPayload.rows
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-stone-100 hover:bg-stone-200 text-xs font-semibold rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </button>

          <button
            type="button"
            onClick={() =>
              exportReportToPdf({
                title: reportPayload.title,
                periodLabel: preset,
                summaryLines: reportPayload.summary,
                tableHeaders: reportPayload.headers,
                tableRows: reportPayload.rows,
                filename: `folha-serrana-${tab}.pdf`,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-semibold rounded-lg"
          >
            <FileText className="w-3.5 h-3.5" />
            Exportar PDF
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-stone-200 hover:bg-stone-50 text-xs font-semibold rounded-lg"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2 no-print">
        {(
          [
            ['audiencia', 'Audiência'],
            ['jornalistico', 'Jornalístico'],
            ['comercial', 'Comercial'],
            ['financeiro', 'Financeiro'],
            ['empregos', 'Empregos'],
            ['publicidade', 'Publicidade'],
            ['armazenamento', 'Armazenamento'],
            ['radio_tv', 'Rádio e TV'],
          ] as [ReportTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
              tab === id
                ? 'bg-[#006a4f] text-white'
                : 'bg-white border border-stone-200 text-stone-700 hover:border-[#205d39]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Report Body */}
      <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-6">
        <div className="border-b border-stone-200 pb-4 flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#222222]">
              {reportPayload.title}
            </h2>
            <p className="text-xs text-stone-500">
              Folha Serrana TV · Gerado em {new Date().toLocaleString('pt-BR')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {reportPayload.summary.map((s) => (
            <div key={s.label} className="p-3.5 bg-stone-50 rounded-xl border border-stone-200">
              <p className="text-xs text-stone-500">{s.label}</p>
              <p className="text-lg font-bold text-[#006a4f] tabular-nums mt-1">{s.value}</p>
            </div>
          ))}
        </div>

        {reportPayload.rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-stone-500 border border-dashed border-stone-200 rounded-xl">
            Ainda não existem registros reais para exibir nesta tabela no período selecionado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-stone-600">
                  {reportPayload.headers.map((h) => (
                    <th key={h} className="py-2.5 px-3 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {reportPayload.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-stone-50/60">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-2.5 px-3 text-stone-800 tabular-nums">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
