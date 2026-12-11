import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CloudSun,
  ExternalLink,
  Pause,
  Play,
  Radio,
  Search,
  Tv,
  X,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { useRadio } from '../../context/RadioContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { PWAInstallButton } from '../../components/PWAInstallControls';
import { FounderHomeSection } from '../../components/FounderSpotlight';
import type { NewsArticle, VideoItem } from '../../types/portal';

interface HomePageProps {
  onNavigate: (path: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
}

interface WeatherData {
  city: string;
  temperature: number;
  humidity: number | null;
  windSpeed: number;
  maxTemp: number;
  minTemp: number;
}

function estimateReadMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
}

function extractYoutubeId(v?: { youtubeId?: string; youtubeUrl?: string } | null): string | null {
  if (!v) return null;
  if (v.youtubeId) return v.youtubeId;
  if (!v.youtubeUrl) return null;
  const match = v.youtubeUrl.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onOpenArticle }) => {
  const { state, trackEvent } = usePortal();
  const radio = useRadio();
  const { isInstalled: isPwaStandalone } = usePWAInstall();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [youtubeFeed, setYoutubeFeed] = useState<VideoItem[]>([]);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [playingInline, setPlayingInline] = useState(false);

  useEffect(() => {
    fetch('/api/weather')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.temperature === 'number') setWeather(data);
      })
      .catch(() => {});

    fetch('/api/youtube/videos')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.videos && Array.isArray(data.videos)) {
          const mapped: VideoItem[] = data.videos.map((v: any) => ({
            id: `yt-${v.youtubeId}`,
            title: v.title,
            description: v.description || '',
            youtubeId: v.youtubeId,
            youtubeUrl: v.youtubeUrl,
            thumbnailUrl: v.thumbnailUrl,
            category: 'recentes',
            featured: false,
            isLive: false,
            views: 0,
            status: 'published',
            createdAt: v.publishedAt || new Date().toISOString(),
          }));
          setYoutubeFeed(mapped);
        }
      })
      .catch(() => {});
  }, []);

  const publishedNews = useMemo(
    () => state.news.filter((n) => n.status === 'published'),
    [state.news]
  );

  const leadStory = publishedNews.find((n) => n.featured) || publishedNews[0];
  const breakingStory = publishedNews.find((n) => n.breaking) || leadStory;

  const remainingNews = publishedNews.filter((n) => n.id !== leadStory?.id);
  const leftColumnStories = remainingNews.slice(0, 2);
  const leadRelatedLinks = remainingNews.slice(2, 4);

  const rankedMostRead = useMemo(() => {
    const sorted = [...publishedNews].sort((a, b) => (b.views || 0) - (a.views || 0));
    return sorted.slice(0, 5);
  }, [publishedNews]);

  const combinedVideos = useMemo(() => {
    const manual = state.videos.filter((v) => v.status === 'published');
    return [...manual, ...youtubeFeed];
  }, [state.videos, youtubeFeed]);

  const featuredVideo = activeVideo || combinedVideos[0] || null;
  const playlistVideos = combinedVideos.slice(0, 5);

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return publishedNews.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.summary.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
    );
  }, [publishedNews, searchTerm]);

  const activeBanners = state.banners.filter((b) => b.active);
  const topBanner = activeBanners.find((b) => b.slot === 'topo');
  const midBanner = activeBanners.find((b) => b.slot === 'meio');
  const sponsors = state.advertisements.filter(
    (a) => a.status === 'active' && a.placement === 'patrocinador'
  );

  const deskLocal = publishedNews.filter((n) =>
    ['iracema', 'agricultura'].includes(n.category.toLowerCase())
  );
  const deskPoliticsState = publishedNews.filter((n) =>
    ['política', 'politica', 'ceará', 'ceara', 'polícia', 'policia', 'brasil'].includes(
      n.category.toLowerCase()
    )
  );
  const deskSociety = publishedNews.filter((n) =>
    ['saúde', 'saude', 'educação', 'educacao', 'esportes', 'cultura'].includes(
      n.category.toLowerCase()
    )
  );

  const pickDesk = (primary: NewsArticle[], fallbackOffset: number) => {
    const list = [...primary];
    for (const item of publishedNews) {
      if (list.length >= 3) break;
      if (!list.some((x) => x.id === item.id)) {
        list.push(item);
      }
    }
    return list.length > 0 ? list.slice(0, 3) : publishedNews.slice(fallbackOffset, fallbackOffset + 3);
  };

  const iracemaDesk = pickDesk(deskLocal, 0);
  const stateDesk = pickDesk(deskPoliticsState, 3);
  const societyDesk = pickDesk(deskSociety, 6);

  const formatDate = (iso?: string) => {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const todayEdition = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-12">
      {/* 1. Masthead Edition & Weather Telemetry Strip */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-6 pt-5 space-y-4">
        <div className="border-b border-stone-300/80 pb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-bold uppercase tracking-widest text-[#0C3B24]">
              {state.settings.slogan || 'UM CANAL A SERVIÇO DO POVO!'}
            </span>
            <span aria-hidden="true" className="text-stone-300">
              /
            </span>
            <span className="capitalize">Iracema — CE · {todayEdition}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            {weather && (
              <div className="inline-flex items-center gap-2 text-stone-700 font-mono-tabular">
                <CloudSun className="w-4 h-4 text-[#146C3E]" />
                <span className="font-semibold text-[#111412]">{weather.temperature}°C</span>
                <span className="text-stone-400 hidden sm:inline">
                  Máx {weather.maxTemp}° · Mín {weather.minTemp}°
                </span>
              </div>
            )}
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => onNavigate('/anuncie')}
              className="text-xs font-semibold text-[#C2410C] hover:underline whitespace-nowrap"
            >
              Anuncie no Portal
            </button>
          </div>
        </div>

        {/* Plantão Urgente / Breaking News Strip */}
        {breakingStory && (
          <div className="bg-white border border-stone-200 px-3.5 py-2.5 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => onOpenArticle(breakingStory)}
              className="flex items-center gap-3 min-w-0 text-left group"
            >
              <span className="bg-[#C2410C] text-white text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 shrink-0">
                Urgente
              </span>
              <span className="text-xs sm:text-sm font-semibold text-[#111412] group-hover:text-[#146C3E] truncate transition-colors">
                {breakingStory.title}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenArticle(breakingStory)}
              className="text-xs font-semibold text-[#0C3B24] hover:underline whitespace-nowrap shrink-0 hidden sm:inline-flex items-center gap-1"
            >
              Ler agora
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Top Advertising Banner (only if real active banner configured) */}
        {topBanner && (
          <a
            href={topBanner.targetUrl || '#'}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('banner_click', '/', topBanner.id)}
            className="block border border-stone-200 bg-white overflow-hidden"
          >
            {topBanner.imageUrl ? (
              <img
                src={topBanner.imageUrl}
                alt={topBanner.title}
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full max-h-28 object-cover"
              />
            ) : (
              <div className="py-3.5 px-6 text-center text-sm font-medium text-stone-700">
                {topBanner.title} — {topBanner.advertiser}
              </div>
            )}
          </a>
        )}
      </section>

      {/* 2. Broadsheet 12-Column Asymmetric Front Page */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-[1320px] mx-auto px-4 md:px-6"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-0 lg:divide-x lg:divide-stone-200 border-b border-stone-200 pb-10">
          {/* Left Column (3 cols): Secondary Photo Dispatches */}
          <div className="lg:col-span-3 lg:pr-7 flex flex-col divide-y divide-stone-200 order-2 lg:order-1 min-w-0">
            {leftColumnStories.map((story, idx) => (
              <article
                key={story.id}
                onClick={() => onOpenArticle(story)}
                className={`editorial-story-link cursor-pointer flex flex-col gap-2.5 ${
                  idx === 0 ? 'pb-6' : 'pt-6'
                }`}
              >
                {story.coverImageUrl && (
                  <div className="editorial-photo-wrap aspect-[16/10] bg-stone-100 overflow-hidden">
                    <img
                      src={story.coverImageUrl}
                      alt={story.title}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  <span className="text-[#146C3E]">{story.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDate(story.publishedAt || story.createdAt)}</span>
                </div>
                <h2 className="editorial-headline font-editorial text-xl font-bold leading-snug text-[#111412] text-balance">
                  {story.title}
                </h2>
                <p className="text-xs text-stone-600 leading-relaxed line-clamp-3">
                  {story.summary}
                </p>
              </article>
            ))}
          </div>

          {/* Center Lead Stage (6 cols): Dominant Broadsheet Headline + Documentary Photo */}
          <div className="lg:col-span-6 lg:px-8 order-1 lg:order-2 min-w-0">
            {leadStory ? (
              <article className="editorial-story-link flex flex-col gap-4">
                <div
                  onClick={() => onOpenArticle(leadStory)}
                  className="cursor-pointer space-y-3"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span className="font-bold uppercase tracking-widest text-[#C2410C]">
                      {leadStory.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDate(leadStory.publishedAt || leadStory.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {estimateReadMinutes(leadStory.content)} min de leitura
                    </span>
                  </div>

                  <h1 className="editorial-headline font-editorial text-[28px] sm:text-4xl lg:text-[42px] font-extrabold leading-[1.09] tracking-tight text-[#111412] text-balance break-words">
                    {leadStory.title}
                  </h1>

                  <p className="text-base sm:text-lg text-stone-600 leading-relaxed">
                    {leadStory.summary}
                  </p>
                </div>

                {leadStory.coverImageUrl && (
                  <figure
                    onClick={() => onOpenArticle(leadStory)}
                    className="cursor-pointer space-y-2"
                  >
                    <div className="editorial-photo-wrap aspect-[16/9] bg-stone-100 overflow-hidden">
                      <img
                        src={leadStory.coverImageUrl}
                        alt={leadStory.coverCaption || leadStory.title}
                        fetchPriority="high"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    {(leadStory.coverCaption || leadStory.coverCredit) && (
                      <figcaption className="text-[11px] font-editorial italic text-stone-500">
                        {leadStory.coverCaption}
                        {leadStory.coverCredit ? ` — Foto: ${leadStory.coverCredit}` : ''}
                      </figcaption>
                    )}
                  </figure>
                )}

                <div className="flex items-center justify-between text-xs text-stone-500 pt-1">
                  <span>{leadStory.author}</span>
                  <button
                    type="button"
                    onClick={() => onOpenArticle(leadStory)}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#0C3B24] hover:underline"
                  >
                    Ler reportagem completa
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* BBC / Folha Related Links directly below main lead */}
                {leadRelatedLinks.length > 0 && (
                  <div className="pt-4 mt-1 border-t border-stone-200 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-stone-400">
                      Leia também na edição
                    </p>
                    <ul className="space-y-2">
                      {leadRelatedLinks.map((rel) => (
                        <li key={rel.id}>
                          <button
                            type="button"
                            onClick={() => onOpenArticle(rel)}
                            className="text-left text-sm font-semibold text-[#111412] hover:text-[#146C3E] inline-flex items-start gap-2 transition-colors"
                          >
                            <span className="text-[#C2410C] font-bold mt-0.5" aria-hidden="true">
                              ›
                            </span>
                            <span>{rel.title}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            ) : (
              <div className="py-12 text-center text-sm text-stone-500">
                Nenhuma manchete publicada ainda.
              </div>
            )}
          </div>

          {/* Right Column (3 cols): Ranked "Mais Lidas" + Live Web Radio Desk */}
          <aside className="lg:col-span-3 lg:pl-7 flex flex-col justify-between gap-7 order-3 min-w-0">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b-2 border-[#111412] pb-2">
                <h2 className="font-editorial text-lg font-bold text-[#111412]">
                  Mais Lidas & Últimas
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('/noticias')}
                  className="text-[11px] font-semibold uppercase tracking-wider text-[#146C3E] hover:underline"
                >
                  Arquivo
                </button>
              </div>

              <ol className="divide-y divide-stone-200">
                {rankedMostRead.map((item, idx) => (
                  <li key={item.id} className="py-3.5 first:pt-2 last:pb-0">
                    <button
                      type="button"
                      onClick={() => onOpenArticle(item)}
                      className="group w-full text-left flex items-start gap-3"
                    >
                      <span className="font-mono-tabular text-lg font-semibold text-[#C2410C] leading-none pt-0.5 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                          {item.category}
                        </span>
                        <p className="text-sm font-semibold text-[#111412] group-hover:text-[#146C3E] leading-snug transition-colors line-clamp-2">
                          {item.title}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ol>
            </div>

            {/* Live Web Radio Studio Module */}
            <div className="bg-[#0C3B24] text-white p-5 space-y-4">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-emerald-200">
                <span>Rádio Web 24h</span>
                <Radio className="w-4 h-4 text-emerald-300" />
              </div>
              <div>
                <h3 className="font-editorial text-xl font-bold leading-snug">
                  {radio.settings.currentProgram || 'Jornalismo & Informação Regional'}
                </h3>
                <p className="text-xs text-emerald-100/80 mt-1">
                  {radio.settings.currentHost || 'Repórter Francisco Filho'}
                </p>
              </div>
              <div className="flex items-center gap-3 pt-1">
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
                  {radio.status === 'ao_vivo' ? 'Pausar Ao Vivo' : 'Ouvir Ao Vivo'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/web-radio')}
                  className="text-xs font-medium text-emerald-100 hover:text-white hover:underline"
                >
                  Grade
                </button>
              </div>
            </div>
          </aside>
        </div>
      </motion.section>

      {/* 3. Instant Front-Page Search & Editorial Filter */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-6 space-y-5">
        <div className="bg-white border border-stone-200 p-4 sm:p-5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#146C3E]">
              Acervo Jornalístico Regional
            </p>
            <h2 className="font-editorial text-lg font-bold text-[#111412]">
              Pesquise reportagens de Iracema, Ceará e Vale do Jaguaribe
            </h2>
          </div>

          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar assunto, bairro, política, agro..."
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-[#FAF9F6] border border-stone-200 focus:outline-none focus:border-[#0C3B24]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Limpar pesquisa"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {searchTerm.trim().length > 0 && (
          <div className="bg-white border border-stone-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-2">
              <p className="text-xs font-semibold text-stone-600">
                {searchResults.length} resultado(s) para “{searchTerm}”
              </p>
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="text-xs font-semibold text-[#C2410C] hover:underline"
              >
                Fechar busca
              </button>
            </div>
            {searchResults.length === 0 ? (
              <p className="text-sm text-stone-500 py-4">
                Nenhuma reportagem encontrada com esse termo. Tente palavras como “Serra”, “Iracema”, “Saúde” ou “Ceará”.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {searchResults.map((resArticle) => (
                  <button
                    key={resArticle.id}
                    type="button"
                    onClick={() => onOpenArticle(resArticle)}
                    className="text-left group space-y-1.5 pb-3 border-b border-stone-100"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#146C3E]">
                      {resArticle.category} · {formatDate(resArticle.publishedAt || resArticle.createdAt)}
                    </span>
                    <h3 className="font-editorial text-base font-bold text-[#111412] group-hover:text-[#146C3E]">
                      {resArticle.title}
                    </h3>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4. Dark Cinema Band — Web TV @FolhaSerranaTV (Real YouTube Feed) */}
      <section className="bg-[#101713] text-white py-12 border-t border-b border-emerald-950 cv-auto">
        <div className="max-w-[1320px] mx-auto px-4 md:px-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/15 pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
                Web TV Folha Serrana · Canal Oficial @FolhaSerranaTV
              </p>
              <h2 className="font-editorial text-2xl sm:text-3xl font-bold mt-1">
                Reportagens em Vídeo, Entrevistas & Ao Vivo
              </h2>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <button
                type="button"
                onClick={() => onNavigate('/web-tv')}
                className="font-semibold text-emerald-300 hover:text-white inline-flex items-center gap-1"
              >
                Abrir Estúdio Completo
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <a
                href="https://www.youtube.com/@FolhaSerranaTV"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-[#C2410C] hover:bg-[#EA580C] text-white font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Tv className="w-3.5 h-3.5" />
                Inscrever-se no YouTube
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Video Stage (7 cols) */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-3">
              {(() => {
                const ytId = extractYoutubeId(featuredVideo);
                if (playingInline && ytId) {
                  return (
                    <div className="aspect-video bg-black border border-white/10">
                      <iframe
                        src={`https://www.youtube.com/embed/${ytId}?autoplay=1`}
                        title={featuredVideo?.title || 'Folha Serrana TV'}
                        allowFullScreen
                        className="w-full h-full"
                      />
                    </div>
                  );
                }

                const thumb =
                  featuredVideo?.thumbnailUrl ||
                  (ytId
                    ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`
                    : '/src/assets/images/studio_webtv_radio_1797002068116.jpg');

                return (
                  <div
                    onClick={() => {
                      if (ytId) {
                        setPlayingInline(true);
                        trackEvent('tv_view', '/', featuredVideo?.id);
                      } else {
                        onNavigate('/web-tv');
                      }
                    }}
                    className="group cursor-pointer relative aspect-video bg-black overflow-hidden border border-white/15"
                  >
                    <img
                      src={thumb}
                      alt={featuredVideo?.title || 'Estúdio Web TV Folha Serrana'}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-16 h-16 rounded-full bg-[#C2410C] group-hover:bg-[#EA580C] text-white flex items-center justify-center shadow-xl transition-transform group-hover:scale-105">
                        <Play className="w-7 h-7 ml-1" />
                      </div>
                    </div>
                    <div className="absolute bottom-0 inset-x-0 p-5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                        {featuredVideo ? 'Reproduzir agora' : 'Estúdio Folha Serrana TV'}
                      </span>
                      <h3 className="font-editorial text-xl sm:text-2xl font-bold text-white mt-1 leading-snug">
                        {featuredVideo?.title ||
                          'Acompanhe entrevistas, boletins e transmissões ao vivo de Iracema e região'}
                      </h3>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Right Playlist Rail (5 cols) */}
            <div className="lg:col-span-5 flex flex-col justify-between divide-y divide-white/10">
              {playlistVideos.length > 0 ? (
                playlistVideos.map((vid, idx) => {
                  const active = featuredVideo?.id === vid.id;
                  const yt = extractYoutubeId(vid);
                  const thumb =
                    vid.thumbnailUrl ||
                    (yt
                      ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`
                      : '/src/assets/images/studio_webtv_radio_1797002068116.jpg');
                  return (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => {
                        setActiveVideo(vid);
                        setPlayingInline(true);
                        trackEvent('tv_view', '/', vid.id);
                      }}
                      className={`w-full text-left py-3 first:pt-0 flex items-center gap-3.5 group transition-colors ${
                        active ? 'bg-white/5 px-2' : 'hover:bg-white/5 px-2'
                      }`}
                    >
                      <span className="font-mono-tabular text-xs font-semibold text-emerald-300 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="w-24 aspect-video bg-black shrink-0 overflow-hidden relative">
                        <img
                          src={thumb}
                          alt={vid.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white group-hover:text-emerald-300 line-clamp-2 leading-snug">
                          {vid.title}
                        </p>
                        <span className="text-[11px] text-white/55">
                          {formatDate(vid.createdAt)}
                        </span>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="py-8 space-y-3 text-sm text-white/75">
                  <p>
                    Conectado ao canal oficial <strong className="text-white">@FolhaSerranaTV</strong> no YouTube.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('/web-tv')}
                    className="px-4 py-2 bg-white text-[#101713] text-xs font-semibold"
                  >
                    Ver galeria de vídeos
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Three Color-Coded Thematic Portal Desks (G1 / UOL style) */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-6 cv-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 lg:gap-0 lg:divide-x lg:divide-stone-200">
          {[
            {
              title: 'Iracema & Campo',
              accentBorder: 'border-[#0C3B24]',
              accentText: 'text-[#0C3B24]',
              linkPath: '/iracema',
              linkLabel: 'Ver Iracema',
              stories: iracemaDesk,
            },
            {
              title: 'Política, Ceará & Segurança',
              accentBorder: 'border-[#C2410C]',
              accentText: 'text-[#C2410C]',
              linkPath: '/politica',
              linkLabel: 'Ver Política & Estado',
              stories: stateDesk,
            },
            {
              title: 'Saúde, Educação & Cultura',
              accentBorder: 'border-[#1D4ED8]',
              accentText: 'text-[#1D4ED8]',
              linkPath: '/cultura',
              linkLabel: 'Ver Sociedade',
              stories: societyDesk,
            },
          ].map((desk, colIdx) => {
            const lead = desk.stories[0];
            const rest = desk.stories.slice(1, 3);
            return (
              <div
                key={desk.title}
                className={`border-t-2 ${desk.accentBorder} pt-4 ${
                  colIdx === 0 ? 'lg:pr-7' : colIdx === 1 ? 'lg:px-7' : 'lg:pl-7'
                } space-y-5`}
              >
                <div className="flex items-center justify-between">
                  <h2 className={`font-editorial text-xl font-bold ${desk.accentText}`}>
                    {desk.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate(desk.linkPath)}
                    className="text-xs font-semibold text-stone-500 hover:text-[#111412]"
                  >
                    {desk.linkLabel} →
                  </button>
                </div>

                {lead && (
                  <article
                    onClick={() => onOpenArticle(lead)}
                    className="editorial-story-link cursor-pointer space-y-2.5 pb-4 border-b border-stone-200"
                  >
                    {lead.coverImageUrl && (
                      <div className="editorial-photo-wrap aspect-[16/10] bg-stone-100 overflow-hidden">
                        <img
                          src={lead.coverImageUrl}
                          alt={lead.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <span className={`block text-[11px] font-bold uppercase tracking-wider ${desk.accentText}`}>
                      {lead.category}
                    </span>
                    <h3 className="editorial-headline font-editorial text-lg font-bold leading-snug text-[#111412]">
                      {lead.title}
                    </h3>
                    <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
                      {lead.summary}
                    </p>
                  </article>
                )}

                <div className="divide-y divide-stone-200">
                  {rest.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenArticle(item)}
                      className="w-full text-left py-3 first:pt-0 group space-y-1"
                    >
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                        {item.category} · {formatDate(item.publishedAt || item.createdAt)}
                      </span>
                      <p className="text-sm font-semibold text-[#111412] group-hover:text-[#146C3E] leading-snug transition-colors">
                        {item.title}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Mid Banner (only if configured) */}
      {midBanner && (
        <section className="max-w-[1320px] mx-auto px-4 md:px-6">
          <a
            href={midBanner.targetUrl || '#'}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('banner_click', '/', midBanner.id)}
            className="block border border-stone-200 bg-white overflow-hidden"
          >
            {midBanner.imageUrl ? (
              <img
                src={midBanner.imageUrl}
                alt={midBanner.title}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full max-h-36 object-cover"
              />
            ) : (
              <div className="p-4 text-center text-sm font-medium text-stone-700">
                {midBanner.title}
              </div>
            )}
          </a>
        </section>
      )}

      {/* 6. Magazine Spread: Turismo, Gastronomia, Guia Comercial & Empregos */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-6 border-t border-stone-200 pt-10 cv-auto">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#146C3E]">
              Cidade, Economia & Utilidade Pública
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#111412]">
              Guia da Região & Serviços ao Cidadão
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/servicos-publicos')}
            className="text-xs font-semibold text-[#0C3B24] hover:underline"
          >
            Telefones de emergência e serviços públicos →
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Visual Magazine Feature: Serra dos Bastiões & Gastronomia */}
          <div className="lg:col-span-6 bg-white border border-stone-200 flex flex-col">
            <div
              onClick={() => onNavigate('/turismo')}
              className="cursor-pointer relative aspect-[16/10] overflow-hidden bg-stone-100"
            >
              <img
                src="/src/assets/images/turismo_acude_serra_1797002066531.jpg"
                alt="Açude e Serra dos Bastiões em Iracema-CE"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-500"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#146C3E]">
                  Roteiros & Culinária do Sertão
                </span>
                <h3 className="font-editorial text-2xl font-bold text-[#111412]">
                  Turismo na Serra dos Bastiões, Açudes, Pousadas e Cardápios Digitais
                </h3>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Conheça os atrativos naturais de Iracema, reserve pousadas e peça pratos típicos regionais diretamente pelo WhatsApp dos restaurantes parceiros.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-stone-200 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => onNavigate('/turismo')}
                  className="text-[#0C3B24] hover:underline"
                >
                  Explorar Turismo →
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/restaurantes')}
                  className="text-[#C2410C] hover:underline"
                >
                  Restaurantes & Cardápios →
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/pousadas')}
                  className="text-stone-700 hover:underline"
                >
                  Pousadas →
                </button>
              </div>
            </div>
          </div>

          {/* Right Directory List: Guia Comercial, Empregos, Currículo IA, Classificados */}
          <div className="lg:col-span-6 bg-white border border-stone-200 p-6 flex flex-col justify-between divide-y divide-stone-200">
            {[
              {
                kicker: 'Comércio & Serviços',
                title: 'Guia Comercial de Iracema & Vale do Jaguaribe',
                desc:
                  state.companies.length > 0
                    ? `${state.companies.length} empresas ativas divididas em 20 categorias comerciais com contato direto.`
                    : 'Encontre lojas, farmácias, oficinas, clínicas e prestadores de serviços da região.',
                cta: 'Acessar Guia',
                path: '/guia-comercial',
              },
              {
                kicker: 'Trabalho & Renda',
                title: 'Gerador de Currículo Gratuito em PDF com IA',
                desc: 'Organize suas experiências profissionais em segundos com ajuda de IA e baixe o currículo pronto em PDF sem pagar nada.',
                cta: 'Criar Currículo',
                path: '/curriculo',
              },
              {
                kicker: 'Oportunidades Locais',
                title: 'Banco de Vagas de Emprego & Classificados',
                desc: 'Confira vagas abertas no comércio e serviços regionais, imóveis, veículos e oportunidades locais.',
                cta: 'Ver Vagas',
                path: '/empregos',
              },
              {
                kicker: 'Utilidade Pública · Emergências 192 / 190 / 193',
                title: 'Serviços Públicos, Saúde & Plantão da Redação',
                desc: 'Telefones úteis, unidades de atendimento e canal direto de pautas pelo WhatsApp (88) 9 8822-2140.',
                cta: 'Consultar Telefones',
                path: '/servicos-publicos',
              },
            ].map((row, i) => (
              <div
                key={row.path}
                className={`${i === 0 ? 'pb-4' : 'py-4'} last:pb-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4`}
              >
                <div className="space-y-1 min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#146C3E]">
                    {row.kicker}
                  </span>
                  <h3 className="font-editorial text-lg font-bold text-[#111412] leading-snug">
                    {row.title}
                  </h3>
                  <p className="text-xs text-stone-600 leading-relaxed">{row.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(row.path)}
                  className="px-3.5 py-2 border border-stone-300 hover:border-[#0C3B24] hover:bg-[#0C3B24] hover:text-white text-xs font-semibold text-[#111412] whitespace-nowrap shrink-0 transition-colors"
                >
                  {row.cta}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Institutional Commercial & Sponsors Callout */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-6 cv-auto">
        <div className="bg-white border-t-2 border-b border-stone-200 border-t-[#0C3B24] py-8 px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#C2410C]">
              Departamento Comercial & Patrocinadores
            </p>
            <h2 className="font-editorial text-2xl font-bold text-[#111412]">
              Anuncie sua marca no portal, na Rádio Web e na Web TV Folha Serrana
            </h2>
            <p className="text-sm text-stone-600">
              {sponsors.length > 0
                ? `${sponsors.length} empresas patrocinadoras ativas conectadas ao público de Iracema e Vale do Jaguaribe.`
                : 'Planos comerciais completos com página própria no Guia Comercial, banners editoriais e inserções na Rádio Web.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/anuncie')}
            className="px-5 py-3 bg-[#C2410C] hover:bg-[#EA580C] text-white text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors"
          >
            Conhecer Planos Comerciais
          </button>
        </div>
      </section>

      {/* 7B. Founder & Responsible Reporter Editorial Bio Section */}
      <FounderHomeSection onNavigate={onNavigate} />

      {/* 8. Continuous App Feed in Standalone PWA Mode (Zero Pagination) */}
      {isPwaStandalone && publishedNews.length > 0 && (
        <section className="max-w-[1320px] mx-auto px-4 md:px-6 border-t border-stone-200 pt-8 space-y-5">
          <div className="flex items-center justify-between border-b border-stone-200 pb-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#146C3E]">
                Leitura Contínua do Aplicativo
              </p>
              <h2 className="font-editorial text-2xl font-bold text-[#111412]">
                Todas as Matérias em Fluxo Único
              </h2>
            </div>
            <span className="text-xs font-mono-tabular text-stone-500">
              {publishedNews.length} reportagens
            </span>
          </div>

          <div className="divide-y divide-stone-200 bg-white border border-stone-200 px-4 sm:px-6">
            {publishedNews.map((item) => (
              <article
                key={`pwa-stream-${item.id}`}
                onClick={() => onOpenArticle(item)}
                className="editorial-story-link cursor-pointer py-5 flex items-start gap-4"
              >
                {item.coverImageUrl && (
                  <img
                    src={item.coverImageUrl}
                    alt={item.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-24 h-20 sm:w-32 sm:h-24 object-cover bg-stone-100 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#146C3E]">
                    {item.category} · {formatDate(item.publishedAt || item.createdAt)}
                  </span>
                  <h3 className="editorial-headline font-editorial text-base sm:text-lg font-bold text-[#111412] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-stone-600 line-clamp-2 hidden sm:block">
                    {item.summary}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
