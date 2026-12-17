import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp, ArrowUpRight, Send, X } from 'lucide-react';
import { usePortal } from '../context/PortalContext';

interface FloatingPortalActionsProps {
  onNavigate: (path: string) => void;
}

interface AssistantActionLink {
  label: string;
  href?: string;
  internalPath?: string;
  kind?: 'whatsapp' | 'instagram' | 'social' | 'portal';
}

interface AssistantMessage {
  id: string;
  sender: 'clara' | 'user';
  text: string;
  actions?: AssistantActionLink[];
}

const CLARA_AVATAR_PATH = '/src/assets/images/clara_assistente_avatar_1797006065635.jpg';

const InstagramOfficialIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <rect
      x="2.5"
      y="2.5"
      width="19"
      height="19"
      rx="5.5"
      stroke="currentColor"
      strokeWidth="2"
    />
    <circle cx="12" cy="12" r="4.25" stroke="currentColor" strokeWidth="2" />
    <circle cx="17.5" cy="6.5" r="1.25" fill="currentColor" />
  </svg>
);

const WhatsAppOfficialIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.82 14.07c-.24.69-1.42 1.31-1.97 1.39-.51.08-1.15.11-1.86-.12-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.92-4.29-5.07-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.59-.37.79-.37.2 0 .39 0 .56.01.18.01.42-.07.66.5.24.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.05 1.13 1.01 2.09 1.32 2.39 1.47.3.15.47.12.64-.08.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.49.22.56.34.08.12.08.7-.16 1.39Z" />
  </svg>
);

const FacebookOfficialIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
  </svg>
);

const QUICK_PROMPTS = [
  'Falar no WhatsApp',
  'Instagram e Redes Sociais',
  'Enviar pauta ou notícia',
  'Vagas e Currículo Grátis',
  'Anunciar minha empresa',
  'Ouvir Rádio e Web TV',
];

function formatWhatsAppUrl(rawPhone: string, customMessage?: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  const withCountry = digits.startsWith('55') ? digits : `55${digits || '88988222140'}`;
  if (customMessage) {
    return `https://wa.me/${withCountry}?text=${encodeURIComponent(customMessage)}`;
  }
  return `https://wa.me/${withCountry}`;
}

export const FloatingPortalActions: React.FC<FloatingPortalActionsProps> = ({ onNavigate }) => {
  const { state } = usePortal();
  const [chatOpen, setChatOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const instagramLink = useMemo(() => {
    const found = state.socialLinks.find((s) => s.platform === 'instagram' && s.active);
    return found?.url || 'https://www.instagram.com/folhaserranatv/';
  }, [state.socialLinks]);

  const instagramHandle = useMemo(() => {
    const found = state.socialLinks.find((s) => s.platform === 'instagram' && s.active);
    return found?.handle || '@folhaserranatv';
  }, [state.socialLinks]);

  const facebookLink = useMemo(() => {
    const found = state.socialLinks.find((s) => s.platform === 'facebook' && s.active);
    return found?.url || 'https://www.facebook.com/folhaserranatv';
  }, [state.socialLinks]);

  const facebookHandle = useMemo(() => {
    const found = state.socialLinks.find((s) => s.platform === 'facebook' && s.active);
    return found?.handle || '@folhaserranatv';
  }, [state.socialLinks]);

  const whatsappUrl = useMemo(() => {
    const found = state.socialLinks.find((s) => s.platform === 'whatsapp' && s.active);
    return (
      found?.url ||
      formatWhatsAppUrl(
        state.settings.whatsapp || '(88) 9 8822-2140',
        'Olá! Vim pelo portal Folha Serrana TV e gostaria de atendimento.'
      )
    );
  }, [state.socialLinks, state.settings.whatsapp]);

  const whatsappDisplay = state.settings.whatsapp || '(88) 9 8822-2140';

  const youtubeUrl = useMemo(() => {
    const found = state.socialLinks.find((s) => s.platform === 'youtube' && s.active);
    return found?.url || state.settings.youtubeChannel || 'https://www.youtube.com/@FolhaSerranaTV';
  }, [state.socialLinks, state.settings.youtubeChannel]);

  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'clara',
      text: `Olá! Eu sou a Clara Serrana, assistente virtual da Folha Serrana TV. Posso tirar dúvidas simples sobre o portal e direcionar você para o nosso WhatsApp (${whatsappDisplay}) e redes sociais (${instagramHandle}). Como posso ajudar hoje?`,
      actions: [
        { label: 'Chamar no WhatsApp', href: whatsappUrl, kind: 'whatsapp' },
        { label: `Instagram ${instagramHandle}`, href: instagramLink, kind: 'instagram' },
      ],
    },
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChatOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (chatOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, chatOpen]);

  const resolveLocalSimpleReply = (rawText: string): Omit<AssistantMessage, 'id' | 'sender'> | null => {
    const q = rawText
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (/^(oi|ola|bom dia|boa tarde|boa noite|tudo bem|ei|hello)/.test(q.trim()) && q.trim().length < 24) {
      return {
        text: `Olá! Tudo ótimo por aqui em Iracema-CE. Estou à disposição para orientar você sobre notícias, rádio, vagas ou encaminhar sua mensagem para o WhatsApp ${whatsappDisplay} e nosso Instagram ${instagramHandle}.`,
        actions: [
          { label: 'Abrir WhatsApp', href: whatsappUrl, kind: 'whatsapp' },
          { label: 'Ir para o Instagram', href: instagramLink, kind: 'instagram' },
        ],
      };
    }

    if (q.includes('francisco') || q.includes('fundador') || q.includes('dono') || q.includes('quem faz') || q.includes('sobre')) {
      return {
        text: `A Folha Serrana TV é dirigida de forma independente e voluntária pelo repórter Francisco Filho, levando informação à comunidade de Iracema-CE e Serra dos Bastiões. Veja a biografia completa na página Sobre ou fale direto no WhatsApp ${whatsappDisplay} e Instagram ${instagramHandle}.`,
        actions: [
          { label: 'Sobre Francisco Filho', internalPath: '/sobre', kind: 'portal' },
          { label: 'WhatsApp Direto', href: whatsappUrl, kind: 'whatsapp' },
          { label: `Instagram ${instagramHandle}`, href: instagramLink, kind: 'instagram' },
        ],
      };
    }

    if (q.includes('whatsapp') || q.includes('zap') || q.includes('telefone') || q.includes('contato') || q.includes('falar')) {
      return {
        text: `Nosso WhatsApp oficial da redação e atendimento é ${whatsappDisplay}. Você pode clicar abaixo para conversar diretamente com a equipe e também acompanhar novidades no Instagram ${instagramHandle}.`,
        actions: [
          { label: 'Conversar no WhatsApp', href: whatsappUrl, kind: 'whatsapp' },
          { label: `Instagram ${instagramHandle}`, href: instagramLink, kind: 'instagram' },
          { label: 'Página de Contato', internalPath: '/contato', kind: 'portal' },
        ],
      };
    }

    if (q.includes('instagram') || q.includes('insta') || q.includes('rede') || q.includes('facebook') || q.includes('youtube') || q.includes('seguir')) {
      return {
        text: `Estamos todos os dias nas redes sociais levando informação de Iracema e do Vale do Jaguaribe! Siga o Instagram ${instagramHandle}, inscreva-se na Web TV no YouTube e fale conosco pelo WhatsApp quando precisar.`,
        actions: [
          { label: `Instagram ${instagramHandle}`, href: instagramLink, kind: 'instagram' },
          { label: 'YouTube @FolhaSerranaTV', href: youtubeUrl, kind: 'social' },
          { label: 'WhatsApp Oficial', href: whatsappUrl, kind: 'whatsapp' },
        ],
      };
    }

    if (q.includes('pauta') || q.includes('noticia') || q.includes('denuncia') || q.includes('reportagem') || q.includes('iracema')) {
      return {
        text: `Tem alguma sugestão de pauta, evento comunitário ou registro em Iracema e região? Envie fotos, vídeos e informações direto para nossa redação no WhatsApp ${whatsappDisplay} e acompanhe os destaques no Instagram ${instagramHandle}.`,
        actions: [
          {
            label: 'Enviar Pauta no WhatsApp',
            href: formatWhatsAppUrl(
              whatsappDisplay,
              'Olá equipe Folha Serrana TV! Gostaria de enviar uma sugestão de pauta/notícia.'
            ),
            kind: 'whatsapp',
          },
          { label: 'Ver Últimas Notícias', internalPath: '/noticias', kind: 'portal' },
        ],
      };
    }

    if (q.includes('curriculo') || q.includes('emprego') || q.includes('vaga') || q.includes('trabalho')) {
      return {
        text: `Aqui no portal você consulta vagas da região e pode montar e baixar seu currículo em PDF gratuitamente! Também divulgamos novas oportunidades no Instagram ${instagramHandle} e tiramos dúvidas pelo WhatsApp.`,
        actions: [
          { label: 'Fazer Currículo Grátis', internalPath: '/curriculo', kind: 'portal' },
          { label: 'Ver Vagas de Emprego', internalPath: '/empregos', kind: 'portal' },
          { label: `Instagram ${instagramHandle}`, href: instagramLink, kind: 'instagram' },
        ],
      };
    }

    if (q.includes('anunc') || q.includes('plano') || q.includes('guia') || q.includes('empresa') || q.includes('comercio') || q.includes('preco') || q.includes('valor')) {
      return {
        text: `Para divulgar sua marca na Folha Serrana TV, Guia Comercial e Web Rádio, confira nossos planos na aba Anuncie ou fale direto com nosso atendimento comercial no WhatsApp ${whatsappDisplay}.`,
        actions: [
          { label: 'Ver Planos Comerciais', internalPath: '/anuncie', kind: 'portal' },
          {
            label: 'Atendimento Comercial WhatsApp',
            href: formatWhatsAppUrl(
              whatsappDisplay,
              'Olá! Gostaria de saber mais sobre os planos comerciais para anunciar na Folha Serrana TV.'
            ),
            kind: 'whatsapp',
          },
          { label: 'Abrir Guia Comercial', internalPath: '/guia-comercial', kind: 'portal' },
        ],
      };
    }

    if (q.includes('radio') || q.includes('tv') || q.includes('ao vivo') || q.includes('programacao') || q.includes('video')) {
      return {
        text: `Nossa Rádio Web toca 24h direto pelo player no topo do site ou na página Web Rádio, e nossos programas e transmissões ficam disponíveis na Web TV e no Instagram ${instagramHandle}.`,
        actions: [
          { label: 'Ir para Web Rádio', internalPath: '/web-radio', kind: 'portal' },
          { label: 'Assistir Web TV', internalPath: '/web-tv', kind: 'portal' },
          { label: 'YouTube @FolhaSerranaTV', href: youtubeUrl, kind: 'social' },
        ],
      };
    }

    if (q.includes('turismo') || q.includes('serra') || q.includes('restaurante') || q.includes('pousada') || q.includes('comer') || q.includes('hotel')) {
      return {
        text: `Temos guias completos de Turismo na Serra dos Bastiões, Restaurantes e Pousadas da região. Veja os roteiros aqui no portal ou acompanhe nossas dicas no Instagram ${instagramHandle}.`,
        actions: [
          { label: 'Turismo na Serra', internalPath: '/turismo', kind: 'portal' },
          { label: 'Restaurantes', internalPath: '/restaurantes', kind: 'portal' },
          { label: `Instagram ${instagramHandle}`, href: instagramLink, kind: 'instagram' },
        ],
      };
    }

    if (q.includes('obrigad') || q.includes('valeu') || q.includes('tchau')) {
      return {
        text: `Por nada! Sempre que precisar, estou por aqui. Não deixe de seguir a Folha Serrana TV no Instagram ${instagramHandle} e salvar nosso WhatsApp ${whatsappDisplay}.`,
        actions: [
          { label: `Seguir ${instagramHandle}`, href: instagramLink, kind: 'instagram' },
          { label: 'WhatsApp Oficial', href: whatsappUrl, kind: 'whatsapp' },
        ],
      };
    }

    return null;
  };

  const handleSend = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || isSending) return;

    const userMsg: AssistantMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');

    const localReply = resolveLocalSimpleReply(trimmed);
    if (localReply) {
      setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: `clara-${Date.now()}`,
            sender: 'clara',
            ...localReply,
          },
        ]);
      }, 140);
      return;
    }

    setIsSending(true);
    try {
      const response = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          whatsapp: whatsappDisplay,
          instagram: instagramHandle,
        }),
      });
      const data = await response.json();
      const replyText =
        typeof data?.reply === 'string' && data.reply.trim()
          ? data.reply.trim()
          : `Para informações detalhadas sobre esse assunto, nossa equipe atende rapidamente pelo WhatsApp ${whatsappDisplay} e publica atualizações diárias no Instagram ${instagramHandle}.`;

      setMessages((prev) => [
        ...prev,
        {
          id: `clara-${Date.now()}`,
          sender: 'clara',
          text: replyText,
          actions: [
            { label: 'Falar no WhatsApp', href: whatsappUrl, kind: 'whatsapp' },
            { label: `Instagram ${instagramHandle}`, href: instagramLink, kind: 'instagram' },
          ],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `clara-${Date.now()}`,
          sender: 'clara',
          text: `Fico feliz em ajudar! Para atendimento direto sobre esse tema, chame nossa equipe no WhatsApp ${whatsappDisplay} e acompanhe as novidades no Instagram ${instagramHandle}.`,
          actions: [
            { label: 'Falar no WhatsApp', href: whatsappUrl, kind: 'whatsapp' },
            { label: `Instagram ${instagramHandle}`, href: instagramLink, kind: 'instagram' },
          ],
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const renderActionButton = (action: AssistantActionLink, idx: number) => {
    const baseStyle =
      action.kind === 'whatsapp'
        ? 'bg-[#25D366] hover:bg-[#1ebe5d] text-white border-transparent'
        : action.kind === 'instagram'
        ? 'bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] hover:opacity-95 text-white border-transparent'
        : 'bg-white hover:bg-stone-100 text-[#006a4f] border-stone-300';

    if (action.internalPath) {
      return (
        <button
          key={idx}
          type="button"
          onClick={() => {
            setChatOpen(false);
            onNavigate(action.internalPath!);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-all whitespace-nowrap ${baseStyle}`}
        >
          <span>{action.label}</span>
          <ArrowUpRight className="w-3 h-3" />
        </button>
      );
    }

    return (
      <a
        key={idx}
        href={action.href}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-all whitespace-nowrap ${baseStyle}`}
      >
        {action.kind === 'whatsapp' && <WhatsAppOfficialIcon className="w-3.5 h-3.5" />}
        {action.kind === 'instagram' && <InstagramOfficialIcon className="w-3.5 h-3.5" />}
        <span>{action.label}</span>
      </a>
    );
  };

  return (
    <>
      {/* Right-Edge Unobtrusive Floating Dock (Instagram, WhatsApp & Clara Virtual Assistant) */}
      <AnimatePresence>
        {!chatOpen && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="fixed right-3 sm:right-5 bottom-4 sm:bottom-5 z-40 flex flex-col items-end gap-2.5 no-print pointer-events-none"
          >
            {/* Back to Top Floating Button */}
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Voltar ao topo da página"
              title="Voltar ao topo"
              className="pointer-events-auto group relative w-10 h-10 rounded-full flex items-center justify-center text-white bg-[#006a4f] hover:bg-[#205d39] shadow-lg ring-1 ring-black/10 hover:scale-105 active:scale-95 transition-transform duration-150"
            >
              <ArrowUp className="w-4 h-4" />
              <span className="hidden md:block pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute right-full mr-2.5 px-2.5 py-1 rounded-md bg-[#222222] text-white text-[11px] font-semibold whitespace-nowrap shadow-md">
                Voltar ao Topo
              </span>
            </button>

            {/* Official Instagram Floating Button */}
            <a
              href={instagramLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Instagram oficial ${instagramHandle}`}
              title={`Instagram ${instagramHandle}`}
              className="pointer-events-auto group relative w-11 h-11 rounded-full flex items-center justify-center text-white shadow-lg ring-1 ring-black/10 hover:scale-105 active:scale-95 transition-transform duration-150 bg-[radial-gradient(circle_at_30%_107%,#fdf497_0%,#fdf497_5%,#fd5949_45%,#d6249f_60%,#285AEB_90%)]"
            >
              <InstagramOfficialIcon className="w-5 h-5" />
              <span className="hidden md:block pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute right-full mr-2.5 px-2.5 py-1 rounded-md bg-[#222222] text-white text-[11px] font-semibold whitespace-nowrap shadow-md">
                Instagram {instagramHandle}
              </span>
            </a>

            {/* Official Facebook Floating Button */}
            <a
              href={facebookLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Facebook oficial ${facebookHandle}`}
              title={`Facebook ${facebookHandle}`}
              className="pointer-events-auto group relative w-11 h-11 rounded-full flex items-center justify-center text-white bg-[#1877F2] hover:bg-[#166fe5] shadow-lg ring-1 ring-black/10 hover:scale-105 active:scale-95 transition-transform duration-150"
            >
              <FacebookOfficialIcon className="w-5 h-5" />
              <span className="hidden md:block pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute right-full mr-2.5 px-2.5 py-1 rounded-md bg-[#222222] text-white text-[11px] font-semibold whitespace-nowrap shadow-md">
                Facebook {facebookHandle}
              </span>
            </a>

            {/* Official WhatsApp Floating Button */}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`WhatsApp oficial ${whatsappDisplay}`}
              title={`WhatsApp ${whatsappDisplay}`}
              className="pointer-events-auto group relative w-11 h-11 rounded-full flex items-center justify-center text-white bg-[#25D366] hover:bg-[#1ebe5d] shadow-lg ring-1 ring-black/10 hover:scale-105 active:scale-95 transition-transform duration-150"
            >
              <WhatsAppOfficialIcon className="w-5 h-5" />
              <span className="hidden md:block pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute right-full mr-2.5 px-2.5 py-1 rounded-md bg-[#222222] text-white text-[11px] font-semibold whitespace-nowrap shadow-md">
                WhatsApp da Redação
              </span>
            </a>

            {/* Clara Serrana Virtual Assistant Floating Trigger (Photo + Name) */}
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              aria-label="Abrir atendimento com Clara Serrana, Assistente Virtual"
              className="pointer-events-auto group flex items-center gap-2.5 bg-white hover:bg-[#F7F7F7] border border-stone-300 hover:border-[#006a4f] rounded-full p-1 sm:pr-3.5 shadow-xl transition-all duration-150 hover:scale-[1.02] active:scale-[0.98]"
            >
              <div className="relative w-11 h-11 rounded-full overflow-hidden border-2 border-[#006a4f] bg-[#006a4f] shrink-0 flex items-center justify-center text-white text-xs font-bold">
                {!avatarFailed ? (
                  <img
                    src={CLARA_AVATAR_PATH}
                    alt="Clara Serrana"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>CS</span>
                )}
              </div>
              <div className="hidden sm:flex flex-col items-start text-left pr-0.5">
                <span className="text-xs font-bold text-[#222222] leading-tight whitespace-nowrap">
                  Clara Serrana
                </span>
                <span className="text-[10px] font-medium text-[#205d39] leading-tight whitespace-nowrap">
                  Assistente Virtual
                </span>
              </div>
            </button>
            <span className="sm:hidden pointer-events-none -mt-1.5 px-1.5 py-0.5 rounded bg-white/95 border border-stone-200 text-[10px] font-bold text-[#006a4f] shadow-sm">
              Clara
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Non-blocking Assistant Popover Window */}
      <AnimatePresence>
        {chatOpen && (
          <motion.section
            role="dialog"
            aria-label="Assistente Virtual Clara Serrana"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed right-3 sm:right-5 bottom-4 sm:bottom-5 z-50 w-[356px] max-w-[calc(100vw-1.5rem)] max-h-[min(520px,calc(100vh-92px))] bg-[#F7F7F7] border border-stone-300 rounded-xl shadow-2xl flex flex-col overflow-hidden no-print"
          >
            {/* Assistant Header with Name & Photo */}
            <div className="bg-[#006a4f] text-white px-4 py-3 flex items-center justify-between gap-3 border-b border-emerald-900">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full overflow-hidden border border-emerald-300/70 bg-emerald-900 shrink-0 flex items-center justify-center text-xs font-bold">
                  {!avatarFailed ? (
                    <img
                      src={CLARA_AVATAR_PATH}
                      alt="Clara Serrana"
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>CS</span>
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="font-editorial text-sm font-bold leading-tight truncate text-white">
                    Clara Serrana
                  </h2>
                  <p className="text-[11px] font-semibold text-[#00df72] truncate">
                    Assistente do Portal · Folha Serrana TV
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                aria-label="Fechar assistente virtual"
                className="p-1.5 rounded-lg text-white hover:bg-[#205d39] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Direct Official Social & WhatsApp Quick Strip */}
            <div className="px-3 py-2 bg-white border-b border-stone-200 flex items-center justify-between gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5d] text-white text-[11px] font-semibold transition-colors"
              >
                <WhatsAppOfficialIcon className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
              <a
                href={instagramLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] hover:opacity-95 text-white text-[11px] font-semibold transition-opacity"
              >
                <InstagramOfficialIcon className="w-3.5 h-3.5" />
                <span>Instagram</span>
              </a>
            </div>

            {/* Conversation History */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-[13px] leading-relaxed">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] px-3.5 py-2.5 rounded-xl ${
                      msg.sender === 'user'
                        ? 'bg-[#006a4f] text-white rounded-br-sm'
                        : 'bg-white border border-stone-200 text-[#222222] rounded-bl-sm shadow-xs'
                    }`}
                  >
                    <p>{msg.text}</p>
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-stone-100 flex flex-wrap gap-1.5">
                        {msg.actions.map((act, idx) => renderActionButton(act, idx))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {isSending && (
                <div className="flex items-start">
                  <div className="px-3.5 py-2 rounded-xl bg-white border border-stone-200 text-xs font-medium text-[#1A1A1A]">
                    Clara está respondendo...
                  </div>
                </div>
              )}

              {/* Quick Suggestion Prompts */}
              <div className="pt-1 flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isSending}
                    onClick={() => void handleSend(prompt)}
                    className="px-2.5 py-1 text-[11px] font-medium bg-white hover:bg-emerald-50 text-[#006a4f] border border-stone-200 hover:border-[#205d39] rounded-lg transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
              <div ref={messagesEndRef} />
            </div>

            {/* Chat Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend(inputValue);
              }}
              className="p-2.5 bg-white border-t border-stone-200 flex items-center gap-2"
            >
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Digite uma dúvida rápida..."
                maxLength={240}
                className="flex-1 px-3 py-2 text-xs bg-[#F7F7F7] border border-stone-200 rounded-lg focus:outline-none focus:border-[#006a4f] text-[#222222]"
              />
              <button
                type="submit"
                disabled={!inputValue.trim() || isSending}
                aria-label="Enviar pergunta para Clara"
                className="w-9 h-9 rounded-lg bg-[#006a4f] hover:bg-[#205d39] disabled:opacity-45 text-white flex items-center justify-center shrink-0 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
};
