import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { DEFAULT_RADIO_SETTINGS } from '../data/seedCatalog';
import type { RadioSettings } from '../types/portal';

export type RadioStatus = 'pausado' | 'conectando' | 'ao_vivo' | 'erro';

interface RadioContextValue {
  settings: RadioSettings;
  setSettings: (next: RadioSettings) => void;
  status: RadioStatus;
  volume: number;
  isMuted: boolean;
  errorMessage: string | null;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  reconnect: () => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  onEventTrack?: (eventType: 'radio_play' | 'radio_error') => void;
  registerTracker: (fn: (eventType: 'radio_play' | 'radio_error') => void) => void;
}

const RadioContext = createContext<RadioContextValue | null>(null);

export const RadioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackerRef = useRef<((eventType: 'radio_play' | 'radio_error') => void) | null>(null);
  const [settings, setSettings] = useState<RadioSettings>(DEFAULT_RADIO_SETTINGS);
  const [status, setStatus] = useState<RadioStatus>('pausado');
  const [volume, setVolumeState] = useState<number>(0.85);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audio.crossOrigin = 'anonymous';
    audio.volume = 0.85;
    audioRef.current = audio;

    const handlePlaying = () => {
      setStatus('ao_vivo');
      setErrorMessage(null);
    };
    const handleWaiting = () => {
      setStatus('conectando');
    };
    const handlePause = () => {
      setStatus((prev) => (prev === 'erro' ? 'erro' : 'pausado'));
    };
    const handleError = () => {
      setStatus('erro');
      setErrorMessage('Falha na transmissão. Clique em reconectar para tentar novamente.');
      trackerRef.current?.('radio_error');
    };

    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('error', handleError);

    return () => {
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('error', handleError);
      audio.pause();
      audio.src = '';
    };
  }, []);

  const play = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setErrorMessage(null);
    setStatus('conectando');
    const url = settings.streamUrl || DEFAULT_RADIO_SETTINGS.streamUrl;
    if (!audio.src || audio.src !== url) {
      audio.src = url;
    }
    audio.volume = isMuted ? 0 : volume;
    audio
      .play()
      .then(() => {
        setStatus('ao_vivo');
        trackerRef.current?.('radio_play');
      })
      .catch(() => {
        setStatus('erro');
        setErrorMessage('Não foi possível iniciar o áudio automaticamente. Clique novamente em Play.');
        trackerRef.current?.('radio_error');
      });
  }, [isMuted, settings.streamUrl, volume]);

  const pause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    setStatus('pausado');
  }, []);

  const toggle = useCallback(() => {
    if (status === 'ao_vivo' || status === 'conectando') {
      pause();
    } else {
      play();
    }
  }, [pause, play, status]);

  const reconnect = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    const base = settings.streamUrl || DEFAULT_RADIO_SETTINGS.streamUrl;
    const separator = base.includes('?') ? '&' : '?';
    audio.src = `${base}${separator}_t=${Date.now()}`;
    setStatus('conectando');
    setErrorMessage(null);
    audio
      .play()
      .then(() => {
        setStatus('ao_vivo');
        trackerRef.current?.('radio_play');
      })
      .catch(() => {
        setStatus('erro');
        setErrorMessage('Transmissão indisponível no momento. Tente novamente em instantes.');
        trackerRef.current?.('radio_error');
      });
  }, [settings.streamUrl]);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.volume = next ? 0 : volume;
      }
      return next;
    });
  }, [volume]);

  const registerTracker = useCallback((fn: (eventType: 'radio_play' | 'radio_error') => void) => {
    trackerRef.current = fn;
  }, []);

  return (
    <RadioContext.Provider
      value={{
        settings,
        setSettings,
        status,
        volume,
        isMuted,
        errorMessage,
        play,
        pause,
        toggle,
        reconnect,
        setVolume,
        toggleMute,
        registerTracker,
      }}
    >
      {children}
    </RadioContext.Provider>
  );
};

export function useRadio() {
  const ctx = useContext(RadioContext);
  if (!ctx) throw new Error('useRadio deve ser usado dentro de RadioProvider');
  return ctx;
}
