import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Menu,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { useRadio } from '../context/RadioContext';
import { OFFICIAL_LOGO_URL } from '../data/seedCatalog';
import { FloatingPortalActions } from './FloatingPortalActions';
import {
  OfflineIndicator,
  PWAInstallButton,
  PWAInstallNotification,
} from './PWAInstallControls';

interface PortalLayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export const ALL_PORTAL_SECTIONS: { label: string; path: string; group: string }[] = [
  { label: 'Início', path: '/', group: 'Editorial' },
  { label: 'Notícias', path: '/noticias', group: 'Editorial' },
  { label: 'Iracema', path: '/iracema', group: 'Editorial' },
  { label: 'Ceará', path: '/ceara', group: 'Editorial' },
  { label: 'Brasil', path: '/brasil', group: 'Editorial' },
  { label: 'Política', path: '/politica', group: 'Editorial' },
  { label: 'Polícia', path: '/policia', group: 'Editorial' },
  { label: 'Agricultura', path: '/agricultura', group: 'Editorial' },
  { label: 'Saúde', path: '/saude', group: 'Editorial' },
  { label: 'Educação', path: '/educacao', group: 'Editorial' },
  { label: 'Esportes', path: '/esportes', group: 'Editorial' },
  { label: 'Cultura', path: '/cultura', group: 'Editorial' },
  { label: 'Turismo', path: '/turismo', group: 'Cidade & Região' },
  { label: 'Guia Comercial', path: '/guia-comercial', group: 'Cidade & Região' },
  { label: 'Restaurantes', path: '/restaurantes', group: 'Cidade & Região' },
  { label: 'Pousadas', path: '/pousadas', group: 'Cidade & Região' },
  { label: 'Empregos', path: '/empregos', group: 'Serviços' },
  { label: 'Classificados', path: '/classificados', group: 'Serviços' },
  { label: 'Serviços Públicos', path: '/servicos-publicos', group: 'Serviços' },
  { label: 'Currículo Gratuito', path: '/curriculo', group: 'Serviços' },
  { label: 'Web Rádio', path: '/web-radio', group: 'Multimídia' },
  { label: 'Web TV', path: '/web-tv', group: 'Multimídia' },
  { label: 'Sobre Francisco Filho', path: '/sobre', group: 'Comercial' },
  { label: 'Anuncie', path: '/anuncie', group: 'Comercial' },
  { label: 'Contato', path: '/contato', group: 'Comercial' },
];

const DESK_RIBBON_LINKS = [
  { label: 'Capa', path: '/' },
  { label: 'Últimas', path: '/noticias' },
  { label: 'Iracema', path: '/iracema' },
  { label: 'Ceará', path: '/ceara' },
  { label: 'Brasil', path: '/brasil' },
  { label: 'Política', path: '/politica' },
  { label: 'Polícia', path: '/policia' },
  { label: 'Agricultura', path: '/agricultura' },
  { label: 'Saúde', path: '/saude' },
  { label: 'Educação', path: '/educacao' },
  { label: 'Esportes', path: '/esportes' },
  { label: 'Cultura', path: '/cultura' },
  { label: 'Restaurantes', path: '/restaurantes' },
  { label: 'Serviços Públicos', path: '/servicos-publicos' },
  { label: 'Currículo IA', path: '/curriculo' },
  { label: 'Fundador', path: '/sobre' },
];

export const PortalLayout: React.FC<PortalLayoutProps> = ({
  currentPath,
  onNavigate,
  children,
}) => {
  const { state } = usePortal();
  const radio = useRadio();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLink = (path: string) => {
    setDrawerOpen(false);
    onNavigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#111412] pb-14 max-w-full overflow-x-clip">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-[1320px] mx-auto px-3 sm:px-4 md:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
          {/* Zone 1: Menu Toggle + Transparent 3D Emblem + Wordmark */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Abrir todas as editorias e seções"
              className="p-2 -ml-1.5 text-stone-700 hover:text-[#0C3B24] hover:bg-stone-100 rounded-md transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleLink('/')}
              className="inline-flex items-center gap-2 min-w-0 hover:opacity-90 transition-opacity"
            >
              <img
                src={state.settings.logoUrl || OFFICIAL_LOGO_URL}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                decoding="async"
                className="h-8 sm:h-10 w-auto object-contain bg-transparent shrink-0 select-none"
              />
              <span className="text-base sm:text-xl font-extrabold tracking-tight text-[#0C3B24] font-editorial truncate">
                {state.settings.siteName || 'Folha Serrana TV'}
              </span>
            </button>
          </div>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden lg:flex items-center gap-7 text-[13px] font-semibold text-stone-700">
            {[
              { label: 'Notícias', path: '/noticias' },
              { label: 'Web TV', path: '/web-tv' },
              { label: 'Guia Comercial', path: '/guia-comercial' },
              { label: 'Turismo', path: '/turismo' },
              { label: 'Empregos', path: '/empregos' },
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleLink(item.path)}
                className={`whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#0C3B24] relative ${
                  currentPath === item.path ? 'text-[#0C3B24]' : ''
                }`}
              >
                {item.label}
                {currentPath === item.path && (
                  <motion.span
                    layoutId="nav-active-underline"
                    className="absolute bottom-0 inset-x-0 h-[2px] bg-[#0C3B24]"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleLink('/web-radio')}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-[#0C3B24] hover:bg-[#146C3E] text-white text-xs font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0"
            >
              <Radio className="w-3.5 h-3.5" />
              Ouvir Rádio
            </button>
          </div>
        </div>
      </header>

      {/* Broadsheet Desk Sub-navigation Ribbon (G1 / Folha / BBC style) */}
      <div className="bg-white border-b border-stone-200/90 max-w-full overflow-hidden">
        <div className="max-w-[1320px] mx-auto px-3 sm:px-4 md:px-6 flex items-center gap-4 sm:gap-5 overflow-x-auto no-scrollbar h-10 text-xs">
          {DESK_RIBBON_LINKS.map((desk) => {
            const active = currentPath === desk.path;
            return (
              <button
                key={desk.path}
                type="button"
                onClick={() => handleLink(desk.path)}
                className={`whitespace-nowrap shrink-0 py-2.5 border-b-2 transition-colors font-medium ${
                  active
                    ? 'border-[#C2410C] text-[#111412] font-semibold'
                    : 'border-transparent text-stone-600 hover:text-[#0C3B24] hover:border-stone-300'
                }`}
              >
                {desk.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Complete 24-Page Responsive Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
              onClick={() => setDrawerOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 400, damping: 38 }}
              className="relative z-10 w-80 max-w-[90vw] bg-[#FAF9F6] h-full overflow-y-auto border-r border-stone-200 p-6 flex flex-col shadow-2xl"
            >
              <div className="flex items-center justify-between pb-4 border-b border-stone-200">
                <div className="flex items-center gap-2">
                  <img
                    src={state.settings.logoUrl || OFFICIAL_LOGO_URL}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="h-7 w-auto object-contain bg-transparent shrink-0"
                  />
                  <span className="font-editorial font-bold text-base text-[#0C3B24]">
                    Seções do Portal
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Fechar menu"
                  className="p-1.5 text-stone-500 hover:text-stone-900"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4">
                <PWAInstallButton variant="drawer" />
              </div>

              <div className="mt-5 space-y-6 flex-1">
                {['Editorial', 'Cidade & Região', 'Serviços', 'Multimídia', 'Comercial'].map((group) => (
                  <div key={group}>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-400 mb-2">
                      {group}
                    </p>
                    <div className="grid grid-cols-1 divide-y divide-stone-200/70 border-t border-b border-stone-200/70">
                      {ALL_PORTAL_SECTIONS.filter((s) => s.group === group).map((item) => (
                        <button
                          key={item.path}
                          type="button"
                          onClick={() => handleLink(item.path)}
                          className={`text-left px-2 py-2.5 text-sm transition-colors ${
                            currentPath === item.path
                              ? 'text-[#0C3B24] font-bold bg-emerald-50/70'
                              : 'text-stone-700 hover:text-[#0C3B24] hover:bg-stone-100/70'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Broadsheet Institutional Footer */}
      <footer className="bg-[#092215] text-white mt-16 border-t-4 border-[#146C3E]">
        <div className="max-w-[1320px] mx-auto px-4 md:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-emerald-900">
            <div className="md:col-span-5 space-y-4">
              <div className="flex items-center gap-3">
                <img
                  src={state.settings.logoUrl || OFFICIAL_LOGO_URL}
                  alt={state.settings.siteName || 'Folha Serrana TV'}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="h-12 w-auto object-contain bg-transparent shrink-0"
                />
                <div>
                  <h2 className="font-editorial text-2xl font-bold tracking-tight leading-none">
                    {state.settings.siteName || 'Folha Serrana TV'}
                  </h2>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300 mt-1.5">
                    {state.settings.slogan || 'UM CANAL A SERVIÇO DO POVO!'}
                  </p>
                </div>
              </div>
              <p className="text-sm text-emerald-100/80 max-w-md leading-relaxed">
                Jornalismo independente, Web TV, Rádio Web ao vivo 24h, guia comercial e utilidade pública para Iracema — Ceará e todo o Vale do Jaguaribe.
              </p>
              <div className="pt-1 text-xs text-emerald-200/85 space-y-1">
                <p>Redação & Plantão WhatsApp: {state.settings.whatsapp || '(88) 9 8822-2140'}</p>
                <p>Sede: Iracema — Ceará · Vale do Jaguaribe</p>
              </div>
            </div>

            <div className="md:col-span-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300 mb-3">
                Editorias
              </h3>
              <ul className="space-y-2 text-xs text-emerald-100/85">
                {[
                  { label: 'Últimas Notícias', path: '/noticias' },
                  { label: 'Iracema', path: '/iracema' },
                  { label: 'Ceará & Brasil', path: '/ceara' },
                  { label: 'Política', path: '/politica' },
                  { label: 'Agricultura', path: '/agricultura' },
                  { label: 'Esportes & Cultura', path: '/esportes' },
                ].map((link) => (
                  <li key={link.path}>
                    <button
                      type="button"
                      onClick={() => handleLink(link.path)}
                      className="hover:text-white hover:underline transition-colors"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300 mb-3">
                Cidade & Serviços
              </h3>
              <ul className="space-y-2 text-xs text-emerald-100/85">
                {[
                  { label: 'Guia Comercial', path: '/guia-comercial' },
                  { label: 'Turismo na Serra', path: '/turismo' },
                  { label: 'Restaurantes', path: '/restaurantes' },
                  { label: 'Empregos', path: '/empregos' },
                  { label: 'Currículo Gratuito', path: '/curriculo' },
                  { label: 'Serviços Públicos', path: '/servicos-publicos' },
                ].map((link) => (
                  <li key={link.path}>
                    <button
                      type="button"
                      onClick={() => handleLink(link.path)}
                      className="hover:text-white hover:underline transition-colors"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300 mb-3">
                Canais & Institucional
              </h3>
              <ul className="space-y-2 text-xs text-emerald-100/85">
                {state.socialLinks
                  .filter((s) => s.active)
                  .map((s) => (
                    <li key={s.platform}>
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-white hover:underline transition-colors"
                      >
                        {s.label}
                      </a>
                    </li>
                  ))}
                <li>
                  <button
                    type="button"
                    onClick={() => handleLink('/sobre')}
                    className="hover:text-white hover:underline"
                  >
                    Sobre Francisco Filho
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleLink('/anuncie')}
                    className="hover:text-white hover:underline"
                  >
                    Anuncie Conosco
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleLink('/privacidade')}
                    className="hover:text-white hover:underline"
                  >
                    Privacidade & LGPD
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleLink('/termos')}
                    className="hover:text-white hover:underline"
                  >
                    Termos de Uso
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-emerald-200/75 text-center sm:text-left">
              © {new Date().getFullYear()} {state.settings.siteName || 'Folha Serrana TV'} — Iracema, Ceará. Jornalismo e Comunicação Regional.
            </p>
            <button
              type="button"
              onClick={() => handleLink('/admin/login')}
              className="px-4 py-1.5 text-[11px] font-semibold tracking-wider uppercase text-emerald-100/85 border border-emerald-800 hover:bg-emerald-900 hover:text-white transition-colors"
            >
              Painel Administrativo
            </button>
          </div>
        </div>
      </footer>

      {/* Compact Sticky Radio Player (<= 52px on mobile to respect 15% cap) */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-[#0A2517] text-white border-t border-emerald-900 shadow-lg no-print">
        <div className="max-w-[1320px] mx-auto px-4 h-13 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={radio.toggle}
              aria-label={radio.status === 'ao_vivo' ? 'Pausar rádio' : 'Tocar rádio'}
              className="w-8 h-8 rounded-sm bg-[#C2410C] hover:bg-[#EA580C] text-white flex items-center justify-center shrink-0 transition-colors"
            >
              {radio.status === 'ao_vivo' || radio.status === 'conectando' ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 ml-0.5" />
              )}
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleLink('/web-radio')}
                  className="text-xs sm:text-sm font-semibold truncate hover:underline"
                >
                  {radio.settings.stationName}
                </button>
                {radio.status === 'ao_vivo' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-300 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    NO AR
                  </span>
                )}
                {radio.status === 'conectando' && (
                  <span className="text-[10px] text-amber-300 shrink-0">Conectando...</span>
                )}
              </div>
              <p className="text-[11px] text-emerald-200/75 truncate hidden sm:block">
                {radio.errorMessage || radio.settings.currentProgram || radio.settings.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {radio.status === 'erro' && (
              <button
                type="button"
                onClick={radio.reconnect}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-800 hover:bg-emerald-700 text-xs font-medium"
              >
                <RefreshCw className="w-3 h-3" />
                Reconectar
              </button>
            )}

            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={radio.toggleMute}
                aria-label="Alternar som"
                className="p-1 text-emerald-200 hover:text-white"
              >
                {radio.isMuted || radio.volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={radio.isMuted ? 0 : radio.volume}
                onChange={(e) => radio.setVolume(Number(e.target.value))}
                aria-label="Volume da Rádio Web"
                className="w-20 accent-[#EA580C] cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => handleLink('/web-radio')}
              className="text-xs font-medium text-emerald-200 hover:text-white whitespace-nowrap"
            >
              Programação
            </button>
          </div>
        </div>
      </div>

      <FloatingPortalActions onNavigate={handleLink} />
      <PWAInstallNotification />
      <OfflineIndicator />
    </div>
  );
};
