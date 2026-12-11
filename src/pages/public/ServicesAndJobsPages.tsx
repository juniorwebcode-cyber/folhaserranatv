import React, { useState } from 'react';
import {
  Briefcase,
  Check,
  Download,
  FileText,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { resolveOfficialEmail } from '../../data/seedCatalog';
import { exportResumeToPdf } from '../../lib/exportReports';
import type { CommercialLead, ContactMessage, Resume } from '../../types/portal';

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
              <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
                <span className="text-zinc-700 font-medium">
                  {job.deadline ? `Prazo: ${job.deadline}` : 'Inscrições abertas'}
                </span>
                {job.contact && (
                  <span className="font-bold text-[#006a4f]">Contato: {job.contact}</span>
                )}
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
          {['Todos', 'Imóveis', 'Veículos', 'Produtos', 'Serviços', 'Oportunidades'].map((c) => (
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {active.map((item) => (
              <div
                key={item.id}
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
                    <span className="text-xs font-bold text-[#006a4f]">{item.category}</span>
                    <h2 className="font-editorial text-lg font-bold text-[#111111] mt-1">
                      {item.title}
                    </h2>
                    {item.price && (
                      <p className="text-base font-bold text-[#006a4f] tabular-nums mt-1">
                        {item.price}
                      </p>
                    )}
                    <p className="text-sm text-[#1A1A1A] mt-2">{item.description}</p>
                  </div>
                  <div className="pt-3 border-t border-stone-100 text-xs font-medium text-zinc-700 flex justify-between">
                    <span>{item.city || 'Iracema — CE'}</span>
                    <span className="font-bold text-[#006a4f]">{item.contact}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const services = state.publicServices.filter(
    (s) => s.active && (cat === 'Todos' || s.category === cat)
  );
  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-8">
      <div className="border-b border-stone-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#205d39] mb-1">
          Utilidade Pública Municipal
        </p>
        <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#222222]">
          Serviços Públicos & Telefones Úteis
        </h1>
      </div>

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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {services.map((srv) => (
          <div key={srv.id} className="bg-white border border-stone-200 rounded-xl p-6 space-y-2">
            <span className="text-xs font-semibold text-[#205d39]">{srv.category}</span>
            <h2 className="font-editorial text-xl font-bold text-[#222222]">{srv.name}</h2>
            <div className="flex flex-wrap gap-4 text-xs text-stone-700 pt-1">
              {srv.phone && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#006a4f] tabular-nums">
                  <Phone className="w-3.5 h-3.5" />
                  {srv.phone}
                </span>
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
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdvertiseContactLegalPage: React.FC<{
  mode: 'anuncie' | 'contato' | 'privacidade' | 'termos';
}> = ({ mode }) => {
  const { state, saveItem } = usePortal();
  const [selectedPlan, setSelectedPlan] = useState(state.plans[1]?.name || 'Destaque');
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [method, setMethod] = useState<'pix' | 'boleto' | 'cartao'>('pix');
  const [checkoutState, setCheckoutState] = useState<{ loading: boolean; msg: string | null }>({
    loading: false,
    msg: null,
  });

  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });
  const [contactSent, setContactSent] = useState(false);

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
    const planObj = state.plans.find((p) => p.name === selectedPlan) || state.plans[0];
    setCheckoutState({ loading: true, msg: null });

    const lead: CommercialLead = {
      companyName,
      contactName,
      email,
      phone,
      interestedPlan: planObj.name,
      stage: 'proposta',
      estimatedValue: planObj.price,
      notes: `Solicitação de assinatura via portal (${method.toUpperCase()})`,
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
          companyName,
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
          data.error ||
          'Solicitação comercial registrada! Nossa equipe comercial finalizará o atendimento via WhatsApp.',
      });
    } catch {
      setCheckoutState({
        loading: false,
        msg: 'Solicitação registrada no CRM comercial. Fale também pelo WhatsApp (88) 9 8822-2140.',
      });
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-10">
      <div className="border-b border-stone-200 pb-6">
        <p className="text-xs font-bold uppercase tracking-widest text-[#ff5200] mb-1">
          Comercial & Patrocínios
        </p>
        <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#111111]">
          Anuncie na Folha Serrana TV
        </h1>
        <p className="text-sm font-medium text-[#1A1A1A] mt-2 max-w-2xl">
          Escolha o plano ideal para sua empresa aparecer no Portal de Notícias, Guia Comercial, Rádio Web e Web TV.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {state.plans
          .filter((p) => p.active)
          .sort((a, b) => a.order - b.order)
          .map((plan) => {
            const cycleSuffix =
              plan.billingCycle === 'quarterly'
                ? '/trimestre'
                : plan.billingCycle === 'annual'
                ? '/ano'
                : plan.billingCycle === 'one_time'
                ? ' único'
                : '/mês';
            return (
              <div
                key={plan.id}
                onClick={() => setSelectedPlan(plan.name)}
                className={`cursor-pointer rounded-xl p-5 border flex flex-col justify-between gap-4 transition-colors ${
                  selectedPlan === plan.name
                    ? 'border-[#006a4f] bg-emerald-50/40'
                    : plan.highlighted
                    ? 'border-[#ff5200] bg-white'
                    : 'border-stone-200 bg-white hover:border-stone-300'
                }`}
              >
                <div className="space-y-2">
                  {plan.highlighted && (
                    <span className="block text-[10px] font-bold uppercase tracking-widest text-[#ff5200]">
                      Recomendado
                    </span>
                  )}
                  <h2 className="font-editorial text-lg font-bold text-[#111111]">{plan.name}</h2>
                  <p className="text-2xl font-bold text-[#006a4f] tabular-nums">
                    R$ {plan.price.toFixed(2).replace('.', ',')}
                    <span className="text-xs font-semibold text-zinc-700">{cycleSuffix}</span>
                  </p>
                  <p className="text-xs text-[#1A1A1A] font-medium">{plan.description}</p>
                  <ul className="space-y-1.5 pt-2 text-xs text-[#1A1A1A]">
                    {(plan.features || []).map((f, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-[#205d39] shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPlan(plan.name)}
                  className={`w-full py-2 text-xs font-semibold rounded-lg ${
                    selectedPlan === plan.name
                      ? 'bg-[#006a4f] text-white'
                      : 'bg-stone-100 text-stone-800 hover:bg-stone-200'
                  }`}
                >
                  {selectedPlan === plan.name ? 'Plano Selecionado' : 'Selecionar Plano'}
                </button>
              </div>
            );
          })}
      </div>

      {/* Contracting Form */}
      <form
        onSubmit={(e) => void handleCheckout(e)}
        className="max-w-2xl bg-white border border-stone-200 rounded-2xl p-6 space-y-4"
      >
        <h2 className="font-editorial text-2xl font-bold text-[#222222]">
          Contratar Plano: {selectedPlan}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            placeholder="Nome da Empresa *"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
          />
          <input
            type="text"
            required
            placeholder="Responsável *"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
          />
          <input
            type="email"
            required
            placeholder="E-mail comercial *"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
          />
          <input
            type="text"
            required
            placeholder="WhatsApp *"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
          <span className="font-semibold text-stone-700">Forma de pagamento:</span>
          {(['pix', 'boleto', 'cartao'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              className={`px-3 py-1.5 rounded-md font-semibold uppercase ${
                method === m
                  ? 'bg-[#006a4f] text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {checkoutState.msg && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
            {checkoutState.msg}
          </p>
        )}

        <button
          type="submit"
          disabled={checkoutState.loading}
          className="px-6 py-2.5 bg-[#ff5200] hover:bg-orange-600 text-white text-xs font-semibold rounded-lg disabled:opacity-60"
        >
          {checkoutState.loading ? 'Processando...' : 'Prosseguir para Contratação'}
        </button>
      </form>
    </div>
  );
};
