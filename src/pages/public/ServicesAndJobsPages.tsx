import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  Shield,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import {
  resolveOfficialEmail,
  resolvePixHolder,
  resolvePixKey,
} from '../../data/seedCatalog';
import { exportResumeToPdf } from '../../lib/exportReports';
import { generatePixQrDataUrl } from '../../utils/pixBrCode';
import type { CommercialLead, ContactMessage, Resume } from '../../types/portal';

function toWhatsappHref(phone?: string, text?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const clean = digits.length >= 10 ? (digits.startsWith('55') ? digits : `55${digits}`) : '5588988222140';
  return `https://wa.me/${clean}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

async function copyTextSafe(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function toMapsHref(query?: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    (query || 'Iracema CE').trim()
  )}`;
}

export const JobsPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { state } = usePortal();
  const [cityFilter, setCityFilter] = useState('Todas');
  const [typeFilter, setTypeFilter] = useState('Todos');

  const activeJobs = state.jobs.filter((j) => j.status === 'active');
  const filtered = activeJobs.filter((j) => {
    const okCity = cityFilter === 'Todas' || j.city === cityFilter;
    const okType = typeFilter === 'Todos' || j.type === typeFilter;
    return okCity && okType;
  });

  const cities = ['Todas', ...Array.from(new Set(activeJobs.map((j) => j.city)))];

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#1D4ED8] mb-1">
            Oportunidades no Vale do Jaguaribe
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#222222]">
            Empregos & Vagas
          </h1>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/curriculo')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg hover:bg-[#205d39] whitespace-nowrap shrink-0"
        >
          <FileText className="w-4 h-4" />
          Criar Currículo Gratuito com IA
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg"
        >
          {cities.map((c) => (
            <option key={c} value={c}>
              Cidade: {c}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg"
        >
          {['Todos', 'CLT', 'Temporário', 'Estágio', 'Autônomo', 'PJ'].map((t) => (
            <option key={t} value={t}>
              Modalidade: {t}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-3">
          <Briefcase className="w-8 h-8 text-zinc-600 mx-auto" />
          <p className="text-sm font-medium text-[#1A1A1A]">
            Nenhuma vaga aberta registrada no momento. Aproveite para preparar seu currículo gratuito!
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/curriculo')}
            className="px-4 py-2 bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
          >
            Gerar meu currículo agora
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((job) => (
            <div
              key={job.id}
              className="bg-white border border-stone-200 rounded-xl p-6 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-[#1D4ED8]">
                    {job.type} · {job.city}
                  </span>
                  <h2 className="font-editorial text-xl font-bold text-[#111111]">{job.title}</h2>
                  <p className="text-xs font-semibold text-zinc-800">{job.company}</p>
                </div>
                {job.salary && (
                  <span className="text-xs font-bold text-[#006a4f] tabular-nums shrink-0">
                    {job.salary}
                  </span>
                )}
              </div>
              {job.description && <p className="text-sm text-[#1A1A1A]">{job.description}</p>}
              {job.requirements && (
                <p className="text-xs font-medium text-zinc-800">Requisitos: {job.requirements}</p>
              )}
              <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-zinc-700 font-medium">
                  {job.deadline ? `Prazo: ${job.deadline}` : 'Inscrições abertas'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={toMapsHref(`${job.company} ${job.city}`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 border border-stone-200 rounded-md font-semibold text-stone-700 hover:border-[#006a4f] hover:text-[#006a4f]"
                  >
                    <MapPin className="w-3 h-3" />
                    Ver no mapa
                  </a>
                  {job.contact && (
                    <a
                      href={toWhatsappHref(
                        job.contact,
                        `Olá! Vi a vaga "${job.title}" no portal Folha Serrana TV e tenho interesse.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1 bg-[#006a4f] text-white rounded-md font-semibold hover:bg-[#205d39]"
                    >
                      <MessageCircle className="w-3 h-3" />
                      Candidatar ({job.contact})
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ResumeBuilderPage: React.FC = () => {
  const { saveItem, firebaseUser } = usePortal();
  const [resume, setResume] = useState<Resume>({
    fullName: '',
    email: '',
    phone: '',
    city: 'Iracema — CE',
    objective: '',
    experience: '',
    education: '',
    skills: '',
    template: 'moderno',
    createdAt: new Date().toISOString(),
  });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);

  const handleImproveWithAi = async () => {
    if (!resume.fullName.trim()) {
      setAiError('Informe seu nome completo antes de usar o assistente.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: resume.fullName,
          roleTarget: resume.objective,
          rawExperience: resume.experience,
          skills: resume.skills,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const rawErr = typeof data.error === 'string' ? data.error : '';
        const friendly =
          rawErr && !rawErr.trim().startsWith('{')
            ? rawErr
            : 'O assistente de IA está temporariamente ocupado. Tente novamente em instantes.';
        throw new Error(friendly);
      }
      setResume((prev) => ({
        ...prev,
        objective: data.result?.objective || prev.objective,
        experience: data.result?.experience || prev.experience,
        skills: data.result?.skills || prev.skills,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setAiError(
        msg && !msg.trim().startsWith('{')
          ? msg
          : 'Assistente temporariamente indisponível. Tente novamente em alguns segundos.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    exportResumeToPdf(resume);
    if (firebaseUser?.emailVerified) {
      await saveItem<Resume>('resumes', 'resumes', {
        ...resume,
        ownerId: firebaseUser.uid,
        createdAt: new Date().toISOString(),
      });
      setSavedOk(true);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-8">
      <div className="border-b border-stone-200 pb-6">
        <p className="text-xs font-bold uppercase tracking-widest text-[#006a4f] mb-1">
          Ferramenta Gratuita ao Trabalhador
        </p>
        <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#111111]">
          Gerador de Currículo Gratuito com IA
        </h1>
        <p className="text-sm font-medium text-[#1A1A1A] mt-2 max-w-2xl">
          Preencha seus dados, visualize em tempo real, aprimore a redação com Inteligência Artificial e baixe gratuitamente em PDF. Seus dados pessoais são protegidos (LGPD) e não ficam expostos publicamente.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form */}
        <div className="lg:col-span-6 bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-editorial text-xl font-bold">Seus Dados</h2>
            <select
              value={resume.template}
              onChange={(e) => setResume({ ...resume, template: e.target.value as Resume['template'] })}
              className="px-3 py-1.5 text-xs border border-stone-200 rounded-lg bg-stone-50 max-w-full"
            >
              <option value="moderno">Modelo Moderno (Verde)</option>
              <option value="classico">Modelo Clássico</option>
              <option value="executivo">Modelo Executivo</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Nome completo *"
              value={resume.fullName}
              onChange={(e) => setResume({ ...resume, fullName: e.target.value })}
              className="w-full min-w-0 sm:col-span-2 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Cidade / Estado"
              value={resume.city}
              onChange={(e) => setResume({ ...resume, city: e.target.value })}
              className="w-full min-w-0 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Telefone / WhatsApp"
              value={resume.phone}
              onChange={(e) => setResume({ ...resume, phone: e.target.value })}
              className="w-full min-w-0 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="email"
              placeholder="E-mail"
              value={resume.email}
              onChange={(e) => setResume({ ...resume, email: e.target.value })}
              className="w-full min-w-0 sm:col-span-2 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>

          <textarea
            rows={2}
            placeholder="Objetivo profissional (ex: Vendedor, Auxiliar Administrativo, Motorista...)"
            value={resume.objective}
            onChange={(e) => setResume({ ...resume, objective: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
          />
          <textarea
            rows={4}
            placeholder="Experiências anteriores (empresas, cargos e períodos)"
            value={resume.experience}
            onChange={(e) => setResume({ ...resume, experience: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
          />
          <textarea
            rows={2}
            placeholder="Formação escolar / cursos"
            value={resume.education}
            onChange={(e) => setResume({ ...resume, education: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
          />
          <textarea
            rows={2}
            placeholder="Habilidades (ex: Informática, Atendimento ao público, CNH B...)"
            value={resume.skills}
            onChange={(e) => setResume({ ...resume, skills: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
          />

          {aiError && <p className="text-xs text-red-600">{aiError}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void handleImproveWithAi()}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-stone-900 text-white text-xs font-semibold rounded-lg hover:bg-stone-800 disabled:opacity-60"
            >
              {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Organizar texto com IA
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#205d39] text-white text-xs font-semibold rounded-lg hover:bg-[#006a4f]"
            >
              <Download className="w-4 h-4" />
              Baixar Currículo em PDF
            </button>
          </div>
          {savedOk && (
            <p className="text-xs text-[#205d39]">Currículo salvo com segurança em sua conta.</p>
          )}
        </div>

        {/* Live Preview */}
        <div className="lg:col-span-6">
          <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm">
            <div
              className={`p-6 text-white ${
                resume.template === 'executivo'
                  ? 'bg-slate-900'
                  : resume.template === 'moderno'
                  ? 'bg-[#006a4f]'
                  : 'bg-stone-800'
              }`}
            >
              <h2 className="font-editorial text-2xl font-bold">
                {resume.fullName || 'Seu Nome Completo'}
              </h2>
              <p className="text-xs text-white font-medium mt-1">
                {[resume.city, resume.phone, resume.email].filter(Boolean).join('  ·  ')}
              </p>
            </div>
            <div className="p-6 space-y-5 text-sm text-stone-700 min-h-[420px]">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#006a4f] border-b border-stone-200 pb-1 mb-2">
                  Objetivo Profissional
                </h3>
                <p className="whitespace-pre-line">
                  {resume.objective || 'Descreva aqui a área ou cargo desejado.'}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#006a4f] border-b border-stone-200 pb-1 mb-2">
                  Experiência Profissional
                </h3>
                <p className="whitespace-pre-line">
                  {resume.experience || 'Suas experiências de trabalho aparecerão aqui.'}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#006a4f] border-b border-stone-200 pb-1 mb-2">
                  Formação Acadêmica
                </h3>
                <p className="whitespace-pre-line">
                  {resume.education || 'Ensino médio, cursos técnicos ou graduação.'}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#006a4f] border-b border-stone-200 pb-1 mb-2">
                  Habilidades
                </h3>
                <p className="whitespace-pre-line">
                  {resume.skills || 'Competências práticas e conhecimentos.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ClassifiedsUtilityPage: React.FC<{ mode: 'classificados' | 'servicos-publicos' }> = ({
  mode,
}) => {
  const { state } = usePortal();
  const [cat, setCat] = useState('Todos');
  const [expandedClassifiedId, setExpandedClassifiedId] = useState<string | null>(null);
  const [expandedCitizenKey, setExpandedCitizenKey] = useState<string | null>(null);

  if (mode === 'classificados') {
    const active = state.classifieds.filter(
      (c) => c.status === 'active' && (cat === 'Todos' || c.category === cat)
    );
    return (
      <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-8">
        <div className="border-b border-stone-200 pb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#205d39] mb-1">
            Negócios & Oportunidades Regionais
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#222222]">
            Classificados Folha Serrana
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            'Todos',
            'Imóveis',
            'Veículos',
            'Agronegócio',
            'Casa e escritório',
            'Produtos',
            'Serviços',
            'Oportunidades',
          ].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                cat === c
                  ? 'bg-[#006a4f] text-white'
                  : 'bg-white border border-stone-200 text-stone-700'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {active.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-2">
            <Tag className="w-7 h-7 text-zinc-600 mx-auto" />
            <p className="text-sm font-medium text-[#1A1A1A]">
              Nenhum anúncio classificado ativo nesta categoria.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {active.map((item, idx) => {
              const rowKey = item.id || `${item.title}-${idx}`;
              const isExpanded = expandedClassifiedId === rowKey;
              return (
                <div
                  key={rowKey}
                  className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col"
                >
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-44 object-cover"
                    />
                  )}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#006a4f]">{item.category}</span>
                        {item.price && (
                          <span className="text-xs font-bold text-[#006a4f] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded tabular-nums">
                            {item.price}
                          </span>
                        )}
                      </div>
                      <h2 className="font-editorial text-lg font-bold text-[#111111] mt-1.5">
                        {item.title}
                      </h2>
                      <p className="text-xs text-zinc-600 mt-1">{item.city || 'Iracema — CE'}</p>
                      {(isExpanded || !item.description) && item.description && (
                        <p className="text-sm text-[#1A1A1A] mt-2 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2.5 pt-3 border-t border-stone-100">
                      <button
                        type="button"
                        onClick={() => setExpandedClassifiedId(isExpanded ? null : rowKey)}
                        className="w-full flex items-center justify-between text-xs font-semibold text-zinc-700 hover:text-[#006a4f]"
                      >
                        <span>
                          {isExpanded
                            ? 'Ocultar opções'
                            : 'Toque para expandir · WhatsApp e mapa'}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <a
                            href={toWhatsappHref(
                              item.contact,
                              `Olá! Tenho interesse no classificado "${item.title}" publicado na Folha Serrana TV.`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#006a4f] text-white text-xs font-semibold rounded-md hover:bg-[#205d39]"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Falar no WhatsApp
                          </a>
                          <a
                            href={toMapsHref(`${item.city || 'Iracema CE'} ${item.title}`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-stone-200 text-stone-700 text-xs font-semibold rounded-md hover:border-[#006a4f] hover:text-[#006a4f]"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            Ver no mapa
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const activeServices = state.publicServices.filter((s) => s.active);
  const emergencyServices = activeServices.filter(
    (s) =>
      s.isEmergency === true ||
      ['192', '190', '193', '197', '156'].includes((s.phone || '').trim())
  );
  const services = activeServices.filter((s) => cat === 'Todos' || s.category === cat);

  const citizenGuides = [
    {
      key: 'rg-cpf',
      title: 'Emissão de RG e CPF',
      desc: 'Informações sobre documentação, locais e prazos.',
      details:
        'Atendimento presencial mediante agendamento nos postos de identificação municipal, Casa do Cidadão e Vapt Vupt regional. Leve certidão de nascimento ou casamento atualizada e comprovante de residência de Iracema.',
      actionLabel: 'Central 156 (Ceará)',
      href: 'tel:156',
      external: false,
    },
    {
      key: 'saude-vacina',
      title: 'Saúde e vacinação',
      desc: 'Unidades Básicas de Saúde, calendário de vacinação e emergências.',
      details:
        'Procure a UBS do seu bairro ou distrito de segunda a sexta-feira (07h30 às 17h00) com cartão do SUS e caderneta de vacinação. Em urgências médicas, ligue 192 (SAMU).',
      actionLabel: 'Localizar UBS no mapa',
      href: 'https://www.google.com/maps/search/UBS+Iracema+CE',
      external: true,
    },
    {
      key: 'educacao',
      title: 'Educação e matrículas',
      desc: 'Matrículas, transporte escolar e calendário da rede municipal.',
      details:
        'Matrículas, transferências e rotas do transporte escolar universitário e da rede pública são atendidas diretamente na Secretaria Municipal de Educação de Iracema ou na secretaria de cada escola.',
      actionLabel: 'Falar com a Redação',
      href: toWhatsappHref(
        state.settings.whatsapp,
        'Olá! Preciso de informações sobre educação e matrículas em Iracema.'
      ),
      external: true,
    },
    {
      key: 'emergencias',
      title: 'Emergências',
      desc: 'SAMU 192 · Bombeiros 193 · Polícia Militar 190.',
      details:
        'Atendimento gratuito 24 horas para urgências médicas (192), incêndios e resgates (193), ocorrências policiais (190) e Polícia Civil (197).',
      actionLabel: 'Ligar SAMU 192',
      href: 'tel:192',
      external: false,
    },
    {
      key: 'hospitais-ubs',
      title: 'Hospitais e UBS',
      desc: 'Localize hospitais e unidades básicas de saúde pelo mapa.',
      details:
        'Consulte unidades de saúde em Iracema e encaminhamentos ao Hospital Regional Vale do Jaguaribe diretamente no mapa interativo.',
      actionLabel: 'Hospital Regional Vale do Jaguaribe',
      href: 'https://www.google.com/maps/search/Hospital+Regional+Vale+do+Jaguaribe+Limoeiro+do+Norte+CE',
      external: true,
    },
    {
      key: 'certidoes',
      title: 'Certidões e alvarás',
      desc: 'Solicitação de certidões, alvarás e demais documentos municipais.',
      details:
        'Alvarás de funcionamento, certidões negativas municipais e atendimento tributário podem ser solicitados junto ao setor de tributos da Prefeitura Municipal de Iracema.',
      actionLabel: 'Localizar Prefeitura no mapa',
      href: 'https://www.google.com/maps/search/Prefeitura+Municipal+de+Iracema+CE',
      external: true,
    },
    {
      key: 'agua-saneamento',
      title: 'Água e saneamento',
      desc: 'Orientações sobre abastecimento, vazamentos e solicitações.',
      details:
        'Registre falta de água, vazamentos na rede pública ou pedidos de religação nos canais da Cagece ou na Central de Atendimento do Governo do Ceará pelo telefone 156.',
      actionLabel: 'Ligar Central 156',
      href: 'tel:156',
      external: false,
    },
  ];

  const usefulLinks = [
    { label: 'SAMU 192', href: 'tel:192', external: false },
    { label: 'Bombeiros 193', href: 'tel:193', external: false },
    { label: 'Polícia Militar 190', href: 'tel:190', external: false },
    { label: 'Polícia Civil 197', href: 'tel:197', external: false },
    {
      label: 'Hospitais no mapa',
      href: 'https://www.google.com/maps/search/Hospital+Regional+Vale+do+Jaguaribe+Limoeiro+do+Norte+CE',
      external: true,
    },
    {
      label: 'UBS Iracema',
      href: 'https://www.google.com/maps/search/UBS+Iracema+CE',
      external: true,
    },
    {
      label: 'Delegacia de Iracema',
      href: 'https://www.google.com/maps/search/Delegacia+de+Pol%C3%ADcia+Civil+Iracema+CE',
      external: true,
    },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-10">
      <div className="border-b border-stone-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#ff5200] mb-1">
          Utilidade Pública Municipal
        </p>
        <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#222222]">
          Prestação de Serviços
        </h1>
        <p className="text-sm text-zinc-700 mt-1">
          Informações úteis e serviços públicos para o cidadão iracemense
        </p>
      </div>

      {/* Emergências e serviços essenciais (24h) */}
      {emergencyServices.length > 0 && (
        <section className="bg-[#006a4f] text-white rounded-2xl p-6 sm:p-8 space-y-6 border-b-4 border-[#ff5200]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 font-editorial text-2xl font-bold text-white">
              <AlertTriangle className="w-5 h-5 text-[#ff5200]" />
              Emergências e serviços essenciais
            </span>
            <span className="text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-white/15 border border-white/25 text-white">
              LIGAÇÃO DIRETA · 24H
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {emergencyServices.map((srv) => {
              const dialPhone = (srv.phone || '').replace(/\D/g, '');
              const isHospitalCard =
                srv.name.toLowerCase().includes('hospital') ||
                (srv.address || '').toLowerCase().includes('hospital regional');
              return (
                <div
                  key={srv.id || srv.name}
                  className="bg-white/10 border border-white/20 rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <h2 className="font-editorial text-lg font-bold text-white">{srv.name}</h2>
                    {srv.notes && (
                      <p className="text-xs text-emerald-50/95 leading-relaxed">{srv.notes}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {dialPhone && (
                        <a
                          href={`tel:${dialPhone}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-[#006a4f] hover:bg-emerald-50 text-xs font-bold rounded-lg transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#ff5200]" />
                          Ligar {srv.phone}
                        </a>
                      )}
                      {srv.mapUrl && (
                        <a
                          href={srv.mapUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-semibold rounded-lg transition-colors"
                        >
                          <MapPin className="w-3.5 h-3.5 text-[#ff5200]" />
                          Ver no mapa
                        </a>
                      )}
                    </div>
                    {isHospitalCard && (
                      <a
                        href="https://www.google.com/maps/search/Hospital+Regional+Vale+do+Jaguaribe+Limoeiro+do+Norte+CE"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 w-full px-3 py-2 bg-white/10 hover:bg-white/20 border border-white/25 rounded-lg text-xs font-semibold text-white transition-colors"
                      >
                        <Building2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Hospital Regional Vale do Jaguaribe</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-emerald-50 pt-2 border-t border-white/15">
            Em situação de risco imediato, ligue primeiro para o <strong>192 (SAMU)</strong>. Para incêndio e resgate, <strong>193</strong>. Segurança pública, <strong>190</strong>.
          </p>
        </section>
      )}

      {/* Serviços ao Cidadão */}
      <section className="space-y-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#006a4f] mb-1">
            Atendimento & Orientações
          </p>
          <h2 className="font-editorial text-2xl font-bold text-[#222222]">
            Serviços ao Cidadão
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {citizenGuides.map((guide) => {
            const isOpen = expandedCitizenKey === guide.key;
            return (
              <div
                key={guide.key}
                className="bg-white border border-stone-200 border-t-2 border-t-[#006a4f] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#006a4f]">
                    <Shield className="w-4 h-4" />
                  </div>
                  <h3 className="font-editorial text-lg font-bold text-[#111111]">{guide.title}</h3>
                  <p className="text-xs text-zinc-700 leading-relaxed">{guide.desc}</p>
                  {isOpen && (
                    <div className="mt-2 p-3 bg-stone-50 border border-stone-200 rounded-lg text-xs text-[#1A1A1A] space-y-2">
                      <p>{guide.details}</p>
                      <a
                        href={guide.href}
                        target={guide.external ? '_blank' : undefined}
                        rel={guide.external ? 'noopener noreferrer' : undefined}
                        className="inline-flex items-center gap-1.5 font-bold text-[#006a4f] hover:underline"
                      >
                        {guide.actionLabel}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setExpandedCitizenKey(isOpen ? null : guide.key)}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 border border-stone-300 hover:border-[#006a4f] hover:text-[#006a4f] rounded-full text-xs font-semibold text-[#111111] transition-colors"
                  >
                    {isOpen ? 'Fechar' : 'Acessar →'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-wrap items-center gap-2.5">
          <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-700 mr-1">
            LINKS ÚTEIS:
          </span>
          {usefulLinks.map((lnk) => (
            <a
              key={lnk.label}
              href={lnk.href}
              target={lnk.external ? '_blank' : undefined}
              rel={lnk.external ? 'noopener noreferrer' : undefined}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-stone-200 hover:border-[#006a4f] hover:text-[#006a4f] rounded-full text-xs font-semibold text-[#111111] transition-colors"
            >
              <ExternalLink className="w-3 h-3 text-[#006a4f]" />
              {lnk.label}
            </a>
          ))}
        </div>
      </section>

      {/* Filterable Full Directory from Admin Utilidade Pública */}
      <section className="space-y-4 pt-2 border-t border-stone-200">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-editorial text-2xl font-bold text-[#222222]">
            Telefones Úteis & Órgãos Cadastrados
          </h2>
          <div className="flex flex-wrap gap-2">
            {[
              'Todos',
              'Hospital',
              'Escola',
              'Farmácia',
              'Órgão Público',
              'Segurança',
              'Comunicado',
              'Telefone Útil',
            ].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  cat === c
                    ? 'bg-[#006a4f] text-white'
                    : 'bg-white border border-stone-200 text-stone-700'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {services.map((srv) => (
            <div key={srv.id} className="bg-white border border-stone-200 rounded-xl p-6 space-y-2">
              <span className="text-xs font-semibold text-[#205d39]">{srv.category}</span>
              <h3 className="font-editorial text-xl font-bold text-[#222222]">{srv.name}</h3>
              <div className="flex flex-wrap gap-4 text-xs text-stone-700 pt-1">
                {srv.phone && (
                  <a
                    href={`tel:${srv.phone.replace(/\D/g, '')}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#006a4f] hover:underline tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {srv.phone}
                  </a>
                )}
                {srv.address && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    {srv.address}
                  </span>
                )}
              </div>
              {srv.hours && <p className="text-xs font-medium text-zinc-700">Horário: {srv.hours}</p>}
              {srv.notes && <p className="text-sm text-[#1A1A1A] pt-1">{srv.notes}</p>}
              {srv.mapUrl && (
                <div className="pt-1">
                  <a
                    href={srv.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#006a4f] hover:underline"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Ver localização no mapa
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export const AdvertiseContactLegalPage: React.FC<{
  mode: 'anuncie' | 'contato' | 'privacidade' | 'termos';
}> = ({ mode }) => {
  const { state, saveItem } = usePortal();
  const activePlans = [...state.plans]
    .filter((p) => p.active)
    .sort((a, b) => a.order - b.order);
  const defaultPlanName =
    activePlans.find((p) => p.highlighted)?.name ||
    activePlans[0]?.name ||
    'Plano Profissional';

  const [selectedPlan, setSelectedPlan] = useState(defaultPlanName);
  const [personName, setPersonName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [method, setMethod] = useState<'pix' | 'boleto' | 'cartao'>('pix');
  const [notes, setNotes] = useState('');
  const [checkoutState, setCheckoutState] = useState<{ loading: boolean; msg: string | null }>({
    loading: false,
    msg: null,
  });
  const pixCardRef = useRef<HTMLDivElement | null>(null);
  const [pixQrDataUrl, setPixQrDataUrl] = useState<string>('');
  const [pixPayload, setPixPayload] = useState<string>('');
  const [pixCopied, setPixCopied] = useState(false);
  const [pixCodeCopied, setPixCodeCopied] = useState(false);

  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });
  const [contactSent, setContactSent] = useState(false);

  const selectedPlanObj =
    activePlans.find((p) => p.name === selectedPlan) ||
    activePlans.find((p) => p.highlighted) ||
    activePlans[0] ||
    state.plans[0];
  const pixKey = resolvePixKey(state.settings.pixKey);
  const pixHolder = resolvePixHolder(state.settings.pixHolder);
  const selectedPriceLabel = selectedPlanObj
    ? `R$ ${selectedPlanObj.price.toFixed(2).replace('.', ',')}`
    : '';
  const whatsappDisplay = state.settings.whatsapp || '(88) 9 8822-2140';

  const receiptLines = [
    'Olá, Clara! Realizei o pagamento via PIX para anunciar na Folha Serrana TV.',
    `• Plano: ${selectedPlanObj?.name || selectedPlan}${selectedPriceLabel ? ` (${selectedPriceLabel})` : ''}`,
    companyName.trim() ? `• Empresa: ${companyName.trim()}` : '',
    personName.trim() || contactName.trim()
      ? `• Responsável: ${(contactName || personName).trim()}`
      : '',
    phone.trim() ? `• WhatsApp: ${phone.trim()}` : '',
    method !== 'pix' ? `• Forma escolhida: ${method.toUpperCase()}` : '',
    'Segue o comprovante em anexo para ativação do meu anúncio!',
  ].filter(Boolean);

  const claraWhatsappHref = toWhatsappHref(state.settings.whatsapp, receiptLines.join('\n'));

  useEffect(() => {
    if (mode !== 'anuncie') return;
    let active = true;
    void generatePixQrDataUrl({
      pixKey,
      merchantName: pixHolder,
      merchantCity: 'Iracema',
      amount: selectedPlanObj?.price,
      txid: 'FOLHASERRANA',
    })
      .then((res) => {
        if (active) {
          setPixQrDataUrl(res.dataUrl);
          setPixPayload(res.payload);
        }
      })
      .catch(() => {
        if (active) {
          setPixQrDataUrl('');
          setPixPayload('');
        }
      });
    return () => {
      active = false;
    };
  }, [mode, pixKey, pixHolder, selectedPlanObj?.price]);

  if (mode === 'privacidade' || mode === 'termos') {
    return (
      <div className="max-w-3xl mx-auto px-4 md:px-6 py-10 space-y-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#205d39]">
          <ShieldCheck className="w-4 h-4" />
          <span>Conformidade Legal & LGPD</span>
        </div>
        <h1 className="font-editorial text-3xl font-bold text-[#222222]">
          {mode === 'privacidade' ? 'Política de Privacidade & LGPD' : 'Termos de Uso do Portal'}
        </h1>
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4 text-sm text-stone-700 leading-relaxed">
          <p>
            A <strong>Folha Serrana TV</strong> (Iracema — CE) respeita a privacidade dos leitores, ouvintes, anunciantes e candidatos que utilizam nossos serviços digitais, em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).
          </p>
          <p>
            Dados informados no Gerador Gratuito de Currículos ou formulários de contato são utilizados exclusivamente para a finalidade solicitada pelo titular e jamais são comercializados com terceiros.
          </p>
          <p>
            Para solicitações de exclusão ou atualização de dados pessoais, entre em contato pelo WhatsApp oficial {state.settings.whatsapp || '(88) 9 8822-2140'} ou pelo e-mail{' '}
            <a
              href={`mailto:${resolveOfficialEmail(state.settings.email)}`}
              className="font-semibold text-[#006a4f] hover:underline"
            >
              {resolveOfficialEmail(state.settings.email)}
            </a>
            .
          </p>
        </div>
      </div>
    );
  }

  if (mode === 'contato') {
    const handleContactSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      const payload: ContactMessage = {
        ...contactForm,
        status: 'new',
        createdAt: new Date().toISOString(),
      };
      await saveItem<ContactMessage>('contacts', 'contacts', payload);
      setContactForm({ name: '', email: '', phone: '', subject: '', message: '' });
      setContactSent(true);
    };

    return (
      <div className="max-w-4xl mx-auto px-4 md:px-6 py-8 space-y-8">
        <div className="border-b border-stone-200 pb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#205d39] mb-1">
            Atendimento & Redação
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#222222]">
            Fale com a Folha Serrana TV
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-4 bg-white border border-stone-200 rounded-xl p-6">
            <h2 className="font-editorial text-xl font-bold text-[#111111]">Canais Diretos</h2>
            <p className="text-sm text-[#1A1A1A]">
              Envie pautas, sugestões de reportagens, comunicados comunitários ou solicitações comerciais.
            </p>
            <div className="space-y-2 text-sm text-stone-700 pt-2">
              <p>
                <strong>WhatsApp:</strong> {state.settings.whatsapp || '(88) 9 8822-2140'}
              </p>
              <p>
                <strong>E-mail oficial:</strong>{' '}
                <a
                  href={`mailto:${resolveOfficialEmail(state.settings.email)}`}
                  className="text-[#006a4f] font-semibold hover:underline break-all"
                >
                  {resolveOfficialEmail(state.settings.email)}
                </a>
              </p>
              <p>
                <strong>Localização:</strong> Iracema — Ceará · Vale do Jaguaribe
              </p>
            </div>
            <a
              href="https://wa.me/5588988222140"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block w-full text-center py-2.5 bg-[#205d39] text-white text-xs font-semibold rounded-lg hover:bg-[#006a4f]"
            >
              Abrir WhatsApp da Redação
            </a>
          </div>

          <form
            onSubmit={(e) => void handleContactSubmit(e)}
            className="md:col-span-7 bg-white border border-stone-200 rounded-xl p-6 space-y-4"
          >
            <input
              type="text"
              required
              placeholder="Seu nome"
              value={contactForm.name}
              onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="email"
                required
                placeholder="Seu e-mail"
                value={contactForm.email}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
              <input
                type="text"
                placeholder="Telefone / WhatsApp"
                value={contactForm.phone}
                onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Assunto"
              value={contactForm.subject}
              onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <textarea
              rows={4}
              required
              placeholder="Escreva sua mensagem..."
              value={contactForm.message}
              onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            {contactSent && (
              <p className="text-xs font-semibold text-[#205d39]">
                Mensagem registrada com sucesso! Nossa equipe responderá em breve.
              </p>
            )}
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg hover:bg-[#205d39]"
            >
              Enviar Mensagem
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Anuncie & Planos Comerciais
  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    const planObj = selectedPlanObj || { name: selectedPlan, price: 100 };
    const cleanCompany = companyName.trim() || personName.trim();
    const cleanContact = contactName.trim() || personName.trim();
    if (!cleanCompany || !cleanContact) {
      setCheckoutState({
        loading: false,
        msg: 'Informe seu nome e o nome da empresa para prosseguir.',
      });
      return;
    }

    setCheckoutState({ loading: true, msg: null });

    const noteParts = [
      personName.trim() ? `Solicitante: ${personName.trim()}` : '',
      `Pagamento: ${method.toUpperCase()}`,
      notes.trim() ? `Obs: ${notes.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    const lead: CommercialLead = {
      companyName: cleanCompany,
      contactName: cleanContact,
      email: email.trim(),
      phone: phone.trim(),
      interestedPlan: planObj.name,
      stage: 'proposta',
      estimatedValue: planObj.price,
      notes: noteParts,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await saveItem<CommercialLead>('commercial_leads', 'commercialLeads', lead);

    try {
      const res = await fetch('/api/payments/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planName: planObj.name,
          amount: planObj.price,
          companyName: cleanCompany,
          contactEmail: email,
          method,
        }),
      });
      const data = await res.json();
      if (res.ok && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setCheckoutState({
        loading: false,
        msg:
          method === 'pix'
            ? 'Solicitação registrada! Escaneie o QR Code PIX ou copie a chave e envie o comprovante para a Clara pelo WhatsApp.'
            : data.error ||
              'Solicitação comercial registrada! Envie o comprovante ou combine os detalhes com a Clara pelo WhatsApp.',
      });
      if (method === 'pix' && pixCardRef.current) {
        pixCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } catch {
      setCheckoutState({
        loading: false,
        msg: `Solicitação registrada! Utilize o PIX ao lado ou fale com a Clara pelo WhatsApp ${whatsappDisplay}.`,
      });
      if (method === 'pix' && pixCardRef.current) {
        pixCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  };

  const handleCopyPixKey = async () => {
    const ok = await copyTextSafe(pixKey);
    if (ok) {
      setPixCopied(true);
      setTimeout(() => setPixCopied(false), 2600);
    }
  };

  const handleCopyPixCode = async () => {
    if (!pixPayload) return;
    const ok = await copyTextSafe(pixPayload);
    if (ok) {
      setPixCodeCopied(true);
      setTimeout(() => setPixCodeCopied(false), 2600);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-10">
      {/* Header / Callout Banner matching current design */}
      <div className="bg-[#006a4f] text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b-4 border-[#ff5200]">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-block px-3 py-1 rounded-full bg-[#ff5200] text-[10px] font-bold uppercase tracking-widest text-white">
            ESPAÇO PUBLICITÁRIO
          </span>
          <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-white leading-tight">
            Seu anúncio também pode estar aqui. Divulgue sua marca para toda a região!
          </h1>
          <p className="text-sm text-emerald-50 font-medium">
            Escolha um dos planos abaixo, preencha o formulário de contratação e a nossa equipe entrará em contato para ativar sua publicidade.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <a
            href={claraWhatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            Falar no WhatsApp
          </a>
          <a
            href="#contratar-plano"
            className="inline-flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 border border-white/30 text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            Formulário de Contato
          </a>
        </div>
      </div>

      {/* Plans Grid */}
      <div
        className={`grid grid-cols-1 gap-5 ${
          activePlans.length <= 3 ? 'md:grid-cols-3' : 'md:grid-cols-3 lg:grid-cols-4'
        }`}
      >
        {activePlans.map((plan) => {
          const cycleSuffix =
            plan.billingCycle === 'quarterly'
              ? '/trimestre'
              : plan.billingCycle === 'annual'
              ? '/ano'
              : plan.billingCycle === 'one_time'
              ? ' único'
              : '/mês';
          const isSelected = selectedPlanObj?.name === plan.name;
          return (
            <div
              key={plan.id || plan.slug}
              onClick={() => setSelectedPlan(plan.name)}
              className={`relative cursor-pointer rounded-xl p-6 border flex flex-col justify-between gap-5 transition-colors ${
                isSelected
                  ? 'border-[#ff5200] bg-white shadow-md ring-1 ring-[#ff5200]/30'
                  : plan.highlighted
                  ? 'border-[#ff5200] bg-white'
                  : 'border-stone-200 bg-white hover:border-stone-300'
              }`}
            >
              {plan.highlighted && (
                <span className="absolute -top-3 right-5 px-3 py-1 rounded-full bg-[#ff5200] text-white text-[10px] font-bold uppercase tracking-widest">
                  MAIS ESCOLHIDO
                </span>
              )}
              <div className="space-y-3">
                <h2 className="font-editorial text-xl font-bold text-[#111111]">{plan.name}</h2>
                <p className="text-3xl font-extrabold text-[#006a4f] tabular-nums">
                  R$ {plan.price % 1 === 0 ? plan.price.toFixed(0) : plan.price.toFixed(2).replace('.', ',')}
                  <span className="text-xs font-semibold text-zinc-700">{cycleSuffix}</span>
                </p>
                {plan.description && (
                  <p className="text-xs text-[#1A1A1A] font-medium">{plan.description}</p>
                )}
                <ul className="space-y-2 pt-3 border-t border-stone-100 text-xs text-[#1A1A1A]">
                  {(plan.features || []).map((f, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-[#205d39] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <a
                href="#contratar-plano"
                onClick={() => setSelectedPlan(plan.name)}
                className={`w-full text-center py-2.5 text-xs font-bold rounded-lg transition-colors ${
                  isSelected
                    ? 'bg-[#006a4f] text-white'
                    : 'bg-white border border-stone-300 text-stone-800 hover:bg-stone-100'
                }`}
              >
                {isSelected ? 'Plano Selecionado' : 'Selecionar Plano'}
              </a>
            </div>
          );
        })}
      </div>

      {/* Contracting Form + PIX QR Code Side-by-Side */}
      <div id="contratar-plano" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={(e) => void handleCheckout(e)}
          className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 space-y-4"
        >
          <div>
            <h2 className="font-editorial text-2xl font-bold text-[#222222]">
              Contratar Plano: {selectedPlanObj?.name || selectedPlan}
            </h2>
            <p className="text-xs text-zinc-600 mt-1">
              Preencha os dados abaixo. Enviaremos tudo para a Clara confirmar seu anúncio.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Nome da pessoa
              </label>
              <input
                type="text"
                required
                placeholder="Seu nome completo"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Nome da empresa
              </label>
              <input
                type="text"
                required
                placeholder="Razão / nome fantasia"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Responsável
              </label>
              <input
                type="text"
                placeholder="Quem responde pelo anúncio"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">WhatsApp</label>
              <input
                type="text"
                required
                placeholder="(88) 9 9999-9999"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              E-mail comercial
            </label>
            <input
              type="email"
              required
              placeholder="contato@empresa.com.br"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Plano escolhido
            </label>
            <select
              value={selectedPlanObj?.name || selectedPlan}
              onChange={(e) => setSelectedPlan(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg bg-white"
            >
              {activePlans.map((p) => (
                <option key={p.id || p.slug} value={p.name}>
                  {p.name} — R$ {p.price.toFixed(2).replace('.', ',')}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-stone-700">
              Forma de pagamento
            </span>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'pix', label: 'PIX' },
                { id: 'boleto', label: 'Boleto' },
                { id: 'cartao', label: 'Cartão' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  className={`py-2 rounded-lg text-xs font-bold border transition-colors ${
                    method === m.id
                      ? 'bg-emerald-50 border-[#006a4f] text-[#006a4f]'
                      : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Observações (opcional)
            </label>
            <textarea
              rows={3}
              placeholder="Conte mais sobre sua empresa ou anúncio"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>

          {checkoutState.msg && (
            <div className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg p-3 space-y-2">
              <p>{checkoutState.msg}</p>
              <a
                href={claraWhatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-bold text-[#006a4f] hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Enviar comprovante para a Clara no WhatsApp →
              </a>
            </div>
          )}

          <button
            type="submit"
            disabled={checkoutState.loading}
            className="w-full py-3 bg-[#ff5200] hover:bg-orange-600 text-white text-xs font-bold rounded-lg disabled:opacity-60 transition-colors"
          >
            {checkoutState.loading ? 'Processando...' : 'Prosseguir para Contratação'}
          </button>
        </form>

        {/* Pague com PIX Card (styled to match official Folha Serrana TV card + direct WhatsApp receipt flow) */}
        <div
          ref={pixCardRef}
          className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-6 space-y-4 text-center shadow-sm"
        >
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-bold text-[#0b3d2c]">Pague com PIX</h2>
            <p className="text-xs text-zinc-600">
              Escaneie o QR Code ou copie a chave abaixo.
            </p>
            {selectedPlanObj && (
              <p className="text-xs font-semibold text-[#006a4f] pt-0.5 tabular-nums">
                {selectedPlanObj.name} · {selectedPriceLabel}
              </p>
            )}
          </div>

          <div className="mx-auto w-56 h-56 p-3 bg-white border border-stone-200 rounded-2xl shadow-xs flex items-center justify-center">
            {pixQrDataUrl ? (
              <img
                src={pixQrDataUrl}
                alt={`QR Code PIX para ${selectedPlanObj?.name || selectedPlan}`}
                className="w-full h-full object-contain"
              />
            ) : (
              <QrCode className="w-16 h-16 text-[#0b3d2c]" />
            )}
          </div>

          <div className="border border-dashed border-[#0b3d2c]/40 bg-emerald-50/40 rounded-lg px-3 py-2.5 text-xs font-bold text-[#0b3d2c] break-all">
            {pixKey} - {pixHolder}
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => void handleCopyPixKey()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#0b3d2c] hover:bg-[#006a4f] text-white text-xs font-bold rounded-lg transition-colors"
            >
              {pixCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {pixCopied ? 'Chave PIX copiada!' : 'Copiar chave PIX'}
            </button>

            {pixPayload && (
              <button
                type="button"
                onClick={() => void handleCopyPixCode()}
                className="w-full inline-flex items-center justify-center gap-2 py-2 bg-white hover:bg-emerald-50 border border-[#0b3d2c]/30 text-[#0b3d2c] text-xs font-semibold rounded-lg transition-colors"
              >
                {pixCodeCopied ? <Check className="w-3.5 h-3.5" /> : <QrCode className="w-3.5 h-3.5" />}
                {pixCodeCopied
                  ? 'Código Copia e Cola copiado!'
                  : `Copiar PIX Copia e Cola (${selectedPriceLabel})`}
              </button>
            )}
          </div>

          {/* 3-step receipt guide + direct WhatsApp button */}
          <div className="border-t border-stone-200 pt-4 space-y-3 text-left">
            <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-semibold text-stone-700">
              <div className="bg-stone-50 border border-stone-200 rounded-lg p-2">
                <span className="block text-[#0b3d2c] font-extrabold text-xs">1</span>
                Pague no app do banco
              </div>
              <div className="bg-stone-50 border border-stone-200 rounded-lg p-2">
                <span className="block text-[#0b3d2c] font-extrabold text-xs">2</span>
                Salve o comprovante
              </div>
              <div className="bg-stone-50 border border-stone-200 rounded-lg p-2">
                <span className="block text-[#0b3d2c] font-extrabold text-xs">3</span>
                Envie no WhatsApp
              </div>
            </div>

            <a
              href={claraWhatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#15803d] hover:bg-[#166534] text-white text-xs font-bold rounded-lg transition-colors shadow-xs"
            >
              <MessageCircle className="w-4 h-4" />
              Enviar comprovante no WhatsApp ({whatsappDisplay})
            </a>
          </div>

          <p className="text-[11px] text-zinc-600 leading-relaxed">
            Após o pagamento, envie o comprovante para a{' '}
            <a
              href={claraWhatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#0b3d2c] hover:underline"
            >
              Clara pelo WhatsApp
            </a>
            . Boleto e cartão também podem ser combinados diretamente com o atendimento.
          </p>
        </div>
      </div>
    </div>
  );
};
