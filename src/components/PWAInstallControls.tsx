import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { OFFICIAL_LOGO_URL } from '../data/seedCatalog';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'drawer' | 'apk';
}

const DISMISS_SESSION_KEY = 'fstv_pwa_notice_dismissed_v1';

export const PWAInstallNotification: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isInstalling, installDirect } = usePWAInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem(DISMISS_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [visible, setVisible] = useState(false);
  const [fallbackHint, setFallbackHint] = useState<string | null>(null);

  useEffect(() => {
    if (isInstalled || dismissed) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [isInstalled, dismissed]);

  const handleDismiss = () => {
    setDismissed(true);
    setVisible(false);
    try {
      sessionStorage.setItem(DISMISS_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    setFallbackHint(null);
    const status = await installDirect();
    if (status === 'accepted') {
      setVisible(false);
      return;
    }
    if (status === 'dismissed') {
      handleDismiss();
      return;
    }
    if (isIOS) {
      setFallbackHint('No Safari, toque em Compartilhar e escolha "Adicionar à Tela de Início".');
    } else if (!isInstallable) {
      setFallbackHint(
        'Para concluir neste navegador, toque no ícone de instalar na barra de endereço.'
      );
    }
  };

  if (isInstalled || dismissed) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed top-[62px] sm:top-[72px] inset-x-3 sm:left-auto sm:right-5 sm:w-[376px] z-40 bg-white border border-stone-300 rounded-xl shadow-2xl p-3.5 sm:p-4 no-print"
        >
          <div className="flex items-start gap-3">
            <img
              src={OFFICIAL_LOGO_URL}
              alt="Folha Serrana TV"
              referrerPolicy="no-referrer"
              className="h-10 w-auto max-w-[132px] object-contain bg-transparent shrink-0 mt-0.5"
            />

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-editorial text-sm sm:text-base font-bold text-[#222222] leading-tight">
                  Instalar App Folha Serrana TV
                </h3>
                <button
                  type="button"
                  onClick={handleDismiss}
                  aria-label="Fechar notificação de instalação"
                  className="p-1 -mr-1 -mt-1 text-zinc-700 hover:text-[#111111] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-[#1A1A1A] font-medium leading-snug">
                Instale direto no seu aparelho para ler notícias em fluxo contínuo, sem paginação.
              </p>

              {fallbackHint && (
                <p className="text-[11px] font-semibold text-[#006a4f] bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                  {isIOS && <Share className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                  <span>{fallbackHint}</span>
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                <button
                  type="button"
                  disabled={isInstalling}
                  onClick={() => void handleInstallClick()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {isInstalling ? 'Instalando...' : 'Instalar App'}
                </button>

                <button
                  type="button"
                  onClick={handleDismiss}
                  className="px-3 py-1.5 text-xs font-semibold text-[#1A1A1A] hover:text-[#111111] hover:bg-stone-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  Continuar no site
                </button>
              </div>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, isInstalling, installDirect } = usePWAInstall();
  const [showFallbackInfo, setShowFallbackInfo] = useState(false);

  if (isInstalled && variant !== 'apk') return null;

  const handleClick = async () => {
    const status = await installDirect();
    if (status === 'unavailable') {
      setShowFallbackInfo(true);
    }
  };

  if (isInstallable || isIOS || variant === 'apk') {
    return (
      <>
        <button
          type="button"
          disabled={isInstalling}
          onClick={() => void handleClick()}
          title="Instalar aplicativo Folha Serrana TV (APK / PWA)"
          className={
            variant === 'drawer'
              ? 'w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-bold rounded-lg transition-colors'
              : variant === 'apk'
              ? 'inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 border border-stone-300 bg-white hover:border-[#006a4f] hover:text-[#006a4f] text-[#1A1A1A] text-xs font-bold uppercase tracking-wide rounded-sm whitespace-nowrap shrink-0 transition-colors'
              : 'inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-semibold rounded-sm whitespace-nowrap shrink-0 transition-colors'
          }
        >
          <Download className="w-3.5 h-3.5" />
          {isInstalling ? 'Instalando...' : variant === 'apk' ? 'APK' : 'Instalar App'}
        </button>

        {showFallbackInfo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
            <div className="w-full max-w-sm bg-white border border-stone-200 rounded-xl p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial text-lg font-bold text-[#222222]">
                  Instalar Aplicativo
                </h3>
                <button
                  type="button"
                  onClick={() => setShowFallbackInfo(false)}
                  aria-label="Fechar"
                  className="p-1 text-zinc-700 hover:text-[#111111]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-[#1A1A1A] leading-relaxed">
                {isIOS ? (
                  <>
                    No Safari, toque em{' '}
                    <span className="inline-flex items-center gap-1 font-semibold text-[#006a4f]">
                      <Share className="w-3.5 h-3.5" /> Compartilhar
                    </span>{' '}
                    e escolha <strong>Adicionar à Tela de Início</strong>.
                  </>
                ) : (
                  'No menu do seu navegador (Chrome, Edge ou Android), toque em "Instalar aplicativo" ou "Adicionar à tela inicial" para ter o app da Folha Serrana TV.'
                )}
              </p>
              <button
                type="button"
                onClick={() => setShowFallbackInfo(false)}
                className="w-full py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
              >
                Continuar no site
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-[62px] left-3 z-40 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-lg no-print">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Modo Offline · Conteúdo salvo em cache</span>
    </div>
  );
};
