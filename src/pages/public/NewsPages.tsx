import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  MessageSquare,
  Play,
  Pause,
  Radio,
  Search,
  Share2,
  User,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { useRadio } from '../../context/RadioContext';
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

  const published = state.news.filter((n) => n.status === 'published');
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b-2 border-[#111412] pb-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#C2410C] mb-1">
            Editoria Jornalística · Folha Serrana TV
          </p>
          <h1 className="font-editorial text-3xl md:text-5xl font-extrabold text-[#111412] tracking-tight">
            {categoryLabel === 'Todas' ? 'Últimas Notícias' : categoryLabel}
          </h1>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar nesta editoria..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-stone-300 focus:outline-none focus:border-[#0C3B24]"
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
                ? 'bg-[#0C3B24] border-[#0C3B24] text-white'
                : 'bg-white border-stone-200 text-stone-700 hover:border-[#0C3B24]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-stone-200 p-12 text-center">
          <p className="text-stone-600 text-sm">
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
                  <div className="flex items-center gap-2 text-xs text-stone-500">
                    <span className="font-bold uppercase tracking-wider text-[#C2410C]">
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
                  <h2 className="editorial-headline font-editorial text-2xl sm:text-3xl font-bold text-[#111412] leading-tight text-balance">
                    {lead.title}
                  </h2>
                  <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
                    {lead.summary}
                  </p>
                </div>
                <div className="pt-4 border-t border-stone-200 flex items-center justify-between text-xs text-stone-500">
                  <span className="truncate">{lead.author}</span>
                  <span className="font-semibold text-[#0C3B24] inline-flex items-center gap-1 shrink-0">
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
                    <div className="flex items-center gap-2 text-[11px] text-stone-500">
                      <span className="font-bold uppercase tracking-wider text-[#146C3E]">
                        {article.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {new Date(article.publishedAt || article.createdAt).toLocaleDateString(
                          'pt-BR'
                        )}
                      </span>
                    </div>
                    <h2 className="editorial-headline font-editorial text-xl font-bold text-[#111412] leading-snug">
                      {article.title}
                    </h2>
                    <p className="text-sm text-stone-600 line-clamp-3 leading-relaxed">
                      {article.summary}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-stone-500 pt-1">
                    <span className="truncate">{article.author}</span>
                    <span className="font-semibold text-[#0C3B24] shrink-0">Ler →</span>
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

  const relatedStories = state.news
    .filter((n) => n.status === 'published' && n.id !== article.id)
    .slice(0, 4);

  const handleShare = async () => {
    trackEvent('article_share', `/noticia/${article.slug}`, article.id);
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: article.title, text: article.summary, url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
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
      <div className="fixed top-16 inset-x-0 z-30 h-[3px] bg-stone-200/70 pointer-events-none no-print">
        <div
          className="h-full bg-[#146C3E] transition-[width] duration-75"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      <article className="max-w-[1220px] mx-auto px-4 md:px-6 py-8 space-y-8">
        {/* Schema.org NewsArticle JSON-LD */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'NewsArticle',
              headline: article.seoTitle || article.title,
              description: article.seoDescription || article.summary,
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
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#0C3B24] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para {article.category}
        </button>

        <header className="max-w-4xl space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
            <span className="font-bold uppercase tracking-widest text-[#C2410C]">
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

          <h1 className="font-editorial text-3xl md:text-4xl lg:text-[46px] font-extrabold text-[#111412] leading-[1.09] tracking-tight text-balance">
            {article.title}
          </h1>

          <p className="text-lg md:text-xl text-stone-600 leading-relaxed">{article.summary}</p>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-b border-stone-200 py-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700">
              <User className="w-3.5 h-3.5 text-[#146C3E]" />
              {article.author}
            </span>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white border border-stone-200 hover:border-[#0C3B24] text-xs font-semibold text-stone-800 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              {copied ? 'Link copiado!' : 'Compartilhar reportagem'}
            </button>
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
                  <figcaption className="text-xs font-editorial italic text-stone-500">
                    {article.coverCaption}
                    {article.coverCredit ? ` — Foto: ${article.coverCredit}` : ''}
                  </figcaption>
                )}
              </figure>
            )}

            <div className="max-w-prose space-y-6 text-base md:text-[17px] leading-[1.82] text-stone-800">
              {article.content.split('\n\n').map((para, idx) => (
                <React.Fragment key={idx}>
                  <p
                    className={
                      idx === 0
                        ? 'first-letter:text-5xl first-letter:font-editorial first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:text-[#0C3B24]'
                        : ''
                    }
                  >
                    {para}
                  </p>
                  {idx === 1 && (
                    <blockquote className="my-8 py-5 border-t border-b border-stone-300 font-editorial italic text-xl md:text-2xl text-[#0C3B24] leading-snug">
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

            {/* Reader Comments Section */}
            <section className="bg-white border border-stone-200 p-6 space-y-5">
              <div className="flex items-center gap-2 border-b border-stone-200 pb-3">
                <MessageSquare className="w-4 h-4 text-[#146C3E]" />
                <h2 className="font-editorial text-xl font-bold text-[#111412]">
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
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-stone-200 focus:outline-none focus:border-[#0C3B24]"
                />
                <textarea
                  required
                  rows={3}
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Deixe seu comentário respeitoso sobre a reportagem..."
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-stone-200 focus:outline-none focus:border-[#0C3B24]"
                />
                <div className="flex items-center justify-between gap-2">
                  {commentSent ? (
                    <span className="text-xs text-[#146C3E] font-medium">
                      Comentário enviado para moderação editorial.
                    </span>
                  ) : (
                    <span className="text-xs text-stone-400">Sujeito à aprovação editorial.</span>
                  )}
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#0C3B24] text-white text-xs font-semibold hover:bg-[#146C3E] transition-colors"
                  >
                    Enviar Comentário
                  </button>
                </div>
              </form>

              {approvedComments.length > 0 && (
                <div className="divide-y divide-stone-100 pt-2">
                  {approvedComments.map((c) => (
                    <div key={c.id} className="py-3">
                      <p className="text-xs font-semibold text-stone-800">{c.authorName}</p>
                      <p className="text-sm text-stone-600 mt-1">{c.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Editorial Margin Rail (4 cols) */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            {/* Live Radio Quick Box */}
            <div className="bg-[#0C3B24] text-white p-5 space-y-3">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-emerald-200">
                <span>Ouça enquanto lê</span>
                <Radio className="w-4 h-4 text-emerald-300" />
              </div>
              <p className="font-editorial text-lg font-bold leading-snug">
                {radio.settings.stationName}
              </p>
              <p className="text-xs text-emerald-100/80">
                {radio.settings.currentProgram || 'Programação Ao Vivo'}
              </p>
              <button
                type="button"
                onClick={radio.toggle}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#C2410C] hover:bg-[#EA580C] text-white text-xs font-semibold transition-colors"
              >
                {radio.status === 'ao_vivo' || radio.status === 'conectando' ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                {radio.status === 'ao_vivo' ? 'Pausar Rádio' : 'Ouvir Rádio Ao Vivo'}
              </button>
            </div>

            {/* Related News Rail */}
            {relatedStories.length > 0 && (
              <div className="bg-white border border-stone-200 p-5 space-y-3">
                <h2 className="font-editorial text-lg font-bold border-b-2 border-[#111412] pb-2">
                  Mais da Redação
                </h2>
                <div className="divide-y divide-stone-200">
                  {relatedStories.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => {
                        if (onOpenArticle) {
                          onOpenArticle(rel);
                        } else {
                          window.location.href = `/noticia/${rel.slug}`;
                        }
                      }}
                      className="w-full text-left py-3 first:pt-1 last:pb-0 group space-y-1"
                    >
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#146C3E]">
                        {rel.category}
                      </span>
                      <p className="text-sm font-semibold text-[#111412] group-hover:text-[#146C3E] leading-snug">
                        {rel.title}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </article>
    </>
  );
};
