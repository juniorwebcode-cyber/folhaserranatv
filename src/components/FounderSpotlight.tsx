import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Mail, MessageCircle } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { OFFICIAL_EMAIL, resolveOfficialEmail } from '../data/seedCatalog';

export const FOUNDER_PHOTO_URL = 'https://i.postimg.cc/pTswxN6P/11110.jpg';
export const FOUNDER_EMAIL = OFFICIAL_EMAIL;
export const FOUNDER_WHATSAPP_DISPLAY = '(88) 9 8822-2140';
export const FOUNDER_WHATSAPP_URL = 'https://wa.me/5588988222140';

const InstagramMiniIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
    <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" stroke="currentColor" strokeWidth="2" />
    <circle cx="12" cy="12" r="4.25" stroke="currentColor" strokeWidth="2" />
    <circle cx="17.5" cy="6.5" r="1.25" fill="currentColor" />
  </svg>
);

const FacebookMiniIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="w-4 h-4 shrink-0">
    <path d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.9c0-.9.25-1.5 1.55-1.5H16.7V4.6c-.3-.04-1.3-.13-2.48-.13-2.45 0-4.12 1.5-4.12 4.24v2.19H7.3v3.1h2.8v8h3.4Z" />
  </svg>
);

const FounderPortrait: React.FC<{ className?: string }> = ({ className = 'aspect-[4/5]' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} w-full bg-[#006a4f] text-white flex flex-col items-center justify-center p-6 text-center`}
      >
        <span className="font-editorial text-4xl font-bold tracking-tight">FF</span>
        <span className="text-xs uppercase tracking-widest text-emerald-200 mt-2">
          Repórter Francisco Filho
        </span>
      </div>
    );
  }

  return (
    <img
      src={FOUNDER_PHOTO_URL}
      alt="Repórter Francisco Filho — Fundador e responsável pela Folha Serrana TV"
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`${className} w-full object-cover object-top bg-stone-100`}
    />
  );
};

export const FounderHomeSection: React.FC<{ onNavigate: (path: string) => void }> = ({
  onNavigate,
}) => {
  const { state } = usePortal();
  const officialEmail = resolveOfficialEmail(state.settings.email);
  const instagramUrl =
    state.socialLinks.find((s) => s.platform === 'instagram' && s.active)?.url ||
    'https://www.instagram.com/folhaserranatv/';
  const facebookUrl =
    state.socialLinks.find((s) => s.platform === 'facebook' && s.active)?.url ||
    'https://www.facebook.com/folhaserranatv';

  return (
    <section className="max-w-[1320px] mx-auto px-4 md:px-6 border-t border-stone-200 pt-12 cv-auto">
      <div className="bg-white border border-stone-200 grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Editorial Portrait (4 cols) */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-stone-200 flex flex-col justify-between bg-[#F7F7F7]/60">
          <FounderPortrait className="aspect-[4/5] lg:h-full lg:min-h-[380px]" />
          <div className="px-5 py-3.5 border-t border-stone-200 bg-white">
            <p className="text-xs font-editorial italic text-zinc-800">
              Fig. — Repórter Francisco Filho, comunicador independente e responsável pela Folha
              Serrana TV em Iracema-CE.
            </p>
          </div>
        </div>

        {/* Right Editorial Profile Spread (8 cols) */}
        <div className="lg:col-span-8 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6 min-w-0">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#006a4f]">
              <span>Sobre Mim</span>
              <span aria-hidden="true" className="text-zinc-500">
                ·
              </span>
              <span>Fundador & Repórter Responsável</span>
              <span aria-hidden="true" className="text-zinc-500">
                ·
              </span>
              <span className="text-[#ff5200]">Iracema — CE</span>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-editorial text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#111111] tracking-tight text-balance">
                Francisco Filho
              </h2>
              <p className="text-sm sm:text-base font-bold text-[#006a4f]">
                Repórter e responsável pela Folha Serrana TV
              </p>
            </div>

            <div className="space-y-3 text-sm sm:text-[15px] text-[#1A1A1A] leading-relaxed max-w-2xl">
              <p>
                Sou Francisco Filho, comunicador, repórter independente e produtor de conteúdo,
                apaixonado pela comunicação e pelo compromisso de levar informação à população.
              </p>
              <p>
                Responsável pela Folha Serrana TV — um projeto administrado de forma independente e
                voluntária para informar, dar voz à comunidade e valorizar Iracema no Ceará,
                especialmente o Distrito de Serra dos Bastiões.
              </p>
            </div>

            <blockquote className="py-3.5 border-t border-b border-stone-200 font-editorial italic text-lg sm:text-xl text-[#006a4f]">
              “Folha Serrana TV – Um canal a serviço do povo!”
            </blockquote>
          </div>

          <div className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-stone-700">
              <a
                href={FOUNDER_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 p-2.5 border border-stone-200 hover:border-[#205d39] transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#205d39] shrink-0" />
                <span className="truncate">
                  <strong className="text-[#222222]">WhatsApp:</strong> {FOUNDER_WHATSAPP_DISPLAY}
                </span>
              </a>
              <a
                href={`mailto:${officialEmail}`}
                className="flex items-center gap-2.5 p-2.5 border border-stone-200 hover:border-[#205d39] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#ff5200] shrink-0" />
                <span className="truncate">
                  <strong className="text-[#222222]">E-mail:</strong> {officialEmail}
                </span>
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-stone-200">
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-stone-700">
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#205d39] transition-colors"
                >
                  <InstagramMiniIcon />
                  <span>@folhaserranatv</span>
                </a>
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#205d39] transition-colors"
                >
                  <FacebookMiniIcon />
                  <span>@folhaserranatv</span>
                </a>
              </div>

              <button
                type="button"
                onClick={() => {
                  onNavigate('/sobre');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Ler Biografia Completa
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const FounderFullPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { state } = usePortal();
  const officialEmail = resolveOfficialEmail(state.settings.email);
  const instagramUrl =
    state.socialLinks.find((s) => s.platform === 'instagram' && s.active)?.url ||
    'https://www.instagram.com/folhaserranatv/';
  const facebookUrl =
    state.socialLinks.find((s) => s.platform === 'facebook' && s.active)?.url ||
    'https://www.facebook.com/folhaserranatv';

  return (
    <article className="max-w-[1220px] mx-auto px-4 md:px-6 py-8 sm:py-10 space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#006a4f] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar para a Capa
      </button>

      <header className="border-b-2 border-[#111111] pb-6 space-y-3 max-w-4xl">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#006a4f]">
          <span>Institucional</span>
          <span aria-hidden="true" className="text-zinc-500">
            ·
          </span>
          <span>Jornalismo Independente</span>
          <span aria-hidden="true" className="text-zinc-500">
            ·
          </span>
          <span className="text-[#ff5200]">Iracema — CE</span>
        </div>
        <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#111111] tracking-tight leading-tight text-balance">
          Sobre Mim – Francisco Filho
        </h1>
        <p className="text-base sm:text-lg font-bold text-[#006a4f]">
          Repórter e responsável pela Folha Serrana TV
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Dossier Column (5 cols): Editorial Portrait + Direct Contacts */}
        <aside className="lg:col-span-5 space-y-6 lg:sticky lg:top-24 min-w-0">
          <figure className="bg-white border border-stone-200 overflow-hidden">
            <FounderPortrait className="aspect-[4/5]" />
            <figcaption className="px-5 py-3.5 border-t border-stone-200 text-xs font-editorial italic text-zinc-800">
              Fig. — Repórter Francisco Filho, responsável pela Folha Serrana TV.
            </figcaption>
          </figure>

          <div className="bg-white border border-stone-200 p-6 space-y-4">
            <div className="border-b border-stone-200 pb-3">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#ff5200]">
                Atendimento & Pautas
              </p>
              <h2 className="font-editorial text-xl font-bold text-[#222222] mt-0.5">
                Contato direto
              </h2>
            </div>

            <dl className="divide-y divide-stone-200 text-sm">
              <div className="py-3 flex items-center justify-between gap-3">
                <dt className="text-zinc-700 font-semibold">WhatsApp</dt>
                <dd className="font-semibold text-[#1A1A1A] text-right">
                  <a
                    href={FOUNDER_WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#006a4f] hover:underline"
                  >
                    {FOUNDER_WHATSAPP_DISPLAY}
                  </a>
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <dt className="text-zinc-700 font-semibold">E-mail</dt>
                <dd className="font-semibold text-[#1A1A1A] text-right break-all">
                  <a href={`mailto:${officialEmail}`} className="hover:text-[#006a4f] hover:underline">
                    {officialEmail}
                  </a>
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <dt className="text-zinc-700 font-semibold">Instagram</dt>
                <dd className="font-semibold text-[#1A1A1A] text-right">
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#006a4f] hover:underline"
                  >
                    @folhaserranatv
                  </a>
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <dt className="text-zinc-700 font-semibold">Facebook</dt>
                <dd className="font-semibold text-[#1A1A1A] text-right">
                  <a
                    href={facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#006a4f] hover:underline"
                  >
                    @folhaserranatv
                  </a>
                </dd>
              </div>
            </dl>

            <a
              href={FOUNDER_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-semibold transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Falar com Francisco Filho no WhatsApp
            </a>
          </div>
        </aside>

        {/* Right Editorial Biography Column (7 cols) */}
        <div className="lg:col-span-7 space-y-6 text-base md:text-[17px] leading-[1.82] text-[#1A1A1A] max-w-prose min-w-0">
          <p className="first-letter:text-5xl first-letter:font-editorial first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:text-[#006a4f]">
            Sou Francisco Filho, comunicador, repórter independente e produtor de conteúdo,
            apaixonado pela comunicação e pelo compromisso de levar informação à população.
          </p>

          <p>
            Sou responsável pela Folha Serrana TV, um projeto de comunicação administrado de forma
            independente e voluntária, que tem como principal objetivo informar, dar voz à
            comunidade, divulgar acontecimentos e valorizar o município de Iracema, no Ceará,
            especialmente o Distrito de Serra dos Bastiões.
          </p>

          <p>
            Acredito que o jornalismo deve estar a serviço do povo, com responsabilidade,
            transparência, imparcialidade e compromisso com a verdade. Nosso espaço está aberto para
            ouvir a população, apresentar reivindicações, divulgar ações positivas, cobrar melhorias
            e dar visibilidade aos assuntos que fazem parte do cotidiano da nossa gente.
          </p>

          <blockquote className="my-8 py-5 border-t border-b border-stone-300 font-editorial italic text-xl md:text-2xl text-[#006a4f] leading-snug">
            “Folha Serrana TV – Um canal a serviço do povo!”
          </blockquote>

          <p>
            A Folha Serrana TV não tem compromisso com grupos políticos, mas sim com a informação e
            com a comunidade. Nosso propósito é oferecer espaço para todos, independentemente de
            posição política, valorizando as pessoas que trabalham pelo desenvolvimento do
            município.
          </p>

          <p>
            Além da comunicação, também atuo como produtor de conteúdo e prestador de serviços à
            comunidade, buscando contribuir, dentro das minhas possibilidades, para uma sociedade
            mais informada e participativa.
          </p>

          <div className="mt-8 bg-white border border-stone-200 p-6 space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-[#006a4f]">
              Responsável Editorial
            </p>
            <p className="font-editorial text-xl font-bold text-[#111111]">
              Responsável: Repórter Francisco Filho
            </p>
            <p className="text-sm text-[#1A1A1A] font-medium">
              Folha Serrana TV – Compromisso com a informação, a verdade e o povo de Iracema – CE.
            </p>
          </div>
        </div>
      </div>
    </article>
  );
};
