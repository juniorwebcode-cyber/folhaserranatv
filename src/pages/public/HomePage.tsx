import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { upload } from '@vercel/blob/client';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  CloudRain,
  CloudSun,
  Droplets,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquare,
  Music2,
  Newspaper,
  Paperclip,
  Pause,
  Play,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Sun,
  Tag,
  Tv,
  Wind,
  X,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { useRadio } from '../../context/RadioContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { PWAInstallButton } from '../../components/PWAInstallControls';
import { FounderHomeSection } from '../../components/FounderSpotlight';
import { ZODIAC_SIGNS, type ZodiacSign } from '../../data/horoscopeData';
import { ZodiacSignCard } from '../../components/ZodiacSignCard';
import { ZodiacEmblemSvg } from '../../components/ZodiacEmblemSvg';
import {
  BUSINESS_CATEGORIES,
  companyMatchesCategory,
} from '../../data/seedCatalog';
import { CompanyCard } from '../../components/CompanyCard';
import { CompanyDetailModal } from '../../components/CompanyDetailModal';
import { detectVozMediaKind, VozMediaViewer } from '../../components/VozMediaViewer';
import { sortNewsNewestFirst } from '../../utils/newsOrder';
import type { CommentItem, Company, NewsArticle, VideoItem } from '../../types/portal';

interface HomePageProps {
  onNavigate: (path: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
}

interface WeatherPeriod {
  temp: number;
  rainChance: number;
}

interface WeatherData {
  city: string;
  temperature: number;
  apparentTemperature?: number;
  humidity: number | null;
  windSpeed: number;
  maxTemp: number;
  minTemp: number;
  uvIndex?: number;
  uvLabel?: string;
  periods?: {
    morning: WeatherPeriod;
    afternoon: WeatherPeriod;
    night: WeatherPeriod;
  };
}

function toWhatsappHref(phone?: string, text?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const clean = digits.length >= 10 ? (digits.startsWith('55') ? digits : `55${digits}`) : '5588988222140';
  return `https://wa.me/${clean}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

function toMapsHref(query?: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    (query || 'Iracema CE').trim()
  )}`;
}

async function compressImageDataUrl(file: File): Promise<string | undefined> {
  if (!file.type.startsWith('image/')) return undefined;
  const maxBytesLen = 45000;
  const attempts = [
    { maxSide: 640, quality: 0.65 },
    { maxSide: 520, quality: 0.56 },
    { maxSide: 420, quality: 0.48 },
    { maxSide: 340, quality: 0.42 },
  ];
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        for (const attempt of attempts) {
          const scale = Math.min(1, attempt.maxSide / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(undefined);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
          if (dataUrl.length <= maxBytesLen) {
            resolve(dataUrl);
            return;
          }
        }
        resolve(undefined);
      };
      img.onerror = () => resolve(undefined);
      img.src = String(reader.result || '');
    };
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(file);
  });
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
  const { state, trackEvent, submitPublicComment } = usePortal();
  const radio = useRadio();
  const { isInstalled: isPwaStandalone } = usePWAInstall();
  const [weather, setWeather] = useState<WeatherData | null>({
    city: 'Iracema — CE',
    temperature: 32,
    apparentTemperature: 34,
    humidity: 58,
    windSpeed: 12,
    maxTemp: 34,
    minTemp: 24,
    uvLabel: 'Alto',
    periods: {
      morning: { temp: 27, rainChance: 10 },
      afternoon: { temp: 33, rainChance: 5 },
      night: { temp: 26, rainChance: 15 },
    },
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [youtubeFeed, setYoutubeFeed] = useState<VideoItem[]>([]);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [playingInline, setPlayingInline] = useState(false);
  const [guideCategoryFilter, setGuideCategoryFilter] = useState<string>('Todos');
  const [expandedHomeClassifiedId, setExpandedHomeClassifiedId] = useState<string | null>(null);
  const [selectedHomeCompany, setSelectedHomeCompany] = useState<{
    company: Company;
    initialPhotoIndex: number;
  } | null>(null);
  const [selectedHomeSign, setSelectedHomeSign] = useState<ZodiacSign | null>(null);
  const [iracemaTime, setIracemaTime] = useState<string>('');
  const [vozName, setVozName] = useState('');
  const [vozType, setVozType] = useState<'Elogio' | 'Denúncia' | 'Sugestão' | 'Flagrante' | 'Relato'>(
    'Elogio'
  );
  const [vozMessage, setVozMessage] = useState('');
  const [vozMediaName, setVozMediaName] = useState('');
  const [vozMediaUrl, setVozMediaUrl] = useState<string | undefined>(undefined);
  const [vozSelectedFile, setVozSelectedFile] = useState<File | null>(null);
  const [vozPreviewUrl, setVozPreviewUrl] = useState<string | undefined>(undefined);
  const [vozUploadingFile, setVozUploadingFile] = useState(false);
  const [vozSubmitting, setVozSubmitting] = useState(false);
  const [vozStatusMsg, setVozStatusMsg] = useState<string | null>(null);
  const [vozStatusIsError, setVozStatusIsError] = useState(false);
  const [vozSlideIdx, setVozSlideIdx] = useState(0);
  const [vozMuralFilter, setVozMuralFilter] = useState<string>('Todas');
  const [vozShowAllCards, setVozShowAllCards] = useState(false);
  const vozFileInputRef = useRef<HTMLInputElement | null>(null);
  const vozFormInputRef = useRef<HTMLInputElement | null>(null);
  const carouselTrackRef = useRef<HTMLDivElement | null>(null);
  const carouselPausedRef = useRef(false);
  const carouselPauseUntilRef = useRef(0);

  useEffect(() => {
    return () => {
      if (vozPreviewUrl && vozPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(vozPreviewUrl);
      }
    };
  }, [vozPreviewUrl]);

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
    () => sortNewsNewestFirst(state.news.filter((n) => n.status === 'published')),
    [state.news]
  );

  const leadStory = publishedNews[0];

  const latestCarouselNews = useMemo(() => publishedNews.slice(0, 10), [publishedNews]);

  useEffect(() => {
    const el = carouselTrackRef.current;
    if (!el || latestCarouselNews.length < 2) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    let carry = 0;
    const pxPerSecond = 34;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      if (
        !carouselPausedRef.current &&
        now >= carouselPauseUntilRef.current &&
        el.scrollWidth > el.clientWidth + 8
      ) {
        carry += pxPerSecond * dt;
        const step = Math.floor(carry);
        if (step >= 1) {
          carry -= step;
          el.scrollLeft += step;
          const half = el.scrollWidth / 2;
          if (half > 0 && el.scrollLeft >= half) {
            el.scrollLeft -= half;
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [latestCarouselNews.length]);

  const stepLatestCarousel = (direction: -1 | 1) => {
    const el = carouselTrackRef.current;
    if (!el) return;
    carouselPauseUntilRef.current = performance.now() + 2600;
    const half = el.scrollWidth / 2;
    if (direction === -1 && el.scrollLeft <= 12 && half > 0) {
      el.scrollLeft += half;
    }
    el.scrollBy({ left: direction * 300, behavior: 'smooth' });
  };

  const remainingNews = publishedNews.filter((n) => n.id !== leadStory?.id);
  const leftColumnStories = remainingNews.slice(0, 2);
  const leadRelatedLinks = remainingNews.slice(2, 4);

  const rankedMostRead = useMemo(() => publishedNews.slice(0, 5), [publishedNews]);

  const combinedVideos = useMemo(() => {
    const published = state.videos.filter((v) => v.status === 'published');
    const customVideos = published.filter((v) => !v.id?.startsWith('vid-default-'));
    const merged =
      youtubeFeed.length > 0
        ? [...customVideos, ...youtubeFeed]
        : published;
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
    const usedOfficial = BUSINESS_CATEGORIES.filter((cat) =>
      activeAdvertisers.some((c) => companyMatchesCategory(c.category, cat))
    );
    const extras = Array.from(new Set(activeAdvertisers.map((c) => c.category).filter(Boolean))).filter(
      (cat) => !BUSINESS_CATEGORIES.some((official) => companyMatchesCategory(cat, official))
    );
    return ['Todos', ...usedOfficial, ...extras];
  }, [activeAdvertisers]);

  const visibleAdvertisers = useMemo(() => {
    const filtered =
      guideCategoryFilter === 'Todos'
        ? activeAdvertisers
        : activeAdvertisers.filter((c) => companyMatchesCategory(c.category, guideCategoryFilter));
    return filtered.slice(0, 8);
  }, [activeAdvertisers, guideCategoryFilter]);

  const homeClassifieds = useMemo(
    () => state.classifieds.filter((c) => c.status === 'active').slice(0, 4),
    [state.classifieds]
  );
  const homeJobs = useMemo(
    () => state.jobs.filter((j) => j.status === 'active').slice(0, 4),
    [state.jobs]
  );
  const vozApprovedPosts = useMemo(
    () =>
      [...state.comments]
        .filter((c) => c.newsId === 'voz-do-povo' && c.status === 'approved')
        .sort((a, b) => {
          const tb = Date.parse(b.createdAt || '') || 0;
          const ta = Date.parse(a.createdAt || '') || 0;
          return tb - ta;
        }),
    [state.comments]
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

        {/* Compact Latest News Side-Gliding Carousel */}
        {latestCarouselNews.length > 0 && (
          <div
            aria-label="Carrossel de últimas notícias"
            className="bg-white border border-stone-200 px-3 py-2.5 space-y-2"
            onMouseEnter={() => {
              carouselPausedRef.current = true;
            }}
            onMouseLeave={() => {
              carouselPausedRef.current = false;
            }}
            onFocusCapture={() => {
              carouselPausedRef.current = true;
            }}
            onBlurCapture={() => {
              carouselPausedRef.current = false;
            }}
            onTouchStart={() => {
              carouselPauseUntilRef.current = performance.now() + 3000;
            }}
          >
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#c83e00] whitespace-nowrap">
                  Últimas Notícias
                </span>
                <span aria-hidden="true" className="text-stone-300 hidden sm:inline">
                  ·
                </span>
                <span className="text-[11px] font-medium text-zinc-600 truncate hidden sm:inline">
                  Passe o cursor ou deslize para explorar
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => stepLatestCarousel(-1)}
                  aria-label="Notícias anteriores"
                  className="w-7 h-7 inline-flex items-center justify-center border border-stone-200 bg-white hover:border-[#006a4f] hover:text-[#006a4f] text-zinc-700 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => stepLatestCarousel(1)}
                  aria-label="Próximas notícias"
                  className="w-7 h-7 inline-flex items-center justify-center border border-stone-200 bg-white hover:border-[#006a4f] hover:text-[#006a4f] text-zinc-700 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/noticias')}
                  className="ml-1 text-[11px] font-bold text-[#006a4f] hover:underline whitespace-nowrap shrink-0 hidden sm:inline-flex items-center gap-1"
                >
                  Ver todas
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div
              ref={carouselTrackRef}
              className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-0.5 select-none"
            >
              {(latestCarouselNews.length > 1
                ? [
                    ...latestCarouselNews.map((item) => ({ item, pass: 'a' })),
                    ...latestCarouselNews.map((item) => ({ item, pass: 'b' })),
                  ]
                : latestCarouselNews.map((item) => ({ item, pass: 'a' }))
              ).map(({ item, pass }) => (
                <button
                  key={`${pass}-${item.id}`}
                  type="button"
                  aria-hidden={pass === 'b' ? true : undefined}
                  tabIndex={pass === 'b' ? -1 : 0}
                  onClick={() => onOpenArticle(item)}
                  className="editorial-story-link group w-[268px] sm:w-[296px] shrink-0 text-left bg-[#F9F9F8] hover:bg-white border border-stone-200 hover:border-[#006a4f] p-2 flex items-center gap-2.5 transition-colors"
                >
                  <div className="editorial-photo-wrap w-16 h-16 shrink-0 bg-stone-100 border border-stone-200 overflow-hidden flex items-center justify-center">
                    {item.coverImageUrl ? (
                      <img
                        src={item.coverImageUrl}
                        alt={pass === 'b' ? '' : item.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Newspaper className="w-5 h-5 text-stone-400" aria-hidden="true" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold text-zinc-600 truncate">
                      <span
                        className={`font-bold uppercase tracking-wider truncate ${
                          item.breaking ? 'text-[#c83e00]' : 'text-[#006a4f]'
                        }`}
                      >
                        {item.breaking ? `Urgente · ${item.category}` : item.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular shrink-0">
                        {new Date(item.publishedAt || item.createdAt).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                        })}
                      </span>
                    </div>

                    <p className="editorial-headline font-editorial text-[13px] font-bold text-[#111111] leading-snug line-clamp-2">
                      {item.title}
                    </p>
                  </div>
                </button>
              ))}
            </div>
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
                  Últimas Publicadas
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

            {/* Weather & Radar Widget (Real Open-Meteo metrics + Periods) */}
            <div className="space-y-0 shadow-lg">
              <div className="bg-[#006a4f] text-white text-xs font-bold uppercase tracking-widest px-4 py-2.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2">
                  <Sun className="w-4 h-4 text-[#ff5200]" />
                  <span>Previsão do Tempo</span>
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 bg-white/15 rounded-full tracking-wider">
                  ATUALIZADO AGORA
                </span>
              </div>
              <div className="relative overflow-hidden bg-[#07110b] text-white p-5 space-y-4">
                <img
                  src="/src/assets/images/hero_iracema_serra_1797002065554.jpg"
                  alt="Vista de Iracema e Serra dos Bastiões no Ceará"
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-b from-[#07110b]/75 via-[#07110b]/55 to-[#07110b]/90"
                />

                <div className="relative z-10 flex items-center justify-between text-xs text-emerald-100 font-medium border-b border-white/25 pb-2">
                  <span className="uppercase tracking-wider font-bold drop-shadow-sm">
                    Iracema - CE
                  </span>
                  <div className="flex items-center gap-2">
                    {iracemaTime && (
                      <span className="font-mono-tabular font-bold text-white bg-black/45 backdrop-blur-[2px] border border-white/15 px-2 py-0.5 text-sm rounded">
                        {iracemaTime}
                      </span>
                    )}
                  </div>
                </div>

                <div className="relative z-10 flex items-center justify-between py-1">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-extrabold tracking-tighter tabular-nums drop-shadow">
                        {weather?.temperature ?? 32}°
                      </span>
                      <Sun className="w-7 h-7 text-yellow-300 animate-spin-slow drop-shadow" />
                    </div>
                    <p className="text-xs text-white/95 font-medium mt-1 drop-shadow-sm">
                      Ensolarado com nuvens · Sensação de {weather?.apparentTemperature ?? 34}°
                    </p>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="text-[11px] text-white/90 font-semibold tabular-nums drop-shadow-sm">
                      Máx {weather?.maxTemp ?? 34}° · Mín {weather?.minTemp ?? 24}°
                    </p>
                  </div>
                </div>

                <div className="relative z-10 border-t border-white/25 pt-3 grid grid-cols-3 gap-2 text-center">
                  {[
                    {
                      label: 'Manhã',
                      temp: weather?.periods?.morning?.temp ?? 27,
                      rain: weather?.periods?.morning?.rainChance ?? 10,
                    },
                    {
                      label: 'Tarde',
                      temp: weather?.periods?.afternoon?.temp ?? 33,
                      rain: weather?.periods?.afternoon?.rainChance ?? 5,
                    },
                    {
                      label: 'Noite',
                      temp: weather?.periods?.night?.temp ?? 26,
                      rain: weather?.periods?.night?.rainChance ?? 15,
                    },
                  ].map((period) => (
                    <div
                      key={period.label}
                      className="space-y-1 bg-black/40 backdrop-blur-[2px] border border-white/20 p-2 rounded-lg"
                    >
                      <span className="block text-[11px] font-bold text-white">
                        {period.label}
                      </span>
                      <span className="inline-flex items-center justify-center gap-1 text-[10px] text-emerald-100 tabular-nums">
                        <CloudRain className="w-3 h-3 text-sky-200" />
                        {period.rain}% chuva
                      </span>
                      <span className="block text-base font-extrabold tabular-nums">
                        {period.temp}°
                      </span>
                    </div>
                  ))}
                </div>

                <div className="relative z-10 border-t border-white/25 pt-3 grid grid-cols-3 gap-2 text-center text-xs">
                  <div>
                    <span className="inline-flex items-center justify-center gap-1 text-[10px] text-emerald-100/90 uppercase">
                      <Droplets className="w-3 h-3" />
                      Umidade
                    </span>
                    <p className="font-bold tabular-nums drop-shadow-sm">
                      {weather?.humidity ?? 58}%
                    </p>
                  </div>
                  <div>
                    <span className="inline-flex items-center justify-center gap-1 text-[10px] text-emerald-100/90 uppercase">
                      <Wind className="w-3 h-3" />
                      Vento
                    </span>
                    <p className="font-bold tabular-nums drop-shadow-sm">
                      {weather?.windSpeed ?? 12} km/h
                    </p>
                  </div>
                  <div>
                    <span className="block text-[10px] text-emerald-100/90 uppercase">
                      Índice UV
                    </span>
                    <p className="font-bold drop-shadow-sm">{weather?.uvLabel || 'Alto'}</p>
                  </div>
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

      {/* 5A. Classificados & Vagas de Emprego Regionais */}
      {(homeClassifieds.length > 0 || homeJobs.length > 0) && (
        <section className="max-w-[1320px] mx-auto px-4 md:px-6 border-t border-stone-200 pt-10 cv-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Classificados */}
            <div className="bg-white border border-stone-200 border-t-2 border-t-[#006a4f] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-3">
                <h2 className="font-editorial text-xl font-bold text-[#111111] inline-flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#ff5200]" />
                  Classificados
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('/classificados')}
                  className="text-xs font-bold text-[#006a4f] hover:underline"
                >
                  Ver todos →
                </button>
              </div>

              <div className="divide-y divide-stone-200">
                {homeClassifieds.map((item, idx) => {
                  const rowKey = item.id || `${item.title}-${idx}`;
                  const isOpen = expandedHomeClassifiedId === rowKey;
                  return (
                    <div key={rowKey} className="py-3 first:pt-0 last:pb-0 space-y-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHomeClassifiedId(isOpen ? null : rowKey)
                        }
                        className="w-full text-left flex items-start justify-between gap-3 group"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-editorial text-sm font-bold text-[#111111] group-hover:text-[#006a4f] leading-snug">
                            {item.title}
                          </p>
                          <p className="text-[11px] font-medium text-zinc-600">
                            {item.category} · {item.city || 'Iracema — CE'} ·{' '}
                            <span className="text-[#006a4f] font-semibold">
                              Toque para expandir · WhatsApp e mapa
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.price && (
                            <span className="text-xs font-bold text-[#006a4f] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded tabular-nums">
                              {item.price}
                            </span>
                          )}
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4 text-zinc-500" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-zinc-500" />
                          )}
                        </div>
                      </button>

                      {isOpen && (
                        <div className="bg-[#F9F9F8] border border-stone-200 p-3 space-y-2 text-xs">
                          {item.description && (
                            <p className="text-[#1A1A1A] leading-relaxed">{item.description}</p>
                          )}
                          <div className="flex flex-wrap items-center gap-2">
                            <a
                              href={toWhatsappHref(
                                item.contact,
                                `Olá! Tenho interesse no classificado "${item.title}" publicado na Folha Serrana TV.`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#006a4f] text-white font-semibold hover:bg-[#205d39]"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              Falar no WhatsApp
                            </a>
                            <a
                              href={toMapsHref(`${item.city || 'Iracema CE'} ${item.title}`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-stone-300 bg-white text-stone-800 font-semibold hover:border-[#006a4f] hover:text-[#006a4f]"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                              Ver no mapa
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Vagas de Emprego */}
            <div className="bg-white border border-stone-200 border-t-2 border-t-[#006a4f] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-3">
                <h2 className="font-editorial text-xl font-bold text-[#111111] inline-flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-[#ff5200]" />
                  Vagas de Emprego
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('/empregos')}
                  className="text-xs font-bold text-[#006a4f] hover:underline"
                >
                  Ver todas →
                </button>
              </div>

              <div className="divide-y divide-stone-200">
                {homeJobs.map((job, idx) => (
                  <div
                    key={job.id || `${job.title}-${idx}`}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-editorial text-sm font-bold text-[#111111] leading-snug">
                        {job.title}
                      </p>
                      <p className="text-[11px] font-medium text-zinc-600">
                        {job.company} · {job.city} · {job.type}
                      </p>
                    </div>
                    <a
                      href={toWhatsappHref(
                        job.contact,
                        `Olá! Vi a vaga "${job.title}" no portal Folha Serrana TV e tenho interesse.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 border border-[#006a4f] text-[#006a4f] hover:bg-[#006a4f] hover:text-white text-[11px] font-bold whitespace-nowrap transition-colors"
                    >
                      Candidatar
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleAdvertisers.map((company) => (
              <CompanyCard
                key={company.id || company.slug}
                company={company}
                onSelect={(selected, initialPhotoIndex = 0) =>
                  setSelectedHomeCompany({ company: selected, initialPhotoIndex })
                }
                onTrackAction={(selected) => trackEvent('banner_click', '/', selected.id)}
              />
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

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
          {ZODIAC_SIGNS.map((sign) => (
            <ZodiacSignCard
              key={sign.id}
              sign={sign}
              variant="compact"
              onSelect={setSelectedHomeSign}
            />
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

      {/* 7A. A Voz é do Povo — Interactive Community Channel + Mural */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-6 cv-auto space-y-6">
        <div className="bg-[#006a4f] text-white p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 border-b-4 border-[#ff5200]">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 border border-white/25 rounded-full text-[11px] font-bold uppercase tracking-widest text-[#00df72]">
              A VOZ É DO POVO
            </span>
            <h2 className="font-editorial text-2xl sm:text-4xl font-bold text-white leading-tight">
              Aqui quem fala é <span className="text-[#ff5200]">você!</span>
            </h2>
            <p className="text-sm text-white font-medium leading-relaxed">
              Tem uma denúncia, sugestão, flagrante ou relato da sua comunidade? Envie pelo WhatsApp, formulário ou anexe foto e vídeo. Sua participação aparece no mural da comunidade.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href={toWhatsappHref(
                  state.settings.whatsapp,
                  'Olá Voz do Povo Folha Serrana TV! Gostaria de enviar uma denúncia, sugestão ou flagrante.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold rounded-lg whitespace-nowrap transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Falar no WhatsApp agora
              </a>
              <button
                type="button"
                onClick={() => vozFileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#111111] hover:bg-emerald-50 text-xs font-bold rounded-lg whitespace-nowrap transition-colors"
              >
                <Paperclip className="w-4 h-4 text-[#006a4f]" />
                Enviar foto ou vídeo
              </button>
              <button
                type="button"
                onClick={() => vozFormInputRef.current?.focus()}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-bold rounded-lg whitespace-nowrap transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                Preencher formulário
              </button>
            </div>
            <p className="text-[11px] font-semibold text-emerald-100">
              Denúncia sigilosa · Resposta em até 24h
            </p>
          </div>

          <div className="bg-black/20 border border-white/20 rounded-xl px-6 py-4 text-center shrink-0 min-w-[170px]">
            <p className="font-mono-tabular text-3xl font-extrabold text-white">
              {vozApprovedPosts.length}
            </p>
            <p className="text-xs font-medium text-emerald-100 mt-1">
              participações da comunidade
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Community Submission Form */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const cleanMessage = vozMessage.trim();
              if (cleanMessage.length < 2) {
                setVozStatusIsError(true);
                setVozStatusMsg('Escreva uma mensagem com pelo menos 2 caracteres.');
                return;
              }
              setVozSubmitting(true);
              setVozStatusMsg(null);
              setVozStatusIsError(false);

              let finalMediaUrl = vozMediaUrl;
              let finalMediaName = vozMediaName;

              try {
                if (vozSelectedFile) {
                  setVozUploadingFile(true);
                  const safeFileName = vozSelectedFile.name
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '')
                    .replace(/[^a-zA-Z0-9._-]+/g, '-')
                    .replace(/-+/g, '-')
                    .slice(0, 90);
                  const targetPath = `folha-serrana/voz-do-povo/${Date.now()}-${safeFileName || 'anexo'}`;
                  try {
                    const blob = await upload(targetPath, vozSelectedFile, {
                      access: 'public',
                      handleUploadUrl: '/api/voz-do-povo/upload',
                    });
                    finalMediaUrl = blob.url;
                    finalMediaName = vozSelectedFile.name.slice(0, 180);
                  } catch {
                    if (vozSelectedFile.type.startsWith('image/')) {
                      finalMediaUrl = await compressImageDataUrl(vozSelectedFile);
                      finalMediaName = vozSelectedFile.name.slice(0, 180);
                      if (!finalMediaUrl) {
                        setVozStatusIsError(true);
                        setVozStatusMsg(
                          'Não foi possível enviar a foto agora. Tente uma imagem menor ou envie pelo WhatsApp.'
                        );
                        setVozUploadingFile(false);
                        setVozSubmitting(false);
                        return;
                      }
                    } else {
                      setVozStatusIsError(true);
                      setVozStatusMsg(
                        'Não foi possível enviar o vídeo/áudio/arquivo para a nuvem agora. Verifique sua conexão e tente novamente (máx. 25 MB) ou envie pelo WhatsApp.'
                      );
                      setVozUploadingFile(false);
                      setVozSubmitting(false);
                      return;
                    }
                  } finally {
                    setVozUploadingFile(false);
                  }
                }

                const result = await submitPublicComment({
                  newsId: 'voz-do-povo',
                  authorName: vozName.trim() || 'Morador(a) de Iracema',
                  messageType: vozType,
                  content: cleanMessage,
                  ...(finalMediaName ? { mediaName: finalMediaName } : {}),
                  ...(finalMediaUrl ? { mediaUrl: finalMediaUrl } : {}),
                  status: 'pending',
                  createdAt: new Date().toISOString(),
                });

                if (vozPreviewUrl && vozPreviewUrl.startsWith('blob:')) {
                  URL.revokeObjectURL(vozPreviewUrl);
                }
                setVozName('');
                setVozMessage('');
                setVozMediaName('');
                setVozMediaUrl(undefined);
                setVozSelectedFile(null);
                setVozPreviewUrl(undefined);
                if (vozFileInputRef.current) vozFileInputRef.current.value = '';
                setVozStatusIsError(false);

                if (result.persistedToFirestore) {
                  setVozStatusMsg(
                    'Mensagem e anexo enviados com sucesso para análise da redação! Assim que aprovada pelo administrador, ela aparecerá completa no Mural da comunidade.'
                  );
                } else if (result.persistedToServer) {
                  setVozStatusMsg(
                    'Mensagem e anexo enviados para a fila de moderação no servidor! Assim que aprovada pelo administrador, ela aparecerá completa no Mural da comunidade.'
                  );
                } else if (result.quotaExceeded) {
                  setVozStatusMsg(
                    'Mensagem salva na fila local para análise. Como o limite diário gratuito do banco foi atingido temporariamente, envie também pelo WhatsApp da redação se for urgente.'
                  );
                } else {
                  setVozStatusMsg(
                    'Mensagem registrada na fila de análise e aguardando sincronização. Para atendimento imediato da redação, use também o WhatsApp.'
                  );
                }
              } catch {
                setVozStatusIsError(true);
                setVozStatusMsg(
                  'Não foi possível salvar no mural agora. Você pode enviar diretamente pelo WhatsApp da redação.'
                );
              } finally {
                setVozUploadingFile(false);
                setVozSubmitting(false);
              }
            }}
            className="lg:col-span-5 bg-white border-2 border-stone-200 border-t-4 border-t-[#006a4f] p-6 space-y-4 shadow-sm"
          >
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a4f]">
                Envie seu relato
              </p>
              <h3 className="font-editorial text-2xl font-bold text-[#111111] mt-0.5">
                Deixe sua mensagem
              </h3>
              <p className="text-xs text-zinc-700 mt-1 leading-relaxed">
                Envie texto, foto, vídeo, áudio ou documento PDF. Todo material passa pela aprovação da redação antes de ficar visível no mural público.
              </p>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700">Seu nome</label>
              <input
                ref={vozFormInputRef}
                type="text"
                placeholder="Como quer ser identificado"
                value={vozName}
                onChange={(e) => setVozName(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-stone-300 bg-[#F9F9F8] focus:outline-none focus:border-[#006a4f]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700">
                Tipo de mensagem
              </label>
              <select
                value={vozType}
                onChange={(e) =>
                  setVozType(
                    e.target.value as 'Elogio' | 'Denúncia' | 'Sugestão' | 'Flagrante' | 'Relato'
                  )
                }
                className="w-full px-3 py-2.5 text-sm border border-stone-300 bg-white focus:outline-none focus:border-[#006a4f]"
              >
                {(['Elogio', 'Denúncia', 'Sugestão', 'Flagrante', 'Relato'] as const).map(
                  (t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700">Mensagem *</label>
              <textarea
                rows={4}
                required
                placeholder="Conte o que está acontecendo na sua rua, bairro ou comunidade..."
                value={vozMessage}
                onChange={(e) => setVozMessage(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-stone-300 bg-[#F9F9F8] focus:outline-none focus:border-[#006a4f]"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-700">
                Anexo (foto, vídeo, áudio ou PDF — opcional, até 25 MB)
              </label>
              <input
                ref={vozFileInputRef}
                type="file"
                accept="image/*,video/*,audio/*,application/pdf,.pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 25 * 1024 * 1024) {
                    setVozStatusIsError(true);
                    setVozStatusMsg('O arquivo deve ter no máximo 25 MB.');
                    e.target.value = '';
                    return;
                  }
                  if (vozPreviewUrl && vozPreviewUrl.startsWith('blob:')) {
                    URL.revokeObjectURL(vozPreviewUrl);
                  }
                  setVozStatusMsg(null);
                  setVozStatusIsError(false);
                  setVozSelectedFile(file);
                  setVozMediaName(file.name);
                  setVozMediaUrl(undefined);
                  setVozPreviewUrl(URL.createObjectURL(file));
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => vozFileInputRef.current?.click()}
                className="w-full py-3 px-3 border-2 border-dashed border-stone-300 hover:border-[#006a4f] bg-[#F9F9F8] hover:bg-emerald-50/40 text-xs font-semibold text-zinc-800 flex items-center justify-center gap-2 transition-colors"
              >
                <Paperclip className="w-4 h-4 text-[#006a4f] shrink-0" />
                <span className="truncate">
                  {vozSelectedFile
                    ? `Trocar arquivo: ${vozSelectedFile.name}`
                    : 'Selecionar foto, vídeo, áudio ou PDF'}
                </span>
              </button>

              {vozSelectedFile && vozPreviewUrl && (
                <div className="space-y-2 border border-stone-200 bg-stone-50 p-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-[#006a4f] truncate">
                      Prévia · {vozSelectedFile.name} (
                      {(vozSelectedFile.size / (1024 * 1024) >= 1
                        ? `${(vozSelectedFile.size / (1024 * 1024)).toFixed(1)} MB`
                        : `${Math.max(1, Math.round(vozSelectedFile.size / 1024))} KB`)}
                      )
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (vozPreviewUrl.startsWith('blob:')) {
                          URL.revokeObjectURL(vozPreviewUrl);
                        }
                        setVozSelectedFile(null);
                        setVozMediaName('');
                        setVozMediaUrl(undefined);
                        setVozPreviewUrl(undefined);
                        if (vozFileInputRef.current) vozFileInputRef.current.value = '';
                      }}
                      className="inline-flex items-center gap-1 text-red-700 hover:underline font-bold shrink-0"
                    >
                      <X className="w-3 h-3" />
                      Remover
                    </button>
                  </div>
                  <VozMediaViewer
                    mediaUrl={vozPreviewUrl}
                    mediaName={vozSelectedFile.name}
                    mimeType={vozSelectedFile.type}
                    variant="admin"
                  />
                </div>
              )}
            </div>

            {vozStatusMsg && (
              <p
                className={`text-xs font-semibold p-3 border ${
                  vozStatusIsError
                    ? 'text-red-900 bg-red-50 border-red-200'
                    : 'text-[#006a4f] bg-emerald-50 border-emerald-200'
                }`}
              >
                {vozStatusMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={vozSubmitting}
              className="inline-flex items-center justify-center gap-2 w-full py-3 bg-[#006a4f] hover:bg-[#0d261d] text-white text-xs font-bold uppercase tracking-wider disabled:opacity-60 transition-colors"
            >
              {vozSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {vozUploadingFile ? 'Enviando anexo para a nuvem...' : 'Enviando mensagem...'}
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  Enviar para moderação
                </>
              )}
            </button>
          </form>

          {/* Right: Robust Editorial Mural da comunidade */}
          <div className="lg:col-span-7 bg-white border-2 border-[#0d261d] shadow-md overflow-hidden">
            {/* Mural Masthead */}
            <div className="bg-[#0d261d] text-white px-5 py-4 border-b-4 border-[#ff5200] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#00df72]" />
                  <h3 className="font-editorial text-xl sm:text-2xl font-bold tracking-tight">
                    Mural da comunidade
                  </h3>
                </div>
                <p className="text-[11px] font-medium text-emerald-100 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00df72]" />
                  Participações reais verificadas e aprovadas pela redação
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="font-mono-tabular text-2xl font-extrabold leading-none text-white">
                    {vozApprovedPosts.length}
                  </p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200 mt-0.5">
                    {vozApprovedPosts.length === 1 ? 'publicada' : 'publicadas'}
                  </p>
                </div>
              </div>
            </div>

            {(() => {
              const typeStyle = (type?: string) => {
                const t = (type || '').toLowerCase();
                if (t.includes('den')) {
                  return {
                    border: 'border-l-red-600',
                    badge: 'bg-red-700 text-white',
                    avatar: 'bg-red-800 text-white',
                  };
                }
                if (t.includes('flagr')) {
                  return {
                    border: 'border-l-[#ff5200]',
                    badge: 'bg-[#ff5200] text-white',
                    avatar: 'bg-[#c94000] text-white',
                  };
                }
                if (t.includes('sugest')) {
                  return {
                    border: 'border-l-sky-600',
                    badge: 'bg-sky-700 text-white',
                    avatar: 'bg-sky-800 text-white',
                  };
                }
                if (t.includes('relat')) {
                  return {
                    border: 'border-l-zinc-700',
                    badge: 'bg-zinc-800 text-white',
                    avatar: 'bg-zinc-800 text-white',
                  };
                }
                return {
                  border: 'border-l-[#006a4f]',
                  badge: 'bg-[#006a4f] text-white',
                  avatar: 'bg-[#0d261d] text-[#00df72]',
                };
              };

              const getInitials = (name: string) =>
                name
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() || '')
                  .join('') || 'IR';

              const mediaCount = vozApprovedPosts.filter((p) => Boolean(p.mediaUrl)).length;
              const filterOptions = [
                'Todas',
                'Com mídia',
                'Denúncia',
                'Flagrante',
                'Elogio',
                'Sugestão',
                'Relato',
              ];

              const filteredPosts = vozApprovedPosts.filter((post) => {
                if (vozMuralFilter === 'Todas') return true;
                if (vozMuralFilter === 'Com mídia') return Boolean(post.mediaUrl);
                return (post.messageType || '').toLowerCase() === vozMuralFilter.toLowerCase();
              });

              const safeIdx =
                filteredPosts.length > 0 ? vozSlideIdx % filteredPosts.length : 0;
              const spotlightPost = filteredPosts[safeIdx] || null;
              const remainingPosts = filteredPosts.filter((_, idx) => idx !== safeIdx);
              const gridPosts = vozShowAllCards
                ? remainingPosts
                : remainingPosts.slice(0, 4);

              return (
                <div className="p-4 sm:p-5 space-y-5 bg-[#F4F3EF]">
                  {/* Filter Strip */}
                  {vozApprovedPosts.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-b border-stone-300 pb-3">
                      {filterOptions.map((opt) => {
                        const count =
                          opt === 'Todas'
                            ? vozApprovedPosts.length
                            : opt === 'Com mídia'
                            ? mediaCount
                            : vozApprovedPosts.filter(
                                (p) => (p.messageType || '').toLowerCase() === opt.toLowerCase()
                              ).length;
                        if (opt !== 'Todas' && count === 0) return null;
                        const active = vozMuralFilter === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setVozMuralFilter(opt);
                              setVozSlideIdx(0);
                            }}
                            className={`px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider border transition-colors ${
                              active
                                ? 'bg-[#006a4f] border-[#006a4f] text-white'
                                : 'bg-white border-stone-300 text-stone-800 hover:border-[#006a4f]'
                            }`}
                          >
                            {opt} <span className="opacity-80 tabular-nums">({count})</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {filteredPosts.length === 0 ? (
                    <div className="bg-white border border-stone-300 py-14 px-6 text-center space-y-3">
                      <div className="w-12 h-12 bg-[#0d261d] text-[#00df72] flex items-center justify-center mx-auto">
                        <MessageSquare className="w-6 h-6" />
                      </div>
                      <p className="font-editorial text-lg font-bold text-[#111111]">
                        {vozApprovedPosts.length === 0
                          ? 'Mural pronto para a sua voz'
                          : 'Nenhuma publicação nesta categoria'}
                      </p>
                      <p className="text-xs text-zinc-700 max-w-md mx-auto">
                        {vozApprovedPosts.length === 0
                          ? 'Envie sua mensagem, foto, vídeo ou áudio ao lado. Assim que aprovada pela redação, ela aparecerá em destaque aqui.'
                          : 'Troque o filtro acima para visualizar as outras participações aprovadas da comunidade.'}
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Featured Spotlight Card */}
                      {spotlightPost && (() => {
                        const style = typeStyle(spotlightPost.messageType);
                        const mediaInfo = spotlightPost.mediaUrl
                          ? detectVozMediaKind(spotlightPost.mediaUrl, spotlightPost.mediaName)
                          : null;
                        return (
                          <article
                            className={`bg-white border border-stone-300 border-l-[6px] ${style.border} shadow-sm`}
                          >
                            {/* Spotlight Top Meta */}
                            <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div
                                  className={`w-10 h-10 ${style.avatar} font-extrabold text-sm flex items-center justify-center shrink-0`}
                                >
                                  {getInitials(spotlightPost.authorName)}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-extrabold text-[#111111] truncate">
                                      {spotlightPost.authorName}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${style.badge}`}
                                    >
                                      {spotlightPost.messageType || 'Comunidade'}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-600 mt-0.5">
                                    <span className="tabular-nums">
                                      {formatDate(spotlightPost.createdAt)}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1 font-semibold text-[#006a4f]">
                                      <CheckCircle2 className="w-3 h-3" />
                                      Aprovada pela redação
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {mediaInfo && (
                                <span className="inline-flex items-center gap-1 px-2 py-1 bg-stone-900 text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
                                  {mediaInfo.kind === 'image' && <ImageIcon className="w-3 h-3 text-[#00df72]" />}
                                  {mediaInfo.kind === 'video' && <Film className="w-3 h-3 text-[#ff5200]" />}
                                  {mediaInfo.kind === 'audio' && <Music2 className="w-3 h-3 text-[#00df72]" />}
                                  {mediaInfo.kind === 'file' && <FileText className="w-3 h-3 text-amber-300" />}
                                  {mediaInfo.label}
                                </span>
                              )}
                            </div>

                            {/* Spotlight Message Body */}
                            <div className="p-4 sm:p-5 space-y-4">
                              <blockquote className="font-editorial text-lg sm:text-[21px] leading-snug text-[#111111] font-bold whitespace-pre-wrap">
                                “{spotlightPost.content}”
                              </blockquote>

                              {(spotlightPost.mediaUrl || spotlightPost.mediaName) && (
                                <VozMediaViewer
                                  mediaUrl={spotlightPost.mediaUrl}
                                  mediaName={spotlightPost.mediaName}
                                  variant="spotlight"
                                />
                              )}
                            </div>

                            {/* Spotlight Footer Bar */}
                            <div className="px-4 sm:px-5 py-3 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3">
                              <a
                                href={toWhatsappHref(
                                  state.settings.whatsapp,
                                  `Olá Folha Serrana TV! Quero complementar / comentar sobre a participação de ${spotlightPost.authorName} no Mural Voz do Povo.`
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#006a4f] hover:underline"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Comentar na redação
                              </a>

                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-bold text-zinc-700 tabular-nums">
                                  {safeIdx + 1} / {filteredPosts.length}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Mensagem anterior"
                                  disabled={filteredPosts.length <= 1}
                                  onClick={() =>
                                    setVozSlideIdx((prev) =>
                                      (prev - 1 + filteredPosts.length) % filteredPosts.length
                                    )
                                  }
                                  className="w-8 h-8 inline-flex items-center justify-center bg-white border border-stone-300 hover:border-[#006a4f] hover:bg-emerald-50 disabled:opacity-40 transition-colors"
                                >
                                  <ChevronLeft className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Próxima mensagem"
                                  disabled={filteredPosts.length <= 1}
                                  onClick={() =>
                                    setVozSlideIdx((prev) => (prev + 1) % filteredPosts.length)
                                  }
                                  className="w-8 h-8 inline-flex items-center justify-center bg-white border border-stone-300 hover:border-[#006a4f] hover:bg-emerald-50 disabled:opacity-40 transition-colors"
                                >
                                  <ChevronRight className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })()}

                      {/* Secondary Community Feed Grid */}
                      {gridPosts.length > 0 && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-[11px] font-bold uppercase tracking-widest text-stone-700">
                              Outras participações aprovadas
                            </h4>
                            {remainingPosts.length > 4 && (
                              <button
                                type="button"
                                onClick={() => setVozShowAllCards((v) => !v)}
                                className="text-[11px] font-bold text-[#006a4f] hover:underline"
                              >
                                {vozShowAllCards
                                  ? 'Mostrar menos'
                                  : `Ver todas (${remainingPosts.length})`}
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {gridPosts.map((post) => {
                              const targetIdx = filteredPosts.findIndex(
                                (item) => item.id === post.id
                              );
                              const style = typeStyle(post.messageType);
                              return (
                                <button
                                  key={post.id}
                                  type="button"
                                  onClick={() => {
                                    if (targetIdx >= 0) setVozSlideIdx(targetIdx);
                                  }}
                                  className={`text-left bg-white border border-stone-300 border-l-4 ${style.border} hover:border-[#006a4f] p-3.5 space-y-2.5 transition-colors flex flex-col`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-extrabold text-[#111111] truncate">
                                      {post.authorName}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider shrink-0 ${style.badge}`}
                                    >
                                      {post.messageType || 'Relato'}
                                    </span>
                                  </div>
                                  <p className="text-xs text-zinc-800 leading-relaxed line-clamp-3 flex-1">
                                    “{post.content}”
                                  </p>
                                  {(post.mediaUrl || post.mediaName) && (
                                    <VozMediaViewer
                                      mediaUrl={post.mediaUrl}
                                      mediaName={post.mediaName}
                                      variant="compact"
                                    />
                                  )}
                                  <div className="pt-1.5 border-t border-stone-100 flex items-center justify-between text-[10px] text-zinc-500">
                                    <span className="tabular-nums">
                                      {formatDate(post.createdAt)}
                                    </span>
                                    <span className="font-bold text-[#006a4f] uppercase tracking-wider">
                                      Ver destaque →
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })()}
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

      {/* Quick-View Advertiser Detail Modal with Multi-Photo Gallery & Digital Menu */}
      {selectedHomeCompany && (
        <CompanyDetailModal
          company={
            state.companies.find(
              (c) =>
                (selectedHomeCompany.company.id && c.id === selectedHomeCompany.company.id) ||
                c.slug === selectedHomeCompany.company.slug
            ) || selectedHomeCompany.company
          }
          initialPhotoIndex={selectedHomeCompany.initialPhotoIndex}
          onClose={() => setSelectedHomeCompany(null)}
          onTrackAction={(selected) => trackEvent('banner_click', '/', selected.id)}
          onOpenFullGuide={() => {
            setSelectedHomeCompany(null);
            onNavigate('/guia-comercial');
          }}
        />
      )}

      {/* Home Horoscope Modal Preview */}
      {selectedHomeSign && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setSelectedHomeSign(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-xl w-full overflow-hidden shadow-2xl relative border border-stone-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cinematic Astrophotography Header */}
            <div className="relative h-44 sm:h-48 overflow-hidden bg-[#091210]">
              <img
                src={selectedHomeSign.backdropUrl}
                alt={`Cenário de ${selectedHomeSign.name}`}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover ${selectedHomeSign.focalPosition}`}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/30"
              />
              <button
                type="button"
                onClick={() => setSelectedHomeSign(null)}
                aria-label="Fechar"
                className="absolute top-3 right-3 p-2 rounded-full bg-black/50 text-white hover:bg-black/75 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end gap-4">
                <div className="w-14 h-14 rounded-full border border-[#f3d382]/60 bg-black/45 backdrop-blur-[2px] flex items-center justify-center shrink-0">
                  <ZodiacEmblemSvg
                    signId={selectedHomeSign.id}
                    className="w-8 h-8 text-[#f6dfa2]"
                  />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-200/90">
                    {selectedHomeSign.element} · Regente {selectedHomeSign.ruler} · {selectedHomeSign.dates}
                  </span>
                  <h3 className="font-editorial text-2xl sm:text-3xl font-bold text-white leading-tight">
                    {selectedHomeSign.name}
                  </h3>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-7 space-y-5">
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

              <div className="flex items-center justify-between pt-2 border-t border-stone-200">
                <span className="text-xs text-zinc-700">
                  Cor: <strong>{selectedHomeSign.color}</strong> · Número:{' '}
                  <strong className="text-[#006a4f] tabular-nums">{selectedHomeSign.luckyNumber}</strong>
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
        </div>
      )}
    </div>
  );
};
