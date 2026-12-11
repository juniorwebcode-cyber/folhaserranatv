import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Clock,
  ExternalLink,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { useRadio } from '../../context/RadioContext';
import type { VideoItem } from '../../types/portal';

export const WebRadioPage: React.FC = () => {
  const { state } = usePortal();
  const radio = useRadio();

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-10">
      <div className="bg-[#07110b] border border-[#17643a] text-white rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 md:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-xs text-[#00df72] font-bold uppercase tracking-widest">
              <Radio className="w-4 h-4" />
              <span>Emissora Digital Oficial</span>
              {radio.status === 'ao_vivo' && (
                <span className="inline-flex items-center gap-1.5 text-[#00df72]">
                  <span className="w-2 h-2 rounded-full bg-[#00df72] animate-pulse" />
                  AO VIVO
                </span>
              )}
            </div>
            <h1 className="font-editorial text-3xl md:text-5xl font-bold leading-tight text-balance text-white">
              {radio.settings.stationName}
            </h1>
            <p className="text-white font-medium text-sm md:text-base max-w-xl">
              {radio.settings.tagline || 'A voz de Iracema e do Vale do Jaguaribe — Jornalismo, serviços e cultura.'}
            </p>
          </div>

          {/* Audio Visualizer & Controls */}
          <div className="bg-[#101d15] border border-[#17643a] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={radio.toggle}
                  className="w-14 h-14 rounded-full bg-[#ff5200] hover:bg-[#e04800] active:scale-[0.97] text-white flex items-center justify-center transition-all shadow-md"
                >
                  {radio.status === 'ao_vivo' || radio.status === 'conectando' ? (
                    <Pause className="w-6 h-6" />
                  ) : (
                    <Play className="w-6 h-6 ml-0.5" />
                  )}
                </button>
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#00df72] font-bold">
                    {radio.status === 'ao_vivo'
                      ? 'Transmitindo Ao Vivo'
                      : radio.status === 'conectando'
                      ? 'Conectando ao servidor...'
                      : radio.status === 'erro'
                      ? 'Conexão interrompida'
                      : 'Pronto para ouvir'}
                  </p>
                  <p className="text-base font-bold text-white">
                    {radio.settings.currentProgram || 'Programação Folha Serrana'}
                  </p>
                  <p className="text-xs text-emerald-100 font-medium">
                    Apresentação: {radio.settings.currentHost || 'Repórter Francisco Filho'}
                  </p>
                </div>
              </div>

              {/* Animated Equalizer Bars */}
              <div className="flex items-end gap-1 h-8 px-2" aria-hidden="true">
                {[0.5, 0.9, 0.65, 1, 0.75, 0.85, 0.55].map((h, i) => (
                  <motion.span
                    key={i}
                    animate={
                      radio.status === 'ao_vivo'
                        ? { scaleY: [0.25, h, 0.35, h * 0.9, 0.25] }
                        : { scaleY: 0.2 }
                    }
                    transition={
                      radio.status === 'ao_vivo'
                        ? { duration: 0.9 + i * 0.12, repeat: Infinity, ease: 'easeInOut' }
                        : { duration: 0.2 }
                    }
                    style={{ originY: 1 }}
                    className="w-1.5 h-full bg-emerald-400 rounded-full"
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-emerald-800/60">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={radio.toggleMute}
                  className="text-emerald-200 hover:text-white"
                >
                  {radio.isMuted || radio.volume === 0 ? (
                    <VolumeX className="w-5 h-5" />
                  ) : (
                    <Volume2 className="w-5 h-5" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={radio.isMuted ? 0 : radio.volume}
                  onChange={(e) => radio.setVolume(Number(e.target.value))}
                  className="w-32 accent-[#ff5200] cursor-pointer"
                />
                <span className="text-xs text-emerald-200 tabular-nums">
                  {Math.round((radio.isMuted ? 0 : radio.volume) * 100)}%
                </span>
              </div>

              <button
                type="button"
                onClick={radio.reconnect}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-900 hover:bg-emerald-800 rounded-lg transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reconectar Stream
              </button>
            </div>

            {radio.errorMessage && (
              <p className="text-xs text-amber-300">{radio.errorMessage}</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[260px]">
          <img
            src="/src/assets/images/studio_webtv_radio_1797002068116.jpg"
            alt="Estúdio da Rádio Web Folha Serrana"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Radio Schedule */}
      <section className="space-y-4">
        <div className="border-b border-stone-200 pb-3">
          <h2 className="font-editorial text-2xl font-bold text-[#222222]">
            Grade de Programação & Apresentadores
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {state.radioPrograms
            .filter((p) => p.active)
            .map((program) => (
              <div
                key={program.id}
                className="bg-white border border-stone-200 rounded-xl p-5 space-y-2 hover:border-[#205d39] transition-colors"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-[#006a4f] tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {program.startTime} – {program.endTime}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{program.days}</span>
                </div>
                <h3 className="font-editorial text-lg font-bold text-[#111111]">
                  {program.title}
                </h3>
                <p className="text-xs font-semibold text-zinc-800">
                  Apresentação: {program.host}
                </p>
                {program.description && (
                  <p className="text-sm text-[#1A1A1A] leading-relaxed pt-1">
                    {program.description}
                  </p>
                )}
              </div>
            ))}
        </div>
      </section>
    </div>
  );
};

export const WebTvPage: React.FC = () => {
  const { state, trackEvent } = usePortal();
  const [filter, setFilter] = useState<string>('todos');
  const [youtubeVideos, setYoutubeVideos] = useState<VideoItem[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);

  useEffect(() => {
    fetch('/api/youtube/videos')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.videos && Array.isArray(data.videos)) {
          const mapped: VideoItem[] = data.videos.map((v: any) => ({
            id: `yt-${v.youtubeId}`,
            title: v.title,
            description: v.description,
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
          setYoutubeVideos(mapped);
        }
      })
      .catch(() => {});
  }, []);

  const combinedVideos = React.useMemo(() => {
    const published = state.videos.filter((v) => v.status === 'published');
    const customVideos = published.filter((v) => !v.id?.startsWith('vid-default-'));
    const merged =
      youtubeVideos.length > 0 ? [...customVideos, ...youtubeVideos] : published;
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
  }, [state.videos, youtubeVideos]);
  const filteredVideos =
    filter === 'todos' ? combinedVideos : combinedVideos.filter((v) => v.category === filter);

  const extractYtId = (v: VideoItem) => {
    if (v.youtubeId) return v.youtubeId;
    if (!v.youtubeUrl) return null;
    const match = v.youtubeUrl.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#006a4f] mb-1">
            Canal Oficial @FolhaSerranaTV
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#111111]">
            Web TV Folha Serrana
          </h1>
        </div>

        <a
          href="https://www.youtube.com/@FolhaSerranaTV"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg hover:bg-[#205d39] transition-colors whitespace-nowrap shrink-0"
        >
          <Tv className="w-4 h-4" />
          Abrir Canal no YouTube
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Active Video Player Stage */}
      {selectedVideo && (
        <div className="bg-[#07110b] text-white rounded-2xl overflow-hidden border border-[#17643a]">
          <div className="aspect-video bg-black">
            {extractYtId(selectedVideo) ? (
              <iframe
                src={`https://www.youtube.com/embed/${extractYtId(selectedVideo)}?autoplay=1`}
                title={selectedVideo.title}
                allowFullScreen
                className="w-full h-full"
              />
            ) : selectedVideo.videoUrl ? (
              <video src={selectedVideo.videoUrl} controls className="w-full h-full" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white text-sm">
                Vídeo indisponível para reprodução incorporada.
              </div>
            )}
          </div>
          <div className="p-5 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-editorial text-xl font-bold text-white">{selectedVideo.title}</h2>
              {selectedVideo.description && (
                <p className="text-xs text-emerald-100 mt-1 line-clamp-2">
                  {selectedVideo.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedVideo(null)}
              className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 rounded text-xs font-medium shrink-0"
            >
              Fechar Player
            </button>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'todos', label: 'Todos os Vídeos' },
          { id: 'recentes', label: 'Vídeos Recentes' },
          { id: 'reportagens', label: 'Reportagens' },
          { id: 'entrevistas', label: 'Entrevistas' },
          { id: 'programas', label: 'Programas' },
          { id: 'ao_vivo', label: 'Transmissões Ao Vivo' },
          { id: 'playlists', label: 'Playlists' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filter === tab.id
                ? 'bg-[#006a4f] text-white'
                : 'bg-white border border-stone-200 text-stone-700 hover:border-[#205d39]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredVideos.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-4">
          <img
            src="/src/assets/images/studio_webtv_radio_1797002068116.jpg"
            alt="Web TV Folha Serrana"
            className="w-full max-w-xl mx-auto rounded-xl object-cover aspect-video"
          />
          <div className="max-w-lg mx-auto space-y-2">
            <h2 className="font-editorial text-xl font-bold text-[#111111]">
              Acompanhe as transmissões oficiais em @FolhaSerranaTV
            </h2>
            <p className="text-sm text-[#1A1A1A]">
              Cadastre reportagens e vídeos do YouTube diretamente pelo Painel Administrativo ou conecte a chave YOUTUBE_API_KEY na Vercel para sincronização automática.
            </p>
            <a
              href="https://www.youtube.com/@FolhaSerranaTV"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#ff5200] text-white text-xs font-semibold rounded-lg hover:bg-[#e04800] transition-colors"
            >
              Assistir no YouTube @FolhaSerranaTV
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVideos.map((video) => {
            const yt = extractYtId(video);
            const thumb =
              video.thumbnailUrl ||
              (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : '/src/assets/images/studio_webtv_radio_1797002068116.jpg');
            return (
              <div
                key={video.id}
                onClick={() => {
                  setSelectedVideo(video);
                  trackEvent('tv_view', '/web-tv', video.id);
                }}
                className="cursor-pointer bg-white border border-stone-200 rounded-xl overflow-hidden hover:border-[#006a4f] transition-colors flex flex-col"
              >
                <div className="aspect-video bg-stone-900 relative">
                  <img
                    src={thumb}
                    alt={video.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-white/95 text-[#006a4f] flex items-center justify-center shadow">
                      <Play className="w-5 h-5 ml-0.5" />
                    </div>
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <h3 className="font-semibold text-sm text-[#111111] line-clamp-2">
                    {video.title}
                  </h3>
                  <span className="text-xs font-medium text-zinc-700">
                    {new Date(video.createdAt).toLocaleDateString('pt-BR')}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
