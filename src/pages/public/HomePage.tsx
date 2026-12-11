import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  Clock,
  CloudSun,
  ExternalLink,
  MapPin,
  MessageCircle,
  Pause,
  Phone,
  Play,
  Radio,
  Search,
  Star,
  Sun,
  Tv,
  X,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { useRadio } from '../../context/RadioContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { PWAInstallButton } from '../../components/PWAInstallControls';
import { FounderHomeSection } from '../../components/FounderSpotlight';
import { ZODIAC_SIGNS, type ZodiacSign } from '../../data/horoscopeData';
import { DEFAULT_VIDEOS } from '../../data/seedCatalog';
import { CompanyLocationMap } from '../../components/CompanyLocationMap';
import type { Company, NewsArticle, VideoItem } from '../../types/portal';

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
  const [weather, setWeather] = useState<WeatherData | null>({
    city: 'Iracema — CE',
    temperature: 31,
    humidity: 65,
    windSpeed: 14,
    maxTemp: 34,
    minTemp: 24,
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [youtubeFeed, setYoutubeFeed] = useState<VideoItem[]>([]);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [playingInline, setPlayingInline] = useState(false);
  const [guideCategoryFilter, setGuideCategoryFilter] = useState<string>('Todos');
  const [selectedHomeCompany, setSelectedHomeCompany] = useState<Company | null>(null);
  const [selectedHomeSign, setSelectedHomeSign] = useState<ZodiacSign | null>(null);
  const [iracemaTime, setIracemaTime] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      try {
        setIracemaTime(
          new Date().toLocaleTimeString('pt-BR', {
            timeZone: 'America/Fortaleza',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      } catch {
        setIracemaTime(new Date().toLocaleTimeString('pt-BR'));
      }
    };
    updateTime();
    const t = setInterval(updateTime, 1000);
    return () => clearInterval(t);
  }, []);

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
    const published = state.videos.filter((v) => v.status === 'published');
    const customVideos = published.filter((v) => !v.id?.startsWith('vid-default-'));
    const fallbackDefaults = published.length > 0 ? published : DEFAULT_VIDEOS;
    const merged =
      youtubeFeed.length > 0
        ? [...customVideos, ...youtubeFeed]
        : fallbackDefaults;
    const seenIds = new Set<string>();
    const seenYtIds = new Set<string>();
    return merged.filter((v) => {
      const key = v.id || v.youtubeId;
      if (key && seenIds.has(key)) return false;
      if (v.youtubeId && seenYtIds.has(v.youtubeId)) return false;
      if (key) seenIds.add(key);
      if (v.youtubeId) seenYtIds.add(v.youtubeId);
      return true;
    });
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

  const activeAdvertisers = useMemo(() => {
    return [...state.companies]
      .filter((c) => c.status === 'active')
      .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }, [state.companies]);

  const guideCategories = useMemo(() => {
    const cats = Array.from(new Set(activeAdvertisers.map((c) => c.category).filter(Boolean)));
    return ['Todos', ...cats];
  }, [activeAdvertisers]);

  const visibleAdvertisers = useMemo(() => {
    const filtered =
      guideCategoryFilter === 'Todos'
        ? activeAdvertisers
        : activeAdvertisers.filter((c) => c.category === guideCategoryFilter);
    return filtered.slice(0, 8);
  }, [activeAdvertisers, guideCategoryFilter]);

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
        <div className="border-b border-stone-300 pb-3 flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-[#1A1A1A]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-bold uppercase tracking-widest text-[#006a4f]">
              {state.settings.slogan || 'UM CANAL A SERVIÇO DO POVO!'}
            </span>
            <span aria-hidden="true" className="text-zinc-500">
              /
            </span>
            <span className="capitalize text-zinc-800">Iracema, Vale do Jaguaribe e Ceará · {todayEdition}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            {iracemaTime && (
              <div className="inline-flex items-center gap-1.5 text-[#1A1A1A] font-mono-tabular">
                <Clock className="w-4 h-4 text-[#ff5200]" />
                <span className="font-bold text-[#111111]">{iracemaTime}</span>
                <span className="text-zinc-500 text-[11px] hidden md:inline">Iracema/CE (BRT)</span>
              </div>
            )}
            {weather && (
              <div className="inline-flex items-center gap-2 text-[#1A1A1A] font-mono-tabular">
                <CloudSun className="w-4 h-4 text-[#006a4f]" />
                <span className="font-bold text-[#111111]">{weather.temperature}°C</span>
                <span className="text-zinc-700 font-medium hidden sm:inline">
                  Máx {weather.maxTemp}° · Mín {weather.minTemp}°
                </span>
              </div>
            )}
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => onNavigate('/anuncie')}
              className="text-xs font-semibold text-[#ff5200] hover:underline whitespace-nowrap"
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
              <span className="bg-[#ff5200] text-white text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 shrink-0">
                Urgente
              </span>
              <span className="text-xs sm:text-sm font-semibold text-[#222222] group-hover:text-[#205d39] truncate transition-colors">
                {breakingStory.title}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenArticle(breakingStory)}
              className="text-xs font-semibold text-[#006a4f] hover:underline whitespace-nowrap shrink-0 hidden sm:inline-flex items-center gap-1"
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
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                  <span className="text-[#006a4f]">{story.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDate(story.publishedAt || story.createdAt)}</span>
                </div>
                <h2 className="editorial-headline font-editorial text-xl font-bold leading-snug text-[#111111] text-balance">
                  {story.title}
                </h2>
                <p className="text-[13px] text-zinc-800 leading-relaxed line-clamp-3">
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
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-zinc-700">
                    <span className="font-bold uppercase tracking-widest text-[#ff5200]">
                      {leadStory.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDate(leadStory.publishedAt || leadStory.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {estimateReadMinutes(leadStory.content)} min de leitura
                    </span>
                  </div>

                  <h1 className="editorial-headline font-editorial text-[28px] sm:text-4xl lg:text-[42px] font-extrabold leading-[1.09] tracking-tight text-[#111111] text-balance break-words">
                    {leadStory.title}
                  </h1>

                  <p className="text-base sm:text-lg font-medium text-[#1F2937] leading-relaxed">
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
                      <figcaption className="text-xs font-editorial italic text-zinc-800">
                        {leadStory.coverCaption}
                        {leadStory.coverCredit ? ` — Foto: ${leadStory.coverCredit}` : ''}
                      </figcaption>
                    )}
                  </figure>
                )}

                <div className="flex items-center justify-between text-xs font-medium text-zinc-800 pt-1">
                  <span>{leadStory.author}</span>
                  <button
                    type="button"
                    onClick={() => onOpenArticle(leadStory)}
                    className="inline-flex items-center gap-1.5 font-bold text-[#006a4f] hover:underline"
                  >
                    Ler reportagem completa
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* BBC / Folha Related Links directly below main lead */}
                {leadRelatedLinks.length > 0 && (
                  <div className="pt-4 mt-1 border-t border-stone-200 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-[#006a4f]">
                      Leia também na edição
                    </p>
                    <ul className="space-y-2">
                      {leadRelatedLinks.map((rel) => (
                        <li key={rel.id}>
                          <button
                            type="button"
                            onClick={() => onOpenArticle(rel)}
                            className="text-left text-sm font-semibold text-[#222222] hover:text-[#205d39] inline-flex items-start gap-2 transition-colors"
                          >
                            <span className="text-[#ff5200] font-bold mt-0.5" aria-hidden="true">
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
              <div className="py-12 text-center text-sm font-medium text-zinc-800">
                Nenhuma manchete publicada ainda.
              </div>
            )}
          </div>

          {/* Right Column (3 cols): Ranked "Mais Lidas" + Live Web Radio Desk */}
          <aside className="lg:col-span-3 lg:pl-7 flex flex-col justify-between gap-7 order-3 min-w-0">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b-2 border-[#222222] pb-2">
                <h2 className="font-editorial text-lg font-bold text-[#222222]">
                  Mais Lidas & Últimas
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('/noticias')}
                  className="text-[11px] font-semibold uppercase tracking-wider text-[#205d39] hover:underline"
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
                      <span className="font-mono-tabular text-lg font-semibold text-[#ff5200] leading-none pt-0.5 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#006a4f]">
                          {item.category}
                        </span>
                        <p className="text-sm font-semibold text-[#111111] group-hover:text-[#006a4f] leading-snug transition-colors line-clamp-2">
                          {item.title}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ol>
            </div>

            {/* Live Web Radio Studio Module (#web-radio-serrana identity) */}
            <div className="bg-[#07110b] border border-[#17643a] text-white p-5 space-y-4">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-[#00df72] font-bold">
                <span>Rádio Web 24h</span>
                <Radio className="w-4 h-4 text-[#00df72]" />
              </div>
              <div>
                <h3 className="font-editorial text-xl font-bold leading-snug text-white">
                  {radio.settings.currentProgram || 'Jornalismo & Informação Regional'}
                </h3>
                <p className="text-xs text-emerald-100 font-medium mt-1">
                  {radio.settings.currentHost || 'Repórter Francisco Filho'}
                </p>
              </div>
              <div className="flex items-center gap-3 pt-1">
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

            {/* Weather & Radar Widget (Exact match to reference image with large Iracema clock) */}
            <div className="space-y-0 shadow-lg">
              <div className="bg-[#006a4f] text-white text-xs font-bold uppercase tracking-widest px-4 py-2.5 text-center flex items-center justify-center gap-2">
                <CloudSun className="w-4 h-4 text-[#ff5200]" />
                <span>Previsão do Tempo · Iracema</span>
              </div>
              <div className="bg-gradient-to-br from-[#1976d2] to-[#115293] text-white p-5 space-y-4">
                <div className="flex items-center justify-between text-xs text-blue-100 font-medium border-b border-white/20 pb-2">
                  <span className="uppercase tracking-wider font-bold">atual</span>
                  <div className="flex items-center gap-2">
                    {iracemaTime && (
                      <span className="font-mono-tabular font-bold text-white bg-black/20 px-2 py-0.5 text-sm">
                        {iracemaTime}
                      </span>
                    )}
                    <span className="font-bold tracking-tight text-white/90">clima & radar</span>
                  </div>
                </div>

                <div className="flex items-center justify-between py-1">
                  <div>
                    <h3 className="font-editorial text-lg font-bold text-white">Iracema / Bastiões</h3>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-4xl font-extrabold tracking-tighter">
                        {weather?.temperature || 32}°
                      </span>
                      <Sun className="w-8 h-8 text-yellow-300 animate-spin-slow" />
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <div className="inline-flex items-center gap-1 text-xs text-blue-100">
                      <span>◀ {weather?.windSpeed || 15} km/h</span>
                    </div>
                    <p className="text-[11px] text-blue-100 font-medium">
                      Máx {weather?.maxTemp || 35}° · Mín {weather?.minTemp || 22}°
                    </p>
                  </div>
                </div>

                <div className="border-t border-white/20 pt-3 grid grid-cols-4 gap-2 text-center">
                  {[
                    { label: 'hoje', max: weather?.maxTemp || 32, min: weather?.minTemp || 22 },
                    { label: 'amanhã', max: 33, min: 22 },
                    { label: 'domingo', max: 33, min: 22 },
                    { label: 'segunda', max: 33, min: 22 },
                  ].map((day, dIdx) => (
                    <div key={dIdx} className="space-y-1 bg-black/10 p-1.5 rounded">
                      <span className="block text-[10px] font-semibold text-blue-100 uppercase tracking-wider">
                        {day.label}
                      </span>
                      <span className="block text-sm font-bold">{day.max}°</span>
                      <span className="block text-xs text-blue-200">{day.min}°</span>
                      <Sun className="w-4 h-4 text-yellow-300 mx-auto mt-1" />
                    </div>
                  ))}
                </div>

                <div className="text-center pt-1 border-t border-white/10">
                  <span className="text-[10px] text-blue-200 tracking-wide">
                    mais infos em climaeradar.com.br
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </motion.section>

      {/* 3. Instant Front-Page Search & Editorial Filter */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-6 space-y-5">
        <div className="bg-white border border-stone-200 p-4 sm:p-5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#006a4f]">
              Acervo Jornalístico Regional
            </p>
            <h2 className="font-editorial text-lg font-bold text-[#111111]">
              Pesquise reportagens de Iracema, Ceará e Vale do Jaguaribe
            </h2>
          </div>

          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-zinc-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar assunto, bairro, política, agro..."
              className="w-full pl-10 pr-9 py-2.5 text-sm text-[#1A1A1A] bg-[#F7F7F7] border border-stone-300 focus:outline-none focus:border-[#006a4f]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Limpar pesquisa"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-700 hover:text-[#111111]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {searchTerm.trim().length > 0 && (
          <div className="bg-white border border-stone-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-2">
              <p className="text-xs font-bold text-[#1A1A1A]">
                {searchResults.length} resultado(s) para “{searchTerm}”
              </p>
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="text-xs font-semibold text-[#ff5200] hover:underline"
              >
                Fechar busca
              </button>
            </div>
            {searchResults.length === 0 ? (
              <p className="text-sm text-zinc-800 py-4">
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
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#006a4f]">
                      {resArticle.category} · {formatDate(resArticle.publishedAt || resArticle.createdAt)}
                    </span>
                    <h3 className="font-editorial text-base font-bold text-[#111111] group-hover:text-[#006a4f]">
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
      <section className="bg-[#07110b] text-white py-12 border-t border-b border-[#17643a] cv-auto">
        <div className="max-w-[1320px] mx-auto px-4 md:px-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/20 pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#00df72]">
                Web TV Folha Serrana · Canal Oficial @FolhaSerranaTV
              </p>
              <h2 className="font-editorial text-2xl sm:text-3xl font-bold mt-1 text-white">
                Reportagens em Vídeo, Entrevistas & Ao Vivo
              </h2>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <button
                type="button"
                onClick={() => onNavigate('/web-tv')}
                className="font-bold text-[#00df72] hover:text-white inline-flex items-center gap-1"
              >
                Abrir Estúdio Completo
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <a
                href="https://www.youtube.com/@FolhaSerranaTV"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-[#ff5200] hover:bg-[#e04800] text-white font-semibold inline-flex items-center gap-1.5 transition-colors"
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
                      <div className="w-16 h-16 rounded-full bg-[#ff5200] group-hover:bg-[#ff5200] text-white flex items-center justify-center shadow-xl transition-transform group-hover:scale-105">
                        <Play className="w-7 h-7 ml-1" />
                      </div>
                    </div>
                    <div className="absolute bottom-0 inset-x-0 p-5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#00df72]">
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
            <div className="lg:col-span-5 flex flex-col justify-between divide-y divide-white/15">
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
                        active ? 'bg-white/10 px-2' : 'hover:bg-white/10 px-2'
                      }`}
                    >
                      <span className="font-mono-tabular text-xs font-bold text-[#00df72] shrink-0">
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
                        <p className="text-sm font-semibold text-white group-hover:text-[#00df72] line-clamp-2 leading-snug">
                          {vid.title}
                        </p>
                        <span className="text-[11px] font-medium text-emerald-100">
                          {formatDate(vid.createdAt)}
                        </span>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="py-8 space-y-3 text-sm text-white">
                  <p>
                    Conectado ao canal oficial <strong className="text-[#00df72]">@FolhaSerranaTV</strong> no YouTube.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('/web-tv')}
                    className="px-4 py-2 bg-white text-[#07110b] text-xs font-semibold"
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
              accentBorder: 'border-[#006a4f]',
              accentText: 'text-[#006a4f]',
              linkPath: '/iracema',
              linkLabel: 'Ver Iracema',
              stories: iracemaDesk,
            },
            {
              title: 'Política, Ceará & Segurança',
              accentBorder: 'border-[#ff5200]',
              accentText: 'text-[#ff5200]',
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
                    className="text-xs font-bold text-[#006a4f] hover:underline"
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
                    <h3 className="editorial-headline font-editorial text-lg font-bold leading-snug text-[#111111]">
                      {lead.title}
                    </h3>
                    <p className="text-[13px] text-zinc-800 line-clamp-2 leading-relaxed">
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
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-700">
                        {item.category} · {formatDate(item.publishedAt || item.createdAt)}
                      </span>
                      <p className="text-sm font-semibold text-[#111111] group-hover:text-[#006a4f] leading-snug transition-colors">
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

      {/* 5B. Guia Comercial Oficial — Anunciantes em Destaque com Logo */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-6 border-t border-stone-200 pt-10 cv-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#006a4f]">
              Guia Comercial Oficial · Iracema e Região
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#111111]">
              Empresas & Anunciantes em Destaque
            </h2>
            <p className="text-sm font-medium text-[#1A1A1A] mt-1">
              Valorize o comércio local. Conheça lojas, serviços, saúde e gastronomia parceiros da Folha Serrana TV.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/guia-comercial')}
              className="px-4 py-2.5 border border-[#006a4f] text-[#006a4f] hover:bg-[#006a4f] hover:text-white text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap"
            >
              Ver Guia Completo ({activeAdvertisers.length})
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/anuncie')}
              className="px-4 py-2.5 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap"
            >
              Anunciar Empresa
            </button>
          </div>
        </div>

        {guideCategories.length > 2 && (
          <div className="flex flex-wrap items-center gap-2 mb-6">
            {guideCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setGuideCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  guideCategoryFilter === cat
                    ? 'bg-[#006a4f] border-[#006a4f] text-white'
                    : 'bg-white border-stone-300 text-[#1A1A1A] hover:border-[#006a4f]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {visibleAdvertisers.length === 0 ? (
          <div className="bg-white border border-stone-200 p-8 text-center space-y-3">
            <Building2 className="w-8 h-8 text-[#006a4f] mx-auto" />
            <p className="text-sm font-medium text-[#1A1A1A]">
              Sua marca pode ser destaque nesta vitrine do Guia Comercial de Iracema.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/anuncie')}
              className="px-4 py-2 bg-[#006a4f] text-white text-xs font-semibold hover:bg-[#205d39]"
            >
              Cadastrar minha empresa
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visibleAdvertisers.map((company) => (
              <article
                key={company.id || company.slug}
                onClick={() => setSelectedHomeCompany(company)}
                className="cursor-pointer bg-white border border-stone-200 hover:border-[#006a4f] transition-colors flex flex-col justify-between group"
              >
                <div>
                  {company.coverUrl ? (
                    <div className="relative h-32 bg-stone-100 overflow-hidden border-b border-stone-200">
                      <img
                        src={company.coverUrl}
                        alt={company.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                      {company.featured && (
                        <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 bg-[#ff5200] text-white text-[10px] font-bold uppercase tracking-wider shadow-sm">
                          <Star className="w-3 h-3 fill-white" />
                          Destaque
                        </span>
                      )}
                    </div>
                  ) : null}

                  <div className="p-4 space-y-3">
                    <div className="flex items-center gap-3.5">
                      <div className="w-16 h-16 rounded-xl bg-white border border-stone-200 p-2 flex items-center justify-center shrink-0 shadow-xs">
                        {company.logoUrl ? (
                          <img
                            src={company.logoUrl}
                            alt={`Logo ${company.name}`}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <span className="font-editorial text-xl font-bold text-[#006a4f]">
                            {company.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-[#006a4f] truncate">
                          {company.category}
                        </span>
                        <h3 className="font-editorial text-base font-bold text-[#111111] group-hover:text-[#006a4f] leading-snug line-clamp-2 transition-colors">
                          {company.name}
                        </h3>
                      </div>
                    </div>

                    {company.description && (
                      <p className="text-[13px] text-[#1A1A1A] leading-relaxed line-clamp-2">
                        {company.description}
                      </p>
                    )}

                    <div className="space-y-1 text-xs text-zinc-700 font-medium">
                      {company.address && (
                        <p className="flex items-start gap-1.5 line-clamp-1">
                          <MapPin className="w-3.5 h-3.5 text-[#006a4f] shrink-0 mt-0.5" />
                          <span className="truncate">{company.address}</span>
                        </p>
                      )}
                      {company.hours && (
                        <p className="flex items-start gap-1.5 line-clamp-1">
                          <Clock className="w-3.5 h-3.5 text-[#ff5200] shrink-0 mt-0.5" />
                          <span className="truncate">{company.hours}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-stone-200 bg-stone-50/70 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#006a4f] group-hover:underline">
                    Ver detalhes →
                  </span>
                  {company.whatsapp && (
                    <a
                      href={`https://wa.me/${company.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                        `Olá ${company.name}, vi sua empresa em destaque no Guia Comercial da Folha Serrana TV!`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        e.stopPropagation();
                        trackEvent('banner_click', '/', company.id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#006a4f] hover:bg-[#205d39] text-white text-[11px] font-semibold transition-colors"
                    >
                      <MessageCircle className="w-3 h-3" />
                      WhatsApp
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 5C. Horóscopo do Dia — Astrologia & Previsões na Home */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-6 border-t border-stone-200 pt-10 cv-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#006a4f]">
              Astrologia & Previsões Diárias
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#111111]">
              Horóscopo do Dia · Escolha seu Signo
            </h2>
            <p className="text-sm font-medium text-[#1A1A1A] mt-1">
              Consulte as previsões para amor, carreira e bem-estar para iniciar o dia com boas energias.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/horoscopo')}
            className="text-xs font-bold text-[#006a4f] hover:underline whitespace-nowrap"
          >
            Ver todos os 12 signos completos →
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {ZODIAC_SIGNS.map((sign) => (
            <button
              key={sign.id}
              type="button"
              onClick={() => setSelectedHomeSign(sign)}
              className="bg-white border border-stone-200 hover:border-[#006a4f] p-4 rounded-xl text-center flex flex-col items-center justify-center gap-1.5 transition-colors group"
            >
              <span className="text-2xl group-hover:scale-110 transition-transform">{sign.symbol}</span>
              <span className="font-editorial text-sm font-bold text-[#111111] group-hover:text-[#006a4f]">
                {sign.name}
              </span>
              <span className="text-[10px] text-zinc-500">{sign.dates}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 6. Magazine Spread: Turismo, Gastronomia, Guia Comercial & Empregos */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-6 border-t border-stone-200 pt-10 cv-auto">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#006a4f]">
              Cidade, Economia & Utilidade Pública
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#111111]">
              Guia da Região & Serviços ao Cidadão
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/servicos-publicos')}
            className="text-xs font-bold text-[#006a4f] hover:underline"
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
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#006a4f]">
                  Roteiros & Culinária do Sertão
                </span>
                <h3 className="font-editorial text-2xl font-bold text-[#111111]">
                  Turismo na Serra dos Bastiões, Açudes, Pousadas e Cardápios Digitais
                </h3>
                <p className="text-sm text-[#1A1A1A] leading-relaxed">
                  Conheça os atrativos naturais de Iracema, reserve pousadas e peça pratos típicos regionais diretamente pelo WhatsApp dos restaurantes parceiros.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-stone-200 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => onNavigate('/turismo')}
                  className="text-[#006a4f] hover:underline"
                >
                  Explorar Turismo →
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/restaurantes')}
                  className="text-[#ff5200] hover:underline"
                >
                  Restaurantes & Cardápios →
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/pousadas')}
                  className="text-[#1A1A1A] hover:underline"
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
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#006a4f]">
                    {row.kicker}
                  </span>
                  <h3 className="font-editorial text-lg font-bold text-[#111111] leading-snug">
                    {row.title}
                  </h3>
                  <p className="text-[13px] text-zinc-800 leading-relaxed">{row.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(row.path)}
                  className="px-3.5 py-2 border border-stone-400 hover:border-[#006a4f] hover:bg-[#006a4f] hover:text-white text-xs font-bold text-[#1A1A1A] whitespace-nowrap shrink-0 transition-colors"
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
        <div className="bg-white border-t-2 border-b border-stone-200 border-t-[#006a4f] py-8 px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#ff5200]">
              Departamento Comercial & Patrocinadores
            </p>
            <h2 className="font-editorial text-2xl font-bold text-[#111111]">
              Anuncie sua marca no portal, na Rádio Web e na Web TV Folha Serrana
            </h2>
            <p className="text-sm text-[#1A1A1A]">
              {sponsors.length > 0
                ? `${sponsors.length} empresas patrocinadoras ativas conectadas ao público de Iracema e Vale do Jaguaribe.`
                : 'Planos comerciais completos com página própria no Guia Comercial, banners editoriais e inserções na Rádio Web.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/anuncie')}
            className="px-5 py-3 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors"
          >
            Conhecer Planos Comerciais
          </button>
        </div>
      </section>

      {/* 7A. Voz do Povo — Authentic Community Desk from Jornal Folha Serrana */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-6 cv-auto">
        <div className="bg-[#006a4f] text-white p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border-b-4 border-[#ff5200]">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#00df72]">
              Espaço Comunitário · Folha Serrana TV
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-white">
              Voz do Povo — Aqui, o povo de Iracema tem vez e tem voz!
            </h2>
            <p className="text-sm text-white font-medium leading-relaxed">
              Este espaço é dedicado às reivindicações, denúncias, desabafos e sugestões da população. Se você tem uma notícia, denúncia, sugestão ou registro da sua comunidade, fale direto com nossa equipe.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="https://wa.me/5588988222140?text=Ol%C3%A1%20Voz%20do%20Povo%20Folha%20Serrana%20TV!%20Gostaria%20de%20enviar%20uma%20reivindica%C3%A7%C3%A3o%20ou%20sugest%C3%A3o."
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors"
            >
              Enviar no WhatsApp
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/contato')}
              className="px-5 py-3 bg-white text-[#006a4f] hover:bg-emerald-50 text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors"
            >
              Formulário de Contato
            </button>
          </div>
        </div>
      </section>

      {/* 7B. Founder & Responsible Reporter Editorial Bio Section */}
      <FounderHomeSection onNavigate={onNavigate} />

      {/* 8. Continuous App Feed in Standalone PWA Mode (Zero Pagination) */}
      {isPwaStandalone && publishedNews.length > 0 && (
        <section className="max-w-[1320px] mx-auto px-4 md:px-6 border-t border-stone-200 pt-8 space-y-5">
          <div className="flex items-center justify-between border-b border-stone-200 pb-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#006a4f]">
                Leitura Contínua do Aplicativo
              </p>
              <h2 className="font-editorial text-2xl font-bold text-[#111111]">
                Todas as Matérias em Fluxo Único
              </h2>
            </div>
            <span className="text-xs font-mono-tabular font-semibold text-zinc-800">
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
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#006a4f]">
                    {item.category} · {formatDate(item.publishedAt || item.createdAt)}
                  </span>
                  <h3 className="editorial-headline font-editorial text-base sm:text-lg font-bold text-[#111111] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-[13px] text-zinc-800 line-clamp-2 hidden sm:block">
                    {item.summary}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Quick-View Advertiser Detail Modal from Home Guia Comercial */}
      {selectedHomeCompany && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setSelectedHomeCompany(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white border border-stone-200 p-2 flex items-center justify-center shrink-0">
                  {selectedHomeCompany.logoUrl ? (
                    <img
                      src={selectedHomeCompany.logoUrl}
                      alt={selectedHomeCompany.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="font-editorial text-2xl font-bold text-[#006a4f]">
                      {selectedHomeCompany.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#006a4f]">
                    {selectedHomeCompany.category}
                  </span>
                  <h2 className="font-editorial text-2xl font-bold text-[#111111]">
                    {selectedHomeCompany.name}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHomeCompany(null)}
                aria-label="Fechar detalhes da empresa"
                className="p-2 rounded-lg text-zinc-700 hover:bg-stone-100 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedHomeCompany.coverUrl && (
              <img
                src={selectedHomeCompany.coverUrl}
                alt={selectedHomeCompany.name}
                referrerPolicy="no-referrer"
                className="w-full h-52 object-cover rounded-xl bg-stone-100"
              />
            )}

            {selectedHomeCompany.description && (
              <p className="text-sm text-[#1A1A1A] leading-relaxed">
                {selectedHomeCompany.description}
              </p>
            )}

            {/* Google Maps & Turn-by-Turn Route Interactive View */}
            <CompanyLocationMap company={selectedHomeCompany} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#1A1A1A] bg-stone-50 border border-stone-200 p-4 rounded-xl">
              {selectedHomeCompany.hours && (
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-[#006a4f] shrink-0" />
                  <span>{selectedHomeCompany.hours}</span>
                </div>
              )}
              {(selectedHomeCompany.phone || selectedHomeCompany.whatsapp) && (
                <div className="flex items-start gap-2">
                  <Phone className="w-4 h-4 text-[#006a4f] shrink-0" />
                  <span>{selectedHomeCompany.phone || selectedHomeCompany.whatsapp}</span>
                </div>
              )}
            </div>

            {selectedHomeCompany.services && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#006a4f] mb-1">
                  Serviços e Diferenciais
                </h3>
                <p className="text-sm text-[#1A1A1A]">{selectedHomeCompany.services}</p>
              </div>
            )}

            {selectedHomeCompany.promotions && (
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff5200] mb-1">
                  Promoções Ativas
                </h3>
                <p className="text-sm text-[#111111] font-medium">
                  {selectedHomeCompany.promotions}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {selectedHomeCompany.whatsapp && (
                <a
                  href={`https://wa.me/${selectedHomeCompany.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                    `Olá ${selectedHomeCompany.name}, vi seu perfil no Guia Comercial da Folha Serrana TV!`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('banner_click', '/', selectedHomeCompany.id)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg hover:bg-[#205d39]"
                >
                  <MessageCircle className="w-4 h-4" />
                  Chamar no WhatsApp
                </a>
              )}
              <a
                href={
                  selectedHomeCompany.googleMapsUrl ||
                  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                    selectedHomeCompany.latitude && selectedHomeCompany.longitude
                      ? `${selectedHomeCompany.latitude},${selectedHomeCompany.longitude}`
                      : `${selectedHomeCompany.name} ${selectedHomeCompany.address || ''} ${selectedHomeCompany.city || 'Iracema CE'}`
                  )}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-semibold rounded-lg shadow-sm"
              >
                Traçar Rota no Google Maps ↗
              </a>
              <button
                type="button"
                onClick={() => {
                  setSelectedHomeCompany(null);
                  onNavigate('/guia-comercial');
                }}
                className="px-4 py-2.5 text-xs font-bold text-[#006a4f] hover:underline ml-auto"
              >
                Abrir Guia Comercial →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Home Horoscope Modal Preview */}
      {selectedHomeSign && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setSelectedHomeSign(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 space-y-5 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-4xl bg-emerald-50 text-[#006a4f] w-14 h-14 rounded-2xl flex items-center justify-center border border-emerald-200">
                  {selectedHomeSign.symbol}
                </span>
                <div>
                  <span className="text-xs font-bold text-[#ff5200]">
                    {selectedHomeSign.element} · {selectedHomeSign.dates}
                  </span>
                  <h3 className="font-editorial text-2xl font-bold text-[#111111]">
                    {selectedHomeSign.name}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHomeSign(null)}
                aria-label="Fechar"
                className="p-2 rounded-lg text-zinc-700 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[#1A1A1A] leading-relaxed font-medium bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200">
              {selectedHomeSign.summary}
            </p>

            <div className="space-y-3 text-xs text-[#1A1A1A]">
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-1">
                <span className="font-bold text-[#ff5200] uppercase tracking-wider">Amor:</span>
                <p>{selectedHomeSign.love}</p>
              </div>
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-1">
                <span className="font-bold text-[#006a4f] uppercase tracking-wider">Trabalho:</span>
                <p>{selectedHomeSign.career}</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-zinc-600">
                Cor: <strong>{selectedHomeSign.color}</strong> · Número:{' '}
                <strong className="text-[#006a4f]">{selectedHomeSign.luckyNumber}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedHomeSign(null);
                  onNavigate('/horoscopo');
                }}
                className="px-4 py-2 bg-[#006a4f] text-white text-xs font-semibold rounded-lg hover:bg-[#205d39]"
              >
                Ver Página Completa →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
