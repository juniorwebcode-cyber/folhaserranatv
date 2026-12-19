import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FounderFullPage } from './components/FounderSpotlight';
import { PortalLayout } from './components/PortalLayout';
import { PortalProvider, usePortal } from './context/PortalContext';
import { RadioProvider } from './context/RadioContext';
import { HomePage } from './pages/public/HomePage';
import { WebRadioPage, WebTvPage } from './pages/public/MediaBroadcastPages';
import { ArticleDetailPage, NewsSectionPage } from './pages/public/NewsPages';
import { CommercialGuidePage, TourismRestaurantsPage } from './pages/public/RegionalGuidePages';
import { HoroscopePage } from './pages/public/HoroscopePage';
import {
  AdvertiseContactLegalPage,
  ClassifiedsUtilityPage,
  JobsPage,
  ResumeBuilderPage,
} from './pages/public/ServicesAndJobsPages';
import type { NewsArticle } from './types/portal';

const LazyAdminLoginPage = lazy(() =>
  import('./pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const LazyAdminShell = lazy(() =>
  import('./pages/admin/AdminShell').then((m) => ({ default: m.AdminShell }))
);

const NEWS_SECTION_PATHS = new Set([
  '/noticias',
  '/iracema',
  '/ceara',
  '/brasil',
  '/politica',
  '/policia',
  '/agricultura',
  '/saude',
  '/educacao',
  '/esportes',
  '/cultura',
]);

function normalizePath(rawPath: string): string {
  const clean = rawPath.split('?')[0].split('#')[0] || '/';
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean;
}

const PortalRouter: React.FC = () => {
  const { state, isAdminAuthenticated, trackEvent } = usePortal();
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/'
  );
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [remoteArticle, setRemoteArticle] = useState<NewsArticle | null>(null);
  const [articleLoading, setArticleLoading] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const navigate = useCallback((to: string) => {
    const target = normalizePath(to);
    if (typeof window !== 'undefined' && normalizePath(window.location.pathname) !== target) {
      window.history.pushState({}, '', target);
    }
    setCurrentPath(target);
    if (!target.startsWith('/noticia/')) {
      setSelectedArticle(null);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const next = normalizePath(window.location.pathname);
      setCurrentPath(next);
      if (!next.startsWith('/noticia/')) {
        setSelectedArticle(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    trackEvent('pageview', currentPath);
  }, [currentPath, trackEvent]);

  const openArticle = useCallback(
    (article: NewsArticle) => {
      setSelectedArticle(article);
      navigate(`/noticia/${article.slug}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [navigate]
  );

  // Admin Routes (Lazy Loaded for zero impact on public portal speed)
  if (currentPath === '/admin/login' || currentPath === '/admin') {
    const loadingFallback = (
      <div className="min-h-screen bg-[#F3F6F4] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-[#006a4f]">
          <span className="w-4 h-4 rounded-full border-2 border-[#006a4f] border-t-transparent animate-spin" />
          Carregando painel administrativo...
        </div>
      </div>
    );

    if (currentPath === '/admin' && isAdminAuthenticated) {
      return (
        <Suspense fallback={loadingFallback}>
          <LazyAdminShell onExitToPortal={() => navigate('/')} />
        </Suspense>
      );
    }

    return (
      <Suspense fallback={loadingFallback}>
        <LazyAdminLoginPage
          onSuccess={() => navigate('/admin')}
          onBackPortal={() => navigate('/')}
        />
      </Suspense>
    );
  }

  // Resolve Article by URL slug on direct load/refresh
  const slugMatch = currentPath.startsWith('/noticia/')
    ? decodeURIComponent(currentPath.replace('/noticia/', '').trim())
    : null;
  const articleFromState = slugMatch
    ? state.news.find((n) => (n.slug === slugMatch || n.id === slugMatch) && n.status === 'published') || null
    : null;
  const resolvedArticle =
    articleFromState ||
    (selectedArticle &&
    selectedArticle.status === 'published' &&
    (!slugMatch || selectedArticle.slug === slugMatch || selectedArticle.id === slugMatch)
      ? selectedArticle
      : null) ||
    (remoteArticle &&
    remoteArticle.status === 'published' &&
    slugMatch &&
    (remoteArticle.slug === slugMatch || remoteArticle.id === slugMatch)
      ? remoteArticle
      : null);

  useEffect(() => {
    if (!slugMatch || articleFromState) {
      setArticleLoading(false);
      return;
    }
    let active = true;
    setArticleLoading(true);
    fetch(`/api/news/${encodeURIComponent(slugMatch)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.ok && data.article) {
          setRemoteArticle(data.article as NewsArticle);
        } else {
          setRemoteArticle(null);
        }
      })
      .catch(() => {
        if (active) setRemoteArticle(null);
      })
      .finally(() => {
        if (active) setArticleLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slugMatch, articleFromState]);

  const renderPublicView = () => {
    if (slugMatch) {
      if (resolvedArticle) {
        return (
          <ArticleDetailPage
            article={resolvedArticle}
            onBack={() => navigate('/noticias')}
            onOpenArticle={openArticle}
          />
        );
      }
      if (articleLoading) {
        return (
          <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-3">
            <span className="inline-block w-6 h-6 rounded-full border-2 border-[#006a4f] border-t-transparent animate-spin" />
            <p className="text-sm font-medium text-stone-700">Carregando reportagem...</p>
          </div>
        );
      }
      return (
        <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
          <h1 className="font-editorial text-2xl font-bold text-[#222222]">
            Reportagem não encontrada
          </h1>
          <p className="text-sm text-stone-600">
            Esta matéria pode ter sido movida ou removida da edição atual.
          </p>
          <button
            type="button"
            onClick={() => navigate('/noticias')}
            className="px-4 py-2 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
          >
            Ver todas as notícias
          </button>
        </div>
      );
    }

    if (NEWS_SECTION_PATHS.has(currentPath)) {
      return (
        <NewsSectionPage
          path={currentPath}
          onNavigate={navigate}
          onOpenArticle={openArticle}
        />
      );
    }

    if (currentPath === '/web-radio') return <WebRadioPage />;
    if (currentPath === '/web-tv') return <WebTvPage />;
    if (currentPath === '/guia-comercial') return <CommercialGuidePage onNavigate={navigate} />;
    if (currentPath === '/turismo') return <TourismRestaurantsPage mode="turismo" />;
    if (currentPath === '/restaurantes') return <TourismRestaurantsPage mode="restaurantes" />;
    if (currentPath === '/pousadas') return <TourismRestaurantsPage mode="pousadas" />;
    if (currentPath === '/empregos') return <JobsPage onNavigate={navigate} />;
    if (currentPath === '/curriculo') return <ResumeBuilderPage />;
    if (currentPath === '/horoscopo') return <HoroscopePage onNavigate={navigate} />;
    if (currentPath === '/classificados') return <ClassifiedsUtilityPage mode="classificados" />;
    if (currentPath === '/servicos-publicos') {
      return <ClassifiedsUtilityPage mode="servicos-publicos" />;
    }
    if (currentPath === '/anuncie') return <AdvertiseContactLegalPage mode="anuncie" />;
    if (currentPath === '/contato') return <AdvertiseContactLegalPage mode="contato" />;
    if (currentPath === '/sobre') return <FounderFullPage onBack={() => navigate('/')} />;
    if (currentPath === '/privacidade') return <AdvertiseContactLegalPage mode="privacidade" />;
    if (currentPath === '/termos') return <AdvertiseContactLegalPage mode="termos" />;

    return <HomePage onNavigate={navigate} onOpenArticle={openArticle} />;
  };

  return (
    <>
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <PortalLayout currentPath={currentPath} onNavigate={navigate}>
        {renderPublicView()}
      </PortalLayout>
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <RadioProvider>
          <PortalProvider>
            <PortalRouter />
          </PortalProvider>
        </RadioProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
