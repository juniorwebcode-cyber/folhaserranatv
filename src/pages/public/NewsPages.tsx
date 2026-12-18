import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Copy,
  MessageSquare,
  Newspaper,
  Pause,
  Play,
  Radio,
  Search,
  Share2,
  User,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { useRadio } from '../../context/RadioContext';
import { getNewsSortTimestamp, sortNewsNewestFirst } from '../../utils/newsOrder';
import type { CommentItem, NewsArticle } from '../../types/portal';

const CATEGORY_MAP: Record<string, string> = {
  '/noticias': 'Todas',
  '/iracema': 'Iracema',
  '/ceara': 'Ceará',
  '/brasil': 'Brasil',
  '/politica': 'Política',
  '/policia': 'Polícia',
  '/agricultura': 'Agricultura',
  '/saude': 'Saúde',
  '/educacao': 'Educação',
  '/esportes': 'Esportes',
  '/cultura': 'Cultura',
};

function estimateReadMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
}

export const NewsSectionPage: React.FC<{
  path: string;
  onNavigate: (path: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
}> = ({ path, onNavigate, onOpenArticle }) => {
  const { state } = usePortal();
  const [search, setSearch] = useState('');
  const categoryLabel = CATEGORY_MAP[path] || 'Todas';

  const published = useMemo(
    () => sortNewsNewestFirst(state.news.filter((n) => n.status === 'published')),
    [state.news]
  );
  const filtered = published.filter((article) => {
    const matchesCategory =
      categoryLabel === 'Todas' ||
      article.category.toLowerCase() === categoryLabel.toLowerCase();
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      article.title.toLowerCase().includes(q) ||
      article.summary.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  const lead = filtered[0];
  const rest = filtered.slice(1);

  return (
    <div className="max-w-[1320px] mx-auto px-4 md:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b-2 border-[#222222] pb-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#ff5200] mb-1">
            Editoria Jornalística · Folha Serrana TV
          </p>
          <h1 className="font-editorial text-3xl md:text-5xl font-extrabold text-[#222222] tracking-tight">
            {categoryLabel === 'Todas' ? 'Últimas Notícias' : categoryLabel}
          </h1>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-zinc-700 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar nesta editoria..."
            className="w-full pl-9 pr-3 py-2 text-sm text-[#1A1A1A] bg-white border border-stone-300 focus:outline-none focus:border-[#006a4f]"
          />
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {Object.entries(CATEGORY_MAP).map(([routePath, label]) => (
          <button
            key={routePath}
            type="button"
            onClick={() => onNavigate(routePath)}
            className={`px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
              path === routePath
                ? 'bg-[#006a4f] border-[#006a4f] text-white'
                : 'bg-white border-stone-300 text-[#1A1A1A] hover:border-[#006a4f]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-stone-200 p-12 text-center">
          <p className="text-zinc-800 text-sm font-medium">
            Nenhuma matéria encontrada para esta editoria no momento.
          </p>
        </div>
      ) : (
        <div className="space-y-10">
          {/* Editorial Lead Spread for this Desk */}
          {lead && (
            <article
              onClick={() => onOpenArticle(lead)}
              className="editorial-story-link cursor-pointer bg-white border border-stone-200 grid grid-cols-1 lg:grid-cols-12 items-stretch"
            >
              {lead.coverImageUrl && (
                <div className="lg:col-span-7 editorial-photo-wrap aspect-[16/10] lg:aspect-auto bg-stone-100 overflow-hidden">
                  <img
                    src={lead.coverImageUrl}
                    alt={lead.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div
                className={`${
                  lead.coverImageUrl ? 'lg:col-span-5' : 'lg:col-span-12'
                } p-6 md:p-8 flex flex-col justify-between gap-5`}
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700">
                    <span className="font-bold uppercase tracking-wider text-[#ff5200]">
                      {lead.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {new Date(lead.publishedAt || lead.createdAt).toLocaleDateString('pt-BR')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {estimateReadMinutes(lead.content)} min
                    </span>
                  </div>
                  <h2 className="editorial-headline font-editorial text-2xl sm:text-3xl font-bold text-[#111111] leading-tight text-balance">
                    {lead.title}
                  </h2>
                  <p className="text-sm sm:text-base font-medium text-[#1F2937] leading-relaxed">
                    {lead.summary}
                  </p>
                </div>
                <div className="pt-4 border-t border-stone-200 flex items-center justify-between text-xs font-medium text-zinc-800">
                  <span className="truncate">{lead.author}</span>
                  <span className="font-bold text-[#006a4f] inline-flex items-center gap-1 shrink-0">
                    Ler reportagem <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </article>
          )}

          {/* Remaining Dispatches Grid */}
          {rest.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-8 border-t border-stone-200 pt-8">
              {rest.map((article) => (
                <article
                  key={article.id}
                  onClick={() => onOpenArticle(article)}
                  className="editorial-story-link cursor-pointer border-b border-stone-200 pb-6 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    {article.coverImageUrl && (
                      <div className="editorial-photo-wrap aspect-[16/10] bg-stone-100 overflow-hidden mb-1">
                        <img
                          src={article.coverImageUrl}
                          alt={article.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-zinc-700">
                      <span className="font-bold uppercase tracking-wider text-[#006a4f]">
                        {article.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {new Date(article.publishedAt || article.createdAt).toLocaleDateString(
                          'pt-BR'
                        )}
                      </span>
                    </div>
                    <h2 className="editorial-headline font-editorial text-xl font-bold text-[#111111] leading-snug">
                      {article.title}
                    </h2>
                    <p className="text-sm text-zinc-800 line-clamp-3 leading-relaxed">
                      {article.summary}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs font-medium text-zinc-800 pt-1">
                    <span className="truncate">{article.author}</span>
                    <span className="font-bold text-[#006a4f] shrink-0">Ler →</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.87 9.87 0 0 0 4.74 1.2h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.78 14.08c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.91-1.26-4.81-4.2-4.96-4.39-.14-.19-1.18-1.57-1.18-3 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36h.56c.18 0 .42-.07.66.5.24.58.83 2.02.9 2.17.07.15.12.32.02.51-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38Z" />
  </svg>
);

const FacebookIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M13.5 22v-8.8h2.95l.44-3.43H13.5V7.58c0-.99.28-1.67 1.7-1.67h1.81V2.84c-.31-.04-1.39-.14-2.65-.14-2.62 0-4.41 1.6-4.41 4.54v2.53H7v3.43h2.95V22h3.55Z" />
  </svg>
);

const XIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
  </svg>
);

const TelegramIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M21.94 4.66c.22-1.01-.37-1.41-1.32-1.05L2.49 10.6c-1.24.49-1.22 1.18-.22 1.49l4.64 1.45 10.75-6.78c.51-.31.97-.14.59.2L9.54 14.8l-.35 4.86c.49 0 .7-.22.97-.48l2.33-2.26 4.85 3.58c.89.49 1.53.24 1.75-.82L21.94 4.66Z" />
  </svg>
);

const ArticleShareBar: React.FC<{
  title: string;
  summary: string;
  shareUrl: string;
  copied: boolean;
  canNativeShare: boolean;
  onTrackShare: () => void;
  onCopyLink: () => void;
  onNativeShare: () => void;
  variant?: 'compact' | 'editorial';
}> = ({
  title,
  summary,
  shareUrl,
  copied,
  canNativeShare,
  onTrackShare,
  onCopyLink,
  onNativeShare,
  variant = 'compact',
}) => {
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${title}\n\n${summary}\n${shareUrl}`)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(shareUrl)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(title)}`;

  const btnPadding = variant === 'editorial' ? 'px-4 py-2.5 min-h-[42px]' : 'px-3 py-1.5 min-h-[38px]';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onTrackShare}
        aria-label="Compartilhar no WhatsApp"
        className={`inline-flex items-center gap-1.5 ${btnPadding} bg-[#006a4f] hover:bg-[#00553f] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0`}
      >
        <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
        <span>WhatsApp</span>
      </a>

      <a
        href={facebookUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onTrackShare}
        aria-label="Compartilhar no Facebook"
        className={`inline-flex items-center gap-1.5 ${btnPadding} bg-white border border-stone-300 hover:border-[#1877F2] hover:text-[#1877F2] text-xs font-semibold text-[#1A1A1A] transition-colors whitespace-nowrap shrink-0`}
      >
        <FacebookIcon className="w-3.5 h-3.5 shrink-0" />
        <span>Facebook</span>
      </a>

      <a
        href={xUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onTrackShare}
        aria-label="Compartilhar no X"
        className={`inline-flex items-center gap-1.5 ${btnPadding} bg-white border border-stone-300 hover:border-[#111111] hover:text-[#111111] text-xs font-semibold text-[#1A1A1A] transition-colors whitespace-nowrap shrink-0`}
      >
        <XIcon className="w-3.5 h-3.5 shrink-0" />
        <span>{variant === 'editorial' ? 'X / Twitter' : 'X'}</span>
      </a>

      <a
        href={telegramUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onTrackShare}
        aria-label="Compartilhar no Telegram"
        className={`inline-flex items-center gap-1.5 ${btnPadding} bg-white border border-stone-300 hover:border-[#0088cc] hover:text-[#0088cc] text-xs font-semibold text-[#1A1A1A] transition-colors whitespace-nowrap shrink-0`}
      >
        <TelegramIcon className="w-3.5 h-3.5 shrink-0" />
        <span>Telegram</span>
      </a>

      <button
        type="button"
        onClick={onCopyLink}
        aria-label="Copiar link da matéria"
        className={`inline-flex items-center gap-1.5 ${btnPadding} border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
          copied
            ? 'bg-emerald-50 border-[#006a4f] text-[#006a4f]'
            : 'bg-white border-stone-300 hover:border-[#006a4f] text-[#1A1A1A]'
        }`}
      >
        {copied ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
        <span>{copied ? 'Link copiado!' : 'Copiar link'}</span>
      </button>

      {canNativeShare && (
        <button
          type="button"
          onClick={onNativeShare}
          aria-label="Mais opções de compartilhamento"
          className={`inline-flex items-center gap-1.5 ${btnPadding} bg-white border border-stone-300 hover:border-[#006a4f] text-xs font-semibold text-[#1A1A1A] transition-colors whitespace-nowrap shrink-0`}
        >
          <Share2 className="w-3.5 h-3.5 shrink-0" />
          <span>Mais</span>
        </button>
      )}
    </div>
  );
};

export const ArticleDetailPage: React.FC<{
  article: NewsArticle;
  onBack: () => void;
  onOpenArticle?: (article: NewsArticle) => void;
}> = ({ article, onBack, onOpenArticle }) => {
  const { state, saveItem, trackEvent } = usePortal();
  const radio = useRadio();
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [commentSent, setCommentSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    setCommentAuthor('');
    setCommentBody('');
    setCommentSent(false);
    setCopied(false);
    setReadProgress(0);
  }, [article.id]);

  const resolvedShareImageUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://jornalfolhaserrana.com.br';
    const cover = article.coverImageUrl?.trim();
    if (!cover) return 'https://i.postimg.cc/VNvw9Fcn/IMG-20261217-WA0051.jpg';
    if (/^https?:\/\//i.test(cover)) return cover;
    if (cover.startsWith('/')) return `${origin}${cover}`;
    if (/^data:image\//i.test(cover)) {
      const ver = encodeURIComponent(article.updatedAt || article.publishedAt || article.id || '1');
      return `${origin}/api/share/noticia-image/${encodeURIComponent(article.slug)}?v=${ver}`;
    }
    return 'https://i.postimg.cc/VNvw9Fcn/IMG-20261217-WA0051.jpg';
  }, [article.coverImageUrl, article.id, article.publishedAt, article.slug, article.updatedAt]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevTitle = document.title;
    const articleTitle = article.seoTitle || article.title;
    const articleDesc = article.seoDescription || article.summary;
    const articleUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/noticia/${article.slug}`
        : `https://jornalfolhaserrana.com.br/noticia/${article.slug}`;

    document.title = `${articleTitle} | Folha Serrana TV`;

    const setMetaTag = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMetaTag('name', 'description', articleDesc);
    setMetaTag('property', 'og:type', 'article');
    setMetaTag('property', 'og:title', articleTitle);
    setMetaTag('property', 'og:description', articleDesc);
    setMetaTag('property', 'og:url', articleUrl);
    setMetaTag('property', 'og:image', resolvedShareImageUrl);
    setMetaTag('property', 'og:image:secure_url', resolvedShareImageUrl);
    setMetaTag('name', 'twitter:title', articleTitle);
    setMetaTag('name', 'twitter:description', articleDesc);
    setMetaTag('name', 'twitter:image', resolvedShareImageUrl);

    return () => {
      document.title = prevTitle;
    };
  }, [
    article.seoDescription,
    article.seoTitle,
    article.slug,
    article.summary,
    article.title,
    resolvedShareImageUrl,
  ]);

  useEffect(() => {
    const onScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setReadProgress(0);
        return;
      }
      setReadProgress(Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [article.id]);

  const approvedComments = state.comments.filter(
    (c) => c.newsId === article.id && c.status === 'approved'
  );

  // Prioritize same-category and strictly most-recent stories first
  const curatedRelated = useMemo(() => {
    const currentCat = article.category.trim().toLowerCase();
    return state.news
      .filter((n) => n.status === 'published' && n.id !== article.id && n.slug !== article.slug)
      .sort((a, b) => {
        const aSameCat = a.category.trim().toLowerCase() === currentCat ? 1 : 0;
        const bSameCat = b.category.trim().toLowerCase() === currentCat ? 1 : 0;
        if (aSameCat !== bSameCat) return bSameCat - aSameCat;
        return getNewsSortTimestamp(b) - getNewsSortTimestamp(a);
      });
  }, [state.news, article.id, article.slug, article.category]);

  const railStories = curatedRelated.slice(0, 4);
  const showcaseStories = curatedRelated.slice(0, 6);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/noticia/${article.slug}`
      : `https://jornalfolhaserrana.com.br/noticia/${article.slug}`;

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const trackShareEvent = () => {
    trackEvent('article_share', `/noticia/${article.slug}`, article.id);
  };

  const handleCopyLink = async () => {
    trackShareEvent();
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'absolute';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleNativeShare = async () => {
    trackShareEvent();
    if (canNativeShare) {
      try {
        await navigator.share({ title: article.title, text: article.summary, url: shareUrl });
        return;
      } catch {
        // user cancelled or unavailable; fall through cleanly
      }
    }
    await handleCopyLink();
  };

  const openRelatedArticle = (target: NewsArticle) => {
    if (onOpenArticle) {
      onOpenArticle(target);
    } else if (typeof window !== 'undefined') {
      window.location.href = `/noticia/${target.slug}`;
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentAuthor.trim() || !commentBody.trim()) return;
    const item: CommentItem = {
      newsId: article.id || 'news',
      authorName: commentAuthor.trim().slice(0, 100),
      content: commentBody.trim().slice(0, 1000),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    await saveItem<CommentItem>('comments', 'comments', item);
    setCommentAuthor('');
    setCommentBody('');
    setCommentSent(true);
  };

  const extractYoutubeId = (url?: string) => {
    if (!url) return null;
    const match = url.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  };
  const ytId = extractYoutubeId(article.youtubeUrl);

  return (
    <>
      {/* Editorial Reading Progress Rule */}
      <div className="fixed top-16 sm:top-[74px] inset-x-0 z-30 h-[3px] bg-stone-200/70 pointer-events-none no-print">
        <div
          className="h-full bg-[#205d39] transition-[width] duration-75"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      <article className="max-w-[1220px] mx-auto px-4 md:px-6 py-8 space-y-10">
        {/* Schema.org NewsArticle JSON-LD */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'NewsArticle',
              headline: article.seoTitle || article.title,
              description: article.seoDescription || article.summary,
              image: [resolvedShareImageUrl],
              datePublished: article.publishedAt || article.createdAt,
              dateModified: article.updatedAt,
              author: { '@type': 'Person', name: article.author },
              publisher: { '@type': 'Organization', name: 'Folha Serrana TV' },
            }),
          }}
        />

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#006a4f] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para {article.category}
        </button>

        <header className="max-w-4xl space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-zinc-700">
            <span className="font-bold uppercase tracking-widest text-[#c83e00]">
              {article.category}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              {new Date(article.publishedAt || article.createdAt).toLocaleString('pt-BR')}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {estimateReadMinutes(article.content)} min de leitura
            </span>
          </div>

          <h1 className="font-editorial text-3xl md:text-4xl lg:text-[46px] font-extrabold text-[#111111] leading-[1.09] tracking-tight text-balance">
            {article.title}
          </h1>

          <p className="text-lg md:text-xl font-medium text-[#1F2937] leading-relaxed">{article.summary}</p>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-t border-b border-stone-200 py-3.5 no-print">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1A1A1A]">
              <User className="w-3.5 h-3.5 text-[#006a4f]" />
              {article.author}
            </span>

            <ArticleShareBar
              title={article.title}
              summary={article.summary}
              shareUrl={shareUrl}
              copied={copied}
              canNativeShare={canNativeShare}
              onTrackShare={trackShareEvent}
              onCopyLink={() => void handleCopyLink()}
              onNativeShare={() => void handleNativeShare()}
              variant="compact"
            />
          </div>
        </header>

        {/* Asymmetric 70/30 Editorial Reading Canvas + Margin Rail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Main Body (8 cols) */}
          <div className="lg:col-span-8 space-y-8">
            {article.coverImageUrl && (
              <figure className="space-y-2">
                <img
                  src={article.coverImageUrl}
                  alt={article.coverCaption || article.title}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[520px] object-cover border border-stone-200"
                />
                {(article.coverCaption || article.coverCredit) && (
                  <figcaption className="text-xs font-editorial italic text-zinc-800">
                    {article.coverCaption}
                    {article.coverCredit ? ` — Foto: ${article.coverCredit}` : ''}
                  </figcaption>
                )}
              </figure>
            )}

            <div className="max-w-prose space-y-6 text-base md:text-[17px] leading-[1.82] text-[#1A1A1A]">
              {article.content.split('\n\n').map((para, idx) => (
                <React.Fragment key={idx}>
                  <p
                    className={
                      idx === 0
                        ? 'first-letter:text-5xl first-letter:font-editorial first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:text-[#006a4f]'
                        : ''
                    }
                  >
                    {para}
                  </p>
                  {idx === 1 && (
                    <blockquote className="my-8 py-5 border-t border-b border-stone-300 font-editorial italic text-xl md:text-2xl text-[#006a4f] leading-snug">
                      “Folha Serrana TV — Um canal a serviço do povo, acompanhando os fatos de Iracema e do Vale do Jaguaribe.”
                    </blockquote>
                  )}
                </React.Fragment>
              ))}
            </div>

            {ytId && (
              <div className="aspect-video border border-stone-200 bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${ytId}`}
                  title={article.title}
                  allowFullScreen
                  className="w-full h-full"
                />
              </div>
            )}

            {/* End-of-Article Editorial Share Callout */}
            <section
              aria-label="Compartilhar esta reportagem"
              className="bg-white border border-stone-200 p-5 md:p-6 space-y-4 no-print"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200 pb-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[#c83e00]">
                    Compartilhe esta matéria
                  </p>
                  <h2 className="font-editorial text-xl font-bold text-[#111111]">
                    Envie esta reportagem para amigos e grupos da região
                  </h2>
                </div>
                <span className="text-xs font-medium text-zinc-700 shrink-0">
                  Folha Serrana TV
                </span>
              </div>

              <ArticleShareBar
                title={article.title}
                summary={article.summary}
                shareUrl={shareUrl}
                copied={copied}
                canNativeShare={canNativeShare}
                onTrackShare={trackShareEvent}
                onCopyLink={() => void handleCopyLink()}
                onNativeShare={() => void handleNativeShare()}
                variant="editorial"
              />
            </section>

            {/* Reader Comments Section */}
            <section className="bg-white border border-stone-200 p-6 space-y-5 no-print">
              <div className="flex items-center gap-2 border-b border-stone-200 pb-3">
                <MessageSquare className="w-4 h-4 text-[#205d39]" />
                <h2 className="font-editorial text-xl font-bold text-[#222222]">
                  Comentários dos Leitores ({approvedComments.length})
                </h2>
              </div>

              <form onSubmit={(e) => void handleCommentSubmit(e)} className="space-y-3">
                <input
                  type="text"
                  required
                  value={commentAuthor}
                  onChange={(e) => setCommentAuthor(e.target.value)}
                  placeholder="Seu nome"
                  className="w-full px-3 py-2 text-sm bg-[#F7F7F7] border border-stone-200 focus:outline-none focus:border-[#006a4f]"
                />
                <textarea
                  required
                  rows={3}
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Deixe seu comentário respeitoso sobre a reportagem..."
                  className="w-full px-3 py-2 text-sm bg-[#F7F7F7] border border-stone-200 focus:outline-none focus:border-[#006a4f]"
                />
                <div className="flex items-center justify-between gap-2">
                  {commentSent ? (
                    <span className="text-xs text-[#006a4f] font-semibold">
                      Comentário enviado para moderação editorial.
                    </span>
                  ) : (
                    <span className="text-xs text-zinc-700 font-medium">Sujeito à aprovação editorial.</span>
                  )}
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#006a4f] text-white text-xs font-semibold hover:bg-[#205d39] transition-colors"
                  >
                    Enviar Comentário
                  </button>
                </div>
              </form>

              {approvedComments.length > 0 && (
                <div className="divide-y divide-stone-100 pt-2">
                  {approvedComments.map((c) => (
                    <div key={c.id} className="py-3">
                      <p className="text-xs font-bold text-[#111111]">{c.authorName}</p>
                      <p className="text-sm text-[#1A1A1A] mt-1">{c.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Editorial Margin Rail (4 cols) */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24 no-print">
            {/* Live Radio Quick Box */}
            <div className="bg-[#07110b] border border-[#17643a] text-white p-5 space-y-3">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-[#00df72]">
                <span>Ouça enquanto lê</span>
                <Radio className="w-4 h-4 text-[#00df72]" />
              </div>
              <p className="font-editorial text-lg font-bold leading-snug text-white">
                {radio.settings.stationName}
              </p>
              <p className="text-xs text-emerald-100 font-medium">
                {radio.settings.currentProgram || 'Programação Ao Vivo'}
              </p>
              <button
                type="button"
                onClick={radio.toggle}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-semibold transition-colors"
              >
                {radio.status === 'ao_vivo' || radio.status === 'conectando' ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                {radio.status === 'ao_vivo' ? 'Pausar Rádio' : 'Ouvir Rádio Ao Vivo'}
              </button>
            </div>

            {/* Related News Rail with Visual Previews */}
            {railStories.length > 0 && (
              <div className="bg-white border border-stone-200 p-5 space-y-3">
                <div className="flex items-baseline justify-between border-b-2 border-[#111111] pb-2">
                  <h2 className="font-editorial text-lg font-bold text-[#111111]">
                    Leia Também
                  </h2>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#006a4f]">
                    Da Redação
                  </span>
                </div>
                <div className="divide-y divide-stone-200">
                  {railStories.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => openRelatedArticle(rel)}
                      className="editorial-story-link w-full text-left py-3.5 first:pt-1 last:pb-0 group flex items-start gap-3"
                    >
                      <div className="editorial-photo-wrap w-20 h-14 shrink-0 bg-stone-100 border border-stone-200 overflow-hidden flex items-center justify-center">
                        {rel.coverImageUrl ? (
                          <img
                            src={rel.coverImageUrl}
                            alt={rel.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Newspaper className="w-5 h-5 text-stone-400" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-zinc-700">
                          <span
                            className={`font-bold uppercase tracking-wider ${
                              rel.category.trim().toLowerCase() ===
                              article.category.trim().toLowerCase()
                                ? 'text-[#c83e00]'
                                : 'text-[#006a4f]'
                            }`}
                          >
                            {rel.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {estimateReadMinutes(rel.content)} min
                          </span>
                        </div>
                        <p className="editorial-headline text-sm font-semibold text-[#111111] leading-snug line-clamp-2">
                          {rel.title}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Full-Width Engaging Related Articles Showcase */}
        {showcaseStories.length > 0 && (
          <section
            aria-labelledby="related-articles-heading"
            className="border-t-2 border-[#111111] pt-8 space-y-6 no-print"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#c83e00] mb-1">
                  Continue Lendo · Outras Reportagens
                </p>
                <h2
                  id="related-articles-heading"
                  className="font-editorial text-2xl md:text-3xl font-extrabold text-[#111111] tracking-tight"
                >
                  Matérias Relacionadas para Você
                </h2>
              </div>
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#006a4f] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                Ver todas em {article.category}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {showcaseStories.map((rel) => {
                const isSameDesk =
                  rel.category.trim().toLowerCase() === article.category.trim().toLowerCase();
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => openRelatedArticle(rel)}
                    className="editorial-story-link text-left bg-white border border-stone-200 hover:border-[#006a4f] flex flex-col justify-between transition-colors group"
                  >
                    <div>
                      <div className="editorial-photo-wrap aspect-[16/10] bg-stone-100 border-b border-stone-200 overflow-hidden flex items-center justify-center">
                        {rel.coverImageUrl ? (
                          <img
                            src={rel.coverImageUrl}
                            alt={rel.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-emerald-950/10 to-stone-200 flex flex-col items-center justify-center gap-1.5 p-4 text-center">
                            <Newspaper className="w-7 h-7 text-[#006a4f]" aria-hidden="true" />
                            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-700">
                              {rel.category}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="p-5 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-zinc-700">
                          <span
                            className={`font-bold uppercase tracking-wider ${
                              isSameDesk ? 'text-[#c83e00]' : 'text-[#006a4f]'
                            }`}
                          >
                            {isSameDesk ? `Mais em ${rel.category}` : rel.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {new Date(rel.publishedAt || rel.createdAt).toLocaleDateString('pt-BR')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {estimateReadMinutes(rel.content)} min
                          </span>
                        </div>

                        <h3 className="editorial-headline font-editorial text-lg sm:text-xl font-bold text-[#111111] leading-snug text-balance">
                          {rel.title}
                        </h3>

                        <p className="text-sm text-zinc-700 leading-relaxed line-clamp-2">
                          {rel.summary}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 py-3 border-t border-stone-100 flex items-center justify-between gap-2 text-xs font-medium text-zinc-700">
                      <span className="truncate">{rel.author}</span>
                      <span className="font-bold text-[#006a4f] inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                        Ler matéria
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </article>
    </>
  );
};

