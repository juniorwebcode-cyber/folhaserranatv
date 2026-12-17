import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Menu,
  Pause,
  Play,
  RefreshCw,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { useRadio } from '../context/RadioContext';
import { resolveBrandLogoUrl, resolveOfficialEmail } from '../data/seedCatalog';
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
  { label: 'Horóscopo do Dia', path: '/horoscopo', group: 'Serviços' },
  { label: 'Web Rádio', path: '/web-radio', group: 'Multimídia' },
  { label: 'Web TV', path: '/web-tv', group: 'Multimídia' },
  { label: 'Sobre Francisco Filho', path: '/sobre', group: 'Comercial' },
  { label: 'Anuncie', path: '/anuncie', group: 'Comercial' },
  { label: 'Contato', path: '/contato', group: 'Comercial' },
];

const DESK_RIBBON_LINKS = [
  { label: 'Início', path: '/' },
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
  { label: 'Locais', path: '/guia-comercial' },
  { label: 'Horóscopo', path: '/horoscopo' },
  { label: 'Vendas', path: '/classificados' },
  { label: 'Serviços', path: '/servicos-publicos' },
  { label: 'Anúncios', path: '/anuncie' },
  { label: 'Fundador', path: '/sobre' },
];

export const PortalLayout: React.FC<PortalLayoutProps> = ({
  currentPath,
  onNavigate,
  children,
}) => {
  const { state, isAdminAuthenticated } = usePortal();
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
    <div className="min-h-screen flex flex-col bg-[#F7F7F7] text-[#222222] max-w-full overflow-x-clip">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-[1320px] mx-auto px-3 sm:px-4 md:px-6 h-16 sm:h-[74px] flex items-center justify-between gap-2 sm:gap-3 lg:gap-5">
          {/* Zone 1: Menu Toggle + Complete Transparent 3D Logo */}
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Abrir todas as editorias e seções"
              className="p-2 -ml-1.5 text-stone-700 hover:text-[#006a4f] hover:bg-stone-100 rounded-md transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleLink('/')}
              aria-label={state.settings.siteName || 'Folha Serrana TV — Página inicial'}
              className="inline-flex items-center min-w-0 hover:opacity-95 transition-opacity bg-transparent shrink-0"
            >
              <img
                src={resolveBrandLogoUrl(state.settings.logoUrl)}
                alt={state.settings.siteName || 'Folha Serrana TV'}
                referrerPolicy="no-referrer"
                decoding="async"
                className="h-10 sm:h-12 md:h-[54px] w-auto max-w-[132px] sm:max-w-[185px] md:max-w-[210px] object-contain bg-transparent shrink-0 select-none"
              />
            </button>
          </div>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden lg:flex items-center gap-4 xl:gap-6 text-[13px] xl:text-[14px] font-bold uppercase tracking-wide text-[#1A1A1A]">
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
                className={`whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#006a4f] relative ${
                  currentPath === item.path ? 'text-[#006a4f]' : ''
                }`}
              >
                {item.label}
                {currentPath === item.path && (
                  <motion.span
                    layoutId="nav-active-underline"
                    className="absolute bottom-0 inset-x-0 h-[2px] bg-[#006a4f]"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Quick Utility Gear (APK + ADMIN) & Live Top Radio Player */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton variant="apk" />
            <button
              type="button"
              onClick={() => handleLink(isAdminAuthenticated ? '/admin' : '/admin/login')}
              title="Painel Administrativo (Engrenagem)"
              aria-label="Abrir Painel Administrativo"
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 border border-stone-300 bg-white hover:border-[#006a4f] hover:text-[#006a4f] text-[#1A1A1A] text-xs font-bold uppercase tracking-wide rounded-sm transition-colors whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5 text-[#006a4f]" />
              <span className="hidden sm:inline">ADMIN</span>
            </button>

            {/* Header Live Web Radio Player */}
            <div
              className="inline-flex items-center gap-1.5 sm:gap-2 px-1.5 sm:px-2.5 py-1 bg-[#07110b] text-white border border-[#17643a] rounded-sm shadow-xs shrink-0"
              role="region"
              aria-label="Player da Web Rádio ao Vivo"
            >
              <button
                type="button"
                onClick={radio.status === 'erro' ? radio.reconnect : radio.toggle}
                aria-label={
                  radio.status === 'erro'
                    ? 'Reconectar Web Rádio'
                    : radio.status === 'ao_vivo' || radio.status === 'conectando'
                    ? 'Pausar Web Rádio'
                    : 'Tocar Web Rádio ao Vivo'
                }
                title={
                  radio.status === 'erro'
                    ? 'Reconectar transmissão'
                    : radio.status === 'ao_vivo' || radio.status === 'conectando'
                    ? 'Pausar rádio'
                    : 'Ouvir rádio ao vivo'
                }
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-sm bg-[#ff5200] hover:bg-[#e04800] text-white flex items-center justify-center shrink-0 transition-colors"
              >
                {radio.status === 'erro' ? (
                  <RefreshCw className="w-3.5 h-3.5" />
                ) : radio.status === 'ao_vivo' || radio.status === 'conectando' ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5 ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleLink('/web-radio')}
                title="Abrir página e programação da Web Rádio"
                className="text-left min-w-0 leading-tight group"
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-white group-hover:text-[#00df72] transition-colors whitespace-nowrap sm:hidden">
                    Rádio
                  </span>
                  <span className="hidden sm:inline text-xs font-bold tracking-wide text-white group-hover:text-[#00df72] transition-colors truncate max-w-[116px] xl:max-w-[138px]">
                    {radio.settings.stationName || 'Rádio Serrana'}
                  </span>
                  {radio.status === 'ao_vivo' && (
                    <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wider text-[#00df72] shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#00df72] animate-pulse" />
                      <span className="hidden sm:inline">NO AR</span>
                    </span>
                  )}
                  {radio.status === 'conectando' && (
                    <span className="text-[9px] font-semibold text-amber-300 shrink-0 hidden sm:inline">
                      Conectando...
                    </span>
                  )}
                </div>
                <p className="hidden md:block text-[10px] text-emerald-200/90 truncate max-w-[138px]">
                  {radio.status === 'erro'
                    ? 'Falha · Clique p/ reconectar'
                    : radio.settings.currentProgram || 'Web Rádio 24h · Programação'}
                </p>
              </button>

              <div className="hidden sm:flex items-center gap-1.5 pl-1 border-l border-emerald-900/80">
                <button
                  type="button"
                  onClick={radio.toggleMute}
                  aria-label={radio.isMuted || radio.volume === 0 ? 'Ativar som da rádio' : 'Silenciar rádio'}
                  title={radio.isMuted || radio.volume === 0 ? 'Ativar som' : 'Silenciar'}
                  className="p-1 text-emerald-100 hover:text-[#00df72] transition-colors"
                >
                  {radio.isMuted || radio.volume === 0 ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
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
                  className="hidden xl:block w-14 accent-[#ff5200] cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Signature #006a4f Top Desk Ribbon from Jornal Folha Serrana */}
      <div className="bg-[#006a4f] text-white border-b-2 border-[#ff5200] max-w-full overflow-hidden">
        <div className="max-w-[1320px] mx-auto px-3 sm:px-4 md:px-6 flex items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar h-11 sm:h-12 text-[13px] sm:text-[14px]">
          {DESK_RIBBON_LINKS.map((desk) => {
            const active = currentPath === desk.path;
            return (
              <button
                key={desk.path}
                type="button"
                onClick={() => handleLink(desk.path)}
                className={`whitespace-nowrap shrink-0 py-2.5 border-b-2 transition-colors font-bold uppercase tracking-wide ${
                  active
                    ? 'border-[#ff5200] text-[#00df72]'
                    : 'border-transparent text-white hover:text-[#ff5200]'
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
              className="relative z-10 w-80 max-w-[90vw] bg-[#F7F7F7] h-full overflow-y-auto border-r border-stone-200 p-6 flex flex-col shadow-2xl"
            >
              <div className="flex items-center justify-between pb-4 border-b border-stone-200">
                <div className="flex flex-col">
                  <img
                    src={resolveBrandLogoUrl(state.settings.logoUrl)}
                    alt={state.settings.siteName || 'Folha Serrana TV'}
                    referrerPolicy="no-referrer"
                    className="h-10 w-auto max-w-[190px] object-contain bg-transparent shrink-0 select-none"
                  />
                  <span className="sr-only">Seções do Portal</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Fechar menu"
                  className="p-1.5 text-zinc-700 hover:text-[#111111]"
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
                    <p className="text-xs font-extrabold uppercase tracking-widest text-[#006a4f] mb-2">
                      {group}
                    </p>
                    <div className="grid grid-cols-1 divide-y divide-stone-200 border-t border-b border-stone-200">
                      {ALL_PORTAL_SECTIONS.filter((s) => s.group === group).map((item) => (
                        <button
                          key={item.path}
                          type="button"
                          onClick={() => handleLink(item.path)}
                          className={`text-left px-2 py-2.5 text-[15px] font-bold uppercase tracking-wide transition-colors ${
                            currentPath === item.path
                              ? 'text-[#006a4f] font-extrabold bg-emerald-50'
                              : 'text-[#1A1A1A] hover:text-[#006a4f] hover:bg-stone-100'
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
      <footer className="bg-[#07110b] text-white mt-16 border-t-4 border-[#205d39]">
        <div className="max-w-[1320px] mx-auto px-4 md:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-emerald-900">
            <div className="md:col-span-5 space-y-4">
              <div className="space-y-2.5">
                <div className="inline-flex items-center bg-white/95 px-3.5 py-2 rounded-lg shadow-sm">
                  <img
                    src={resolveBrandLogoUrl(state.settings.logoUrl)}
                    alt={state.settings.siteName || 'Folha Serrana TV'}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="h-12 sm:h-14 w-auto max-w-[230px] object-contain bg-transparent select-none"
                  />
                </div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#00df72]">
                  {state.settings.slogan || 'UM CANAL A SERVIÇO DO POVO!'}
                </p>
              </div>
              <p className="text-sm text-white max-w-md leading-relaxed">
                Este portal é administrado de forma independente e voluntária, com o compromisso de informar, apoiar e valorizar o município de Iracema – CE. Responsável: Repórter Francisco Filho.
              </p>
              <div className="pt-1 text-xs text-emerald-100 font-medium space-y-1">
                <p>
                  WhatsApp da Redação: {state.settings.whatsapp || '(88) 9 8822-2140'} · E-mail:{' '}
                  <a
                    href={`mailto:${resolveOfficialEmail(state.settings.email)}`}
                    className="hover:text-[#00df72] hover:underline"
                  >
                    {resolveOfficialEmail(state.settings.email)}
                  </a>
                </p>
                <p>Iracema — Ceará · Vale do Jaguaribe</p>
              </div>
            </div>

            <div className="md:col-span-2">
              <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#00df72] mb-3">
                Editorias
              </h3>
              <ul className="space-y-2 text-xs text-white font-medium">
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
                      className="hover:text-[#00df72] hover:underline transition-colors"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-2">
              <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#00df72] mb-3">
                Cidade & Serviços
              </h3>
              <ul className="space-y-2 text-xs text-white font-medium">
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
                      className="hover:text-[#00df72] hover:underline transition-colors"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-3">
              <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#00df72] mb-3">
                Canais & Institucional
              </h3>
              <ul className="space-y-2 text-xs text-white font-medium">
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
            <p className="text-xs text-emerald-100 font-medium text-center sm:text-left">
              © {new Date().getFullYear()} {state.settings.siteName || 'Folha Serrana TV'} — Iracema, Ceará. Jornalismo e Comunicação Regional.
            </p>
            <button
              type="button"
              onClick={() => handleLink('/admin/login')}
              className="px-4 py-1.5 text-[11px] font-semibold tracking-wider uppercase text-white border border-[#17643a] hover:bg-[#006a4f] transition-colors"
            >
              Painel Administrativo
            </button>
          </div>
        </div>
      </footer>

      <FloatingPortalActions onNavigate={handleLink} />
      <PWAInstallNotification />
      <OfflineIndicator />
    </div>
  );
};
