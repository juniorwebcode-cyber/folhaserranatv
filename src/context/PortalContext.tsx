import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_BANNERS,
  DEFAULT_CATEGORIES,
  DEFAULT_CLASSIFIEDS,
  DEFAULT_COMPANIES,
  DEFAULT_JOBS,
  DEFAULT_MENUS,
  DEFAULT_NEWS,
  DEFAULT_PLANS,
  DEFAULT_PUBLIC_SERVICES,
  DEFAULT_RADIO_PROGRAMS,
  DEFAULT_RADIO_SETTINGS,
  DEFAULT_RESTAURANTS,
  DEFAULT_SETTINGS,
  DEFAULT_SOCIAL_LINKS,
  DEFAULT_TOURISM,
  DEFAULT_VIDEOS,
  resolveBrandLogoUrl,
  resolveOfficialEmail,
  resolvePixHolder,
  resolvePixKey,
  resolvePortalPlans,
} from '../data/seedCatalog';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { parseNewsDateMs, sortNewsNewestFirst } from '../utils/newsOrder';
import type {
  Advertisement,
  AnalyticsEvent,
  AuditLog,
  Banner,
  Category,
  ClassifiedAd,
  CommentItem,
  CommercialLead,
  Company,
  JobVacancy,
  MediaAsset,
  MenuItem,
  NewsArticle,
  Payment,
  PermissionRule,
  Plan,
  PortalSettings,
  PublicService,
  RadioProgram,
  RadioSettings,
  Restaurant,
  Resume,
  RoleDefinition,
  SocialLink,
  Subscription,
  TourismSpot,
  UserProfile,
  VideoItem,
  ContactMessage,
} from '../types/portal';
import { useRadio } from './RadioContext';

export interface AdminSessionUser {
  email: string;
  role: string;
  mustChangePassword?: boolean;
  token: string;
  mode: 'server' | 'firebase';
}

export interface PortalState {
  news: NewsArticle[];
  categories: Category[];
  media: MediaAsset[];
  videos: VideoItem[];
  radioSettings: RadioSettings;
  radioPrograms: RadioProgram[];
  socialLinks: SocialLink[];
  companies: Company[];
  advertisements: Advertisement[];
  plans: Plan[];
  subscriptions: Subscription[];
  payments: Payment[];
  jobs: JobVacancy[];
  resumes: Resume[];
  tourism: TourismSpot[];
  restaurants: Restaurant[];
  menus: MenuItem[];
  classifieds: ClassifiedAd[];
  banners: Banner[];
  contacts: ContactMessage[];
  commercialLeads: CommercialLead[];
  comments: CommentItem[];
  publicServices: PublicService[];
  settings: PortalSettings;
  users: UserProfile[];
  roles: RoleDefinition[];
  permissions: PermissionRule[];
  auditLogs: AuditLog[];
  analyticsEvents: AnalyticsEvent[];
}

const LOCAL_STATE_KEY = 'fstv_portal_local_overrides_v1';
const LOCAL_PENDING_SYNC_KEY = 'fstv_pending_firestore_sync_v1';
const FIRESTORE_CACHE_KEY = 'fstv_firestore_cache_v1';
const SYNC_CHANNEL_NAME = 'fstv_portal_sync';
const NEWS_CACHE_TTL_MS = 60 * 1000;
const CATALOG_CACHE_TTL_MS = 10 * 60 * 1000;
const ADMIN_CACHE_TTL_MS = 3 * 60 * 1000;

interface FirestoreCacheStore {
  newsFetchedAt?: number;
  catalogFetchedAt?: number;
  adminFetchedAt?: number;
  slices: Partial<PortalState>;
}

function readFirestoreCacheStore(): FirestoreCacheStore {
  try {
    if (typeof window === 'undefined') return { slices: {} };
    const raw = localStorage.getItem(FIRESTORE_CACHE_KEY);
    if (!raw) return { slices: {} };
    const parsed = JSON.parse(raw) as FirestoreCacheStore;
    if (parsed && typeof parsed.slices === 'object' && parsed.slices) {
      return parsed;
    }
    return { slices: {} };
  } catch {
    return { slices: {} };
  }
}

function readFirestoreCacheSlice<K extends keyof PortalState>(key: K): PortalState[K] | null {
  const store = readFirestoreCacheStore();
  return key in store.slices ? (store.slices[key] as PortalState[K]) : null;
}

function writeFirestoreCacheSlices(
  updates: Partial<PortalState>,
  meta?: { newsFetchedAt?: number; catalogFetchedAt?: number; adminFetchedAt?: number }
): void {
  try {
    if (typeof window === 'undefined') return;
    const current = readFirestoreCacheStore();
    const next: FirestoreCacheStore = {
      newsFetchedAt: meta?.newsFetchedAt ?? current.newsFetchedAt,
      catalogFetchedAt: meta?.catalogFetchedAt ?? current.catalogFetchedAt,
      adminFetchedAt: meta?.adminFetchedAt ?? current.adminFetchedAt,
      slices: {
        ...current.slices,
        ...updates,
      },
    };
    localStorage.setItem(FIRESTORE_CACHE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function toIsoStringSafe(raw: unknown, fallback?: string): string {
  if (typeof raw === 'string' && raw.trim()) return raw;
  const ms = parseNewsDateMs(raw);
  if (ms > 0) return new Date(ms).toISOString();
  return fallback || new Date().toISOString();
}

function normalizeNewsArticle(raw: Record<string, unknown>): NewsArticle {
  const rawStatus = String(raw.status || 'published').trim().toLowerCase();
  const status: NewsArticle['status'] =
    rawStatus === 'draft' || rawStatus === 'scheduled' || rawStatus === 'archived'
      ? rawStatus
      : 'published';

  const createdAt = toIsoStringSafe(raw.createdAt);
  const updatedAt = toIsoStringSafe(raw.updatedAt, createdAt);
  const publishedAt = raw.publishedAt ? toIsoStringSafe(raw.publishedAt, createdAt) : undefined;

  return {
    ...(raw as unknown as NewsArticle),
    status,
    title: String(raw.title || '').trim(),
    slug: String(raw.slug || raw.id || '').trim(),
    summary: String(raw.summary || '').trim(),
    content: String(raw.content || '').trim(),
    category: String(raw.category || 'Iracema').trim(),
    author: String(raw.author || 'Folha Serrana TV').trim(),
    authorId: String(raw.authorId || 'system'),
    featured: Boolean(raw.featured),
    views: typeof raw.views === 'number' && Number.isFinite(raw.views) ? raw.views : 0,
    ...(publishedAt ? { publishedAt } : {}),
    createdAt,
    updatedAt,
  };
}

const DEFAULT_SEED_NEWS_IDS = new Set(DEFAULT_NEWS.map((n) => n.id));

function hasCustomRealNews(list: NewsArticle[]): boolean {
  return list.some((item) => item.id && !DEFAULT_SEED_NEWS_IDS.has(item.id));
}

function mergeNewsLists(primary: NewsArticle[], secondary: NewsArticle[]): NewsArticle[] {
  const byKey = new Map<string, NewsArticle>();

  const upsert = (item: NewsArticle) => {
    const key = item.id || item.slug;
    if (!key) return;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, item);
      return;
    }
    const prevUpdated = parseNewsDateMs(prev.updatedAt) || parseNewsDateMs(prev.publishedAt);
    const nextUpdated = parseNewsDateMs(item.updatedAt) || parseNewsDateMs(item.publishedAt);
    if (nextUpdated >= prevUpdated) {
      byKey.set(key, item);
    }
  };

  secondary.forEach(upsert);
  primary.forEach(upsert);

  const merged = Array.from(byKey.values());
  const customOnly = merged.filter((item) => item.id && !DEFAULT_SEED_NEWS_IDS.has(item.id));
  if (customOnly.length > 0 && primary.every((item) => !DEFAULT_SEED_NEWS_IDS.has(item.id || ''))) {
    return sortNewsNewestFirst(customOnly);
  }
  return sortNewsNewestFirst(merged);
}

function isQuotaExceededError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = msg.toLowerCase();
  return (
    lower.includes('resource-exhausted') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota limit exceeded') ||
    lower.includes('429')
  );
}

function readLocalOverridesMap(): Partial<PortalState> {
  try {
    if (typeof window === 'undefined') return {};
    const raw = localStorage.getItem(LOCAL_STATE_KEY);
    if (!raw) return {};
    return (JSON.parse(raw) as Partial<PortalState>) || {};
  } catch {
    return {};
  }
}

function readLocalOverride<K extends keyof PortalState>(key: K): PortalState[K] | null {
  const map = readLocalOverridesMap();
  return key in map ? (map[key] as PortalState[K]) : null;
}

function writeLocalOverride<K extends keyof PortalState>(key: K, value: PortalState[K]): void {
  try {
    if (typeof window === 'undefined') return;
    const raw = localStorage.getItem(LOCAL_STATE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    map[key as string] = value;
    localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function readPendingSyncKeys(): Set<string> {
  try {
    if (typeof window === 'undefined') return new Set();
    const raw = localStorage.getItem(LOCAL_PENDING_SYNC_KEY);
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function markPendingSyncKey(key: keyof PortalState): void {
  try {
    if (typeof window === 'undefined') return;
    const current = readPendingSyncKeys();
    current.add(String(key));
    localStorage.setItem(LOCAL_PENDING_SYNC_KEY, JSON.stringify(Array.from(current)));
  } catch {
    // ignore storage quota errors
  }
}

function clearPendingSyncKeys(): void {
  try {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(LOCAL_PENDING_SYNC_KEY);
  } catch {
    // ignore storage errors
  }
}

function broadcastSliceUpdate(key: keyof PortalState, value: unknown): void {
  try {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage({ type: 'slice_update', key, value });
      ch.close();
    }
  } catch {
    // ignore BroadcastChannel errors
  }
}

function sanitizeFirestorePayload(data: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (k === 'id' || v === undefined) continue;
    if (Array.isArray(v)) {
      clean[k] = v
        .map((item) =>
          item && typeof item === 'object' && !Array.isArray(item)
            ? sanitizeFirestorePayload(item as Record<string, unknown>)
            : item
        )
        .filter((item) => item !== undefined);
    } else if (v && typeof v === 'object' && !(v instanceof Date)) {
      clean[k] = sanitizeFirestorePayload(v as Record<string, unknown>);
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

function hydrateCompanyDefaults(list: Company[]): Company[] {
  const byId = new Map(DEFAULT_COMPANIES.map((c) => [c.id, c]));
  return list.map((item) => {
    const seed = item.id ? byId.get(item.id) : undefined;
    if (!seed) return item;
    return {
      ...item,
      galleryUrls: item.galleryUrls !== undefined ? item.galleryUrls : seed.galleryUrls,
      menuTitle: item.menuTitle !== undefined ? item.menuTitle : seed.menuTitle,
      menuItems: item.menuItems !== undefined ? item.menuItems : seed.menuItems,
    };
  });
}

const INITIAL_PORTAL_STATE: PortalState = {
  news: (() => {
    const localNews = readLocalOverride('news');
    const cachedNews = readFirestoreCacheSlice('news');
    if (Array.isArray(localNews) && localNews.length > 0 && Array.isArray(cachedNews) && cachedNews.length > 0) {
      return mergeNewsLists(
        localNews.map((n) => normalizeNewsArticle(n as unknown as Record<string, unknown>)),
        cachedNews.map((n) => normalizeNewsArticle(n as unknown as Record<string, unknown>))
      );
    }
    const source =
      Array.isArray(localNews) && localNews.length > 0
        ? localNews
        : Array.isArray(cachedNews) && cachedNews.length > 0
        ? cachedNews
        : DEFAULT_NEWS;
    return sortNewsNewestFirst(
      source.map((n) => normalizeNewsArticle(n as unknown as Record<string, unknown>))
    );
  })(),
  categories: readLocalOverride('categories') ?? readFirestoreCacheSlice('categories') ?? DEFAULT_CATEGORIES,
  media: readLocalOverride('media') ?? readFirestoreCacheSlice('media') ?? [],
  videos: readLocalOverride('videos') ?? readFirestoreCacheSlice('videos') ?? DEFAULT_VIDEOS,
  radioSettings: readLocalOverride('radioSettings') ?? readFirestoreCacheSlice('radioSettings') ?? DEFAULT_RADIO_SETTINGS,
  radioPrograms: readLocalOverride('radioPrograms') ?? readFirestoreCacheSlice('radioPrograms') ?? DEFAULT_RADIO_PROGRAMS,
  socialLinks: readLocalOverride('socialLinks') ?? readFirestoreCacheSlice('socialLinks') ?? DEFAULT_SOCIAL_LINKS,
  companies: (() => {
    const overridden = readLocalOverride('companies');
    if (Array.isArray(overridden)) return hydrateCompanyDefaults(overridden);
    try {
      const saved =
        typeof window !== 'undefined' ? localStorage.getItem('fstv_companies_local') : null;
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return hydrateCompanyDefaults(parsed);
      }
    } catch {
      // ignore local storage read errors
    }
    return DEFAULT_COMPANIES;
  })(),
  advertisements: readLocalOverride('advertisements') ?? [],
  plans: (() => {
    const overridden = readLocalOverride('plans');
    if (Array.isArray(overridden) && overridden.length > 0) return resolvePortalPlans(overridden);
    try {
      const saved = typeof window !== 'undefined' ? localStorage.getItem('fstv_plans_local') : null;
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return resolvePortalPlans(parsed);
      }
    } catch {
      // ignore local storage read errors
    }
    return DEFAULT_PLANS;
  })(),
  subscriptions: [],
  payments: [],
  jobs: (() => {
    const overridden = readLocalOverride('jobs');
    return Array.isArray(overridden) && overridden.length > 0 ? overridden : DEFAULT_JOBS;
  })(),
  resumes: [],
  tourism: readLocalOverride('tourism') ?? DEFAULT_TOURISM,
  restaurants: readLocalOverride('restaurants') ?? DEFAULT_RESTAURANTS,
  menus: readLocalOverride('menus') ?? DEFAULT_MENUS,
  classifieds: (() => {
    const overridden = readLocalOverride('classifieds');
    return Array.isArray(overridden) && overridden.length > 0 ? overridden : DEFAULT_CLASSIFIEDS;
  })(),
  banners: readLocalOverride('banners') ?? DEFAULT_BANNERS,
  contacts: readLocalOverride('contacts') ?? [],
  commercialLeads: readLocalOverride('commercialLeads') ?? [],
  comments: readLocalOverride('comments') ?? [],
  publicServices: (() => {
    const overridden = readLocalOverride('publicServices');
    return Array.isArray(overridden) && overridden.length >= DEFAULT_PUBLIC_SERVICES.length
      ? overridden
      : DEFAULT_PUBLIC_SERVICES;
  })(),
  settings: (() => {
    const raw = readLocalOverride('settings') ?? DEFAULT_SETTINGS;
    return {
      ...raw,
      logoUrl: resolveBrandLogoUrl(raw.logoUrl),
      email: resolveOfficialEmail(raw.email),
      pixKey: resolvePixKey(raw.pixKey),
      pixHolder: resolvePixHolder(raw.pixHolder),
    };
  })(),
  users: [],
  roles: [],
  permissions: [],
  auditLogs: [],
  analyticsEvents: [],
};

interface PortalContextValue {
  state: PortalState;
  authReady: boolean;
  firebaseUser: User | null;
  adminSession: AdminSessionUser | null;
  isAdminAuthenticated: boolean;
  loadingData: boolean;
  firestoreSeeded: boolean;
  firestoreQuotaExceeded: boolean;
  lastFirestoreError: string | null;
  setAdminSession: (session: AdminSessionUser | null) => void;
  signInWithGoogleAdmin: () => Promise<User | null>;
  logoutAll: () => Promise<void>;
  refreshPublicData: (force?: boolean) => Promise<void>;
  refreshAdminData: (force?: boolean) => Promise<void>;
  saveItem: <T extends { id?: string }>(
    collectionName: string,
    stateKey: keyof PortalState,
    item: T,
    auditAction?: string
  ) => Promise<T>;
  deleteItem: (
    collectionName: string,
    stateKey: keyof PortalState,
    id: string,
    auditAction?: string
  ) => Promise<void>;
  saveSettings: (next: PortalSettings) => Promise<void>;
  saveRadioSettings: (next: RadioSettings) => Promise<void>;
  seedInitialFirestore: () => Promise<{ ok: boolean; message: string }>;
  importNewsBatch: (articles: NewsArticle[]) => Promise<{ imported: number }>;
  trackEvent: (
    eventType: AnalyticsEvent['eventType'],
    path: string,
    targetId?: string
  ) => void;
  logAudit: (action: string, module: string, details: string, severity?: AuditLog['severity']) => Promise<void>;
}

const PortalContext = createContext<PortalContextValue | null>(null);

function getSessionId(): string {
  try {
    let sid = sessionStorage.getItem('fstv_sid');
    if (!sid) {
      sid = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem('fstv_sid', sid);
    }
    return sid;
  } catch {
    return `sess-${Date.now()}`;
  }
}

export const PortalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PortalState>(INITIAL_PORTAL_STATE);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [adminSession, setAdminSessionState] = useState<AdminSessionUser | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [firestoreSeeded, setFirestoreSeeded] = useState(false);
  const [firestoreQuotaExceeded, setFirestoreQuotaExceeded] = useState(false);
  const [lastFirestoreError, setLastFirestoreError] = useState<string | null>(null);
  const { setSettings: setRadioContextSettings, registerTracker } = useRadio();

  const setAdminSession = useCallback((session: AdminSessionUser | null) => {
    setAdminSessionState(session);
  }, []);

  const isAdminAuthenticated = Boolean(adminSession || firebaseUser);

  const fetchCollectionSafe = useCallback(
    async <T,>(path: string, constraints: any[] = [limit(100)]): Promise<{ docs: T[]; ok: boolean }> => {
      try {
        const q = query(collection(db, path), ...constraints);
        const snap = await getDocs(q);
        const docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
        if (path === 'news') {
          setFirestoreQuotaExceeded(false);
          setLastFirestoreError(null);
        }
        return { docs, ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (isQuotaExceededError(err)) {
          setFirestoreQuotaExceeded(true);
          setLastFirestoreError(
            'Cota diária gratuita de leituras do Firestore atingida no Google Cloud. Exibindo notícias em cache/sincronizadas.'
          );
        } else {
          setLastFirestoreError(msg);
        }
        console.warn(`Leitura Firestore em ${path}:`, msg);
        return { docs: [], ok: false };
      }
    },
    []
  );

  const pushServerSyncSlice = useCallback(
    async (key: keyof PortalState, value: unknown) => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (adminSession?.token) {
          headers.Authorization = `Bearer ${adminSession.token}`;
        }
        await fetch('/api/portal-sync', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ slices: { [key]: value } }),
        });
      } catch {
        // ignore network errors during background sync
      }
    },
    [adminSession?.token]
  );

  const flushPendingOverridesToFirestore = useCallback(async () => {
    if (!auth.currentUser) return;
    const pending = readPendingSyncKeys();
    if (pending.size === 0) return;

    const overrides = readLocalOverridesMap();
    const mapping: Partial<Record<keyof PortalState, string>> = {
      news: 'news',
      categories: 'categories',
      media: 'media',
      videos: 'videos',
      radioPrograms: 'radio_programs',
      socialLinks: 'social_links',
      companies: 'companies',
      advertisements: 'advertisements',
      plans: 'plans',
      jobs: 'job_vacancies',
      tourism: 'tourism',
      restaurants: 'restaurants',
      menus: 'menus',
      classifieds: 'classifieds',
      banners: 'banners',
      publicServices: 'public_services',
      comments: 'comments',
    };

    try {
      const batch = writeBatch(db);
      let ops = 0;

      for (const keyStr of pending) {
        const key = keyStr as keyof PortalState;
        if (key === 'settings' && overrides.settings) {
          const clean = sanitizeFirestorePayload(overrides.settings as unknown as Record<string, unknown>);
          batch.set(doc(db, 'settings', 'default'), clean, { merge: true });
          ops++;
        } else if (key === 'radioSettings' && overrides.radioSettings) {
          const clean = sanitizeFirestorePayload(overrides.radioSettings as unknown as Record<string, unknown>);
          batch.set(doc(db, 'radio_settings', 'default'), clean, { merge: true });
          ops++;
        } else {
          const colName = mapping[key];
          const list = overrides[key];
          if (colName && Array.isArray(list)) {
            for (const entry of list.slice(0, 60)) {
              const item = entry as { id?: string };
              if (!item?.id) continue;
              const clean = sanitizeFirestorePayload(item as unknown as Record<string, unknown>);
              batch.set(doc(db, colName, item.id), clean, { merge: true });
              ops++;
            }
          }
        }
      }

      if (ops > 0) {
        await batch.commit();
      }
      clearPendingSyncKeys();
    } catch (err) {
      console.warn('Sincronização pendente Firestore:', err instanceof Error ? err.message : err);
    }
  }, []);

  const refreshPublicData = useCallback(
    async (force = false) => {
      setLoadingData(true);
      try {
        const cache = readFirestoreCacheStore();
        const now = Date.now();
        const newsFresh =
          !force &&
          typeof cache.newsFetchedAt === 'number' &&
          now - cache.newsFetchedAt < NEWS_CACHE_TTL_MS &&
          Array.isArray(cache.slices.news) &&
          cache.slices.news.length > 0;
        const catalogFresh =
          !force &&
          typeof cache.catalogFetchedAt === 'number' &&
          now - cache.catalogFetchedAt < CATALOG_CACHE_TTL_MS;

        if (newsFresh && catalogFresh) {
          setLoadingData(false);
          return;
        }

        const newsRes = newsFresh
          ? { docs: cache.slices.news || [], ok: true }
          : await fetchCollectionSafe<Record<string, unknown>>('news', [
              where('status', '==', 'published'),
              limit(100),
            ]);

        if (newsRes.ok) {
          setFirestoreQuotaExceeded(false);
          setLastFirestoreError(null);
        }

        const normalizedNewsDocs = newsRes.docs.map((docItem) =>
          normalizeNewsArticle(docItem as unknown as Record<string, unknown>)
        );

        let catDocs = cache.slices.categories || [];
        let vidDocs = cache.slices.videos || [];
        let radioSetDocs = cache.slices.radioSettings ? [cache.slices.radioSettings] : [];
        let radioProgDocs = cache.slices.radioPrograms || [];
        let socialDocs = cache.slices.socialLinks || [];
        let compDocs = cache.slices.companies || [];
        let adDocs = cache.slices.advertisements || [];
        let planDocs = cache.slices.plans || [];
        let jobDocs = cache.slices.jobs || [];
        let tourDocs = cache.slices.tourism || [];
        let restDocs = cache.slices.restaurants || [];
        let menuDocs = cache.slices.menus || [];
        let classDocs = cache.slices.classifieds || [];
        let bannerDocs = cache.slices.banners || [];
        let srvDocs = cache.slices.publicServices || [];
        let settingsDocs = cache.slices.settings ? [cache.slices.settings] : [];
        let commentDocs = cache.slices.comments || [];
        let catalogReadOk = false;

        if (!catalogFresh) {
          const [
            cRes,
            vRes,
            rsRes,
            rpRes,
            soRes,
            coRes,
            adRes,
            plRes,
            jbRes,
            trRes,
            rtRes,
            mnRes,
            clRes,
            bnRes,
            svRes,
            stRes,
            cmRes,
          ] = await Promise.all([
            fetchCollectionSafe<Category>('categories', [where('active', '==', true), limit(40)]),
            fetchCollectionSafe<VideoItem>('videos', [where('status', '==', 'published'), limit(30)]),
            fetchCollectionSafe<RadioSettings>('radio_settings', [limit(3)]),
            fetchCollectionSafe<RadioProgram>('radio_programs', [where('active', '==', true), limit(25)]),
            fetchCollectionSafe<SocialLink>('social_links', [where('active', '==', true), limit(15)]),
            fetchCollectionSafe<Company>('companies', [where('status', '==', 'active'), limit(80)]),
            fetchCollectionSafe<Advertisement>('advertisements', [where('status', '==', 'active'), limit(30)]),
            fetchCollectionSafe<Plan>('plans', [where('active', '==', true), limit(15)]),
            fetchCollectionSafe<JobVacancy>('job_vacancies', [where('status', '==', 'active'), limit(40)]),
            fetchCollectionSafe<TourismSpot>('tourism', [where('status', '==', 'active'), limit(30)]),
            fetchCollectionSafe<Restaurant>('restaurants', [where('status', '==', 'active'), limit(35)]),
            fetchCollectionSafe<MenuItem>('menus', [where('available', '==', true), limit(100)]),
            fetchCollectionSafe<ClassifiedAd>('classifieds', [where('status', '==', 'active'), limit(50)]),
            fetchCollectionSafe<Banner>('banners', [where('active', '==', true), limit(20)]),
            fetchCollectionSafe<PublicService>('public_services', [where('active', '==', true), limit(40)]),
            fetchCollectionSafe<PortalSettings>('settings', [limit(3)]),
            fetchCollectionSafe<CommentItem>('comments', [where('status', '==', 'approved'), limit(60)]),
          ]);

          catalogReadOk = cRes.ok || stRes.ok || coRes.ok;
          if (cRes.ok) catDocs = cRes.docs;
          if (vRes.ok) vidDocs = vRes.docs;
          if (rsRes.ok) radioSetDocs = rsRes.docs;
          if (rpRes.ok) radioProgDocs = rpRes.docs;
          if (soRes.ok) socialDocs = soRes.docs;
          if (coRes.ok) compDocs = coRes.docs;
          if (adRes.ok) adDocs = adRes.docs;
          if (plRes.ok) planDocs = plRes.docs;
          if (jbRes.ok) jobDocs = jbRes.docs;
          if (trRes.ok) tourDocs = trRes.docs;
          if (rtRes.ok) restDocs = rtRes.docs;
          if (mnRes.ok) menuDocs = mnRes.docs;
          if (clRes.ok) classDocs = clRes.docs;
          if (bnRes.ok) bannerDocs = bnRes.docs;
          if (svRes.ok) srvDocs = svRes.docs;
          if (stRes.ok) settingsDocs = stRes.docs;
          if (cmRes.ok) commentDocs = cmRes.docs;
        }

        const cacheUpdate: Partial<PortalState> = {};
        if (newsRes.ok && normalizedNewsDocs.length > 0) {
          cacheUpdate.news = sortNewsNewestFirst(normalizedNewsDocs);
        }
        if (catalogReadOk) {
          if (catDocs.length > 0) cacheUpdate.categories = catDocs;
          if (vidDocs.length > 0) cacheUpdate.videos = vidDocs;
          if (radioSetDocs[0]) cacheUpdate.radioSettings = radioSetDocs[0];
          if (radioProgDocs.length > 0) cacheUpdate.radioPrograms = radioProgDocs;
          if (socialDocs.length > 0) cacheUpdate.socialLinks = socialDocs;
          if (compDocs.length > 0) cacheUpdate.companies = hydrateCompanyDefaults(compDocs);
          if (adDocs.length > 0) cacheUpdate.advertisements = adDocs;
          if (planDocs.length > 0) cacheUpdate.plans = resolvePortalPlans(planDocs);
          if (jobDocs.length > 0) cacheUpdate.jobs = jobDocs;
          if (tourDocs.length > 0) cacheUpdate.tourism = tourDocs;
          if (restDocs.length > 0) cacheUpdate.restaurants = restDocs;
          if (menuDocs.length > 0) cacheUpdate.menus = menuDocs;
          if (classDocs.length > 0) cacheUpdate.classifieds = classDocs;
          if (bannerDocs.length > 0) cacheUpdate.banners = bannerDocs;
          if (srvDocs.length > 0) cacheUpdate.publicServices = srvDocs;
          if (settingsDocs[0]) cacheUpdate.settings = settingsDocs[0];
          if (commentDocs.length > 0) cacheUpdate.comments = commentDocs;
        }
        if (Object.keys(cacheUpdate).length > 0 || newsRes.ok || catalogReadOk) {
          writeFirestoreCacheSlices(cacheUpdate, {
            ...(newsRes.ok ? { newsFetchedAt: now } : {}),
            ...(catalogReadOk ? { catalogFetchedAt: now } : {}),
          });
        }

        const pendingKeys = readPendingSyncKeys();
        const hasFirestoreContent =
          normalizedNewsDocs.length > 0 || catDocs.length > 0 || settingsDocs.length > 0;
        setFirestoreSeeded(hasFirestoreContent);

        const resolvedRadio =
          !pendingKeys.has('radioSettings') && radioSetDocs[0]
            ? radioSetDocs[0]
            : readLocalOverride('radioSettings') || radioSetDocs[0] || DEFAULT_RADIO_SETTINGS;
        setRadioContextSettings(resolvedRadio);

        const localNewsOverride = readLocalOverride('news');

        setState((prev) => {
          let nextNews = prev.news;
          if (newsRes.ok && normalizedNewsDocs.length > 0) {
            if (pendingKeys.has('news') && Array.isArray(localNewsOverride) && localNewsOverride.length > 0) {
              nextNews = mergeNewsLists(
                localNewsOverride.map((n) => normalizeNewsArticle(n as unknown as Record<string, unknown>)),
                normalizedNewsDocs
              );
            } else {
              nextNews = sortNewsNewestFirst(normalizedNewsDocs);
            }
          }

          return {
            ...prev,
            news: nextNews,
            categories: !pendingKeys.has('categories') && catDocs.length > 0 ? catDocs : prev.categories,
            videos: !pendingKeys.has('videos') && vidDocs.length > 0 ? vidDocs : prev.videos,
            radioSettings: resolvedRadio,
            radioPrograms: !pendingKeys.has('radioPrograms') && radioProgDocs.length > 0 ? radioProgDocs : prev.radioPrograms,
            socialLinks: !pendingKeys.has('socialLinks') && socialDocs.length > 0 ? socialDocs : prev.socialLinks,
            companies:
              !pendingKeys.has('companies') && compDocs.length > 0
                ? hydrateCompanyDefaults(compDocs)
                : prev.companies,
            advertisements: !pendingKeys.has('advertisements') && adDocs.length > 0 ? adDocs : prev.advertisements,
            plans:
              !pendingKeys.has('plans') && planDocs.length > 0
                ? resolvePortalPlans(planDocs)
                : prev.plans,
            jobs: !pendingKeys.has('jobs') && jobDocs.length > 0 ? jobDocs : prev.jobs,
            tourism: !pendingKeys.has('tourism') && tourDocs.length > 0 ? tourDocs : prev.tourism,
            restaurants: !pendingKeys.has('restaurants') && restDocs.length > 0 ? restDocs : prev.restaurants,
            menus: !pendingKeys.has('menus') && menuDocs.length > 0 ? menuDocs : prev.menus,
            classifieds: !pendingKeys.has('classifieds') && classDocs.length > 0 ? classDocs : prev.classifieds,
            banners: !pendingKeys.has('banners') && bannerDocs.length > 0 ? bannerDocs : prev.banners,
            publicServices:
              !pendingKeys.has('publicServices') && srvDocs.length >= DEFAULT_PUBLIC_SERVICES.length - 1
                ? srvDocs
                : prev.publicServices,
            settings:
              !pendingKeys.has('settings') && settingsDocs[0]
                ? {
                    ...settingsDocs[0],
                    logoUrl: resolveBrandLogoUrl(settingsDocs[0].logoUrl),
                    email: resolveOfficialEmail(settingsDocs[0].email),
                    pixKey: resolvePixKey(settingsDocs[0].pixKey),
                    pixHolder: resolvePixHolder(settingsDocs[0].pixHolder),
                  }
                : prev.settings,
            comments: !pendingKeys.has('comments') && commentDocs.length > 0 ? commentDocs : prev.comments,
          };
        });
      } finally {
        setLoadingData(false);
      }
    },
    [fetchCollectionSafe, setRadioContextSettings]
  );

  const refreshAdminData = useCallback(
    async (force = false) => {
      if (!auth.currentUser) return;
      const cache = readFirestoreCacheStore();
      const now = Date.now();
      if (!force && typeof cache.adminFetchedAt === 'number' && now - cache.adminFetchedAt < ADMIN_CACHE_TTL_MS) {
        return;
      }

      try {
        const [
          allNewsRes,
          allMediaRes,
          allSubsRes,
          allPayRes,
          allLeadsRes,
          allContactsRes,
          allResumesRes,
          allUsersRes,
          allLogsRes,
          allEventsRes,
          allCommentsRes,
          allCompaniesRes,
          allBannersRes,
          allAdsRes,
          allJobsRes,
          allClassifiedsRes,
          allPlansRes,
        ] = await Promise.all([
          fetchCollectionSafe<Record<string, unknown>>('news', [limit(150)]),
          fetchCollectionSafe<MediaAsset>('media', [limit(120)]),
          fetchCollectionSafe<Subscription>('subscriptions', [limit(60)]),
          fetchCollectionSafe<Payment>('payments', [limit(80)]),
          fetchCollectionSafe<CommercialLead>('commercial_leads', [limit(80)]),
          fetchCollectionSafe<ContactMessage>('contacts', [limit(60)]),
          fetchCollectionSafe<Resume>('resumes', [limit(60)]),
          fetchCollectionSafe<UserProfile>('users', [limit(60)]),
          fetchCollectionSafe<AuditLog>('audit_logs', [limit(80)]),
          fetchCollectionSafe<AnalyticsEvent>('analytics_events', [limit(150)]),
          fetchCollectionSafe<CommentItem>('comments', [limit(80)]),
          fetchCollectionSafe<Company>('companies', [limit(100)]),
          fetchCollectionSafe<Banner>('banners', [limit(40)]),
          fetchCollectionSafe<Advertisement>('advertisements', [limit(50)]),
          fetchCollectionSafe<JobVacancy>('job_vacancies', [limit(60)]),
          fetchCollectionSafe<ClassifiedAd>('classifieds', [limit(80)]),
          fetchCollectionSafe<Plan>('plans', [limit(30)]),
        ]);

        const normalizedAdminNews = allNewsRes.docs.map((n) =>
          normalizeNewsArticle(n as unknown as Record<string, unknown>)
        );

        if (allNewsRes.ok) {
          writeFirestoreCacheSlices(
            normalizedAdminNews.length > 0 ? { news: sortNewsNewestFirst(normalizedAdminNews) } : {},
            { adminFetchedAt: now }
          );
        }

        const pendingKeys = readPendingSyncKeys();
        const localNewsOverride = readLocalOverride('news');

        setState((prev) => {
          let nextAdminNews = prev.news;
          if (allNewsRes.ok && normalizedAdminNews.length > 0) {
            if (pendingKeys.has('news') && Array.isArray(localNewsOverride) && localNewsOverride.length > 0) {
              nextAdminNews = mergeNewsLists(
                localNewsOverride.map((n) => normalizeNewsArticle(n as unknown as Record<string, unknown>)),
                normalizedAdminNews
              );
            } else {
              nextAdminNews = sortNewsNewestFirst(normalizedAdminNews);
            }
          }

          return {
            ...prev,
            news: nextAdminNews,
          media: allMediaRes.ok ? allMediaRes.docs : prev.media,
          subscriptions: allSubsRes.ok ? allSubsRes.docs : prev.subscriptions,
          payments: allPayRes.ok ? allPayRes.docs : prev.payments,
          commercialLeads: allLeadsRes.ok ? allLeadsRes.docs : prev.commercialLeads,
          contacts: allContactsRes.ok ? allContactsRes.docs : prev.contacts,
          resumes: allResumesRes.ok ? allResumesRes.docs : prev.resumes,
          users: allUsersRes.ok ? allUsersRes.docs : prev.users,
          auditLogs: allLogsRes.ok ? allLogsRes.docs : prev.auditLogs,
          analyticsEvents: allEventsRes.ok ? allEventsRes.docs : prev.analyticsEvents,
          comments: allCommentsRes.ok ? allCommentsRes.docs : prev.comments,
          companies:
            allCompaniesRes.ok && allCompaniesRes.docs.length > 0
              ? hydrateCompanyDefaults(allCompaniesRes.docs)
              : prev.companies,
          banners: allBannersRes.ok ? allBannersRes.docs : prev.banners,
          advertisements: allAdsRes.ok ? allAdsRes.docs : prev.advertisements,
          jobs: allJobsRes.ok && allJobsRes.docs.length > 0 ? allJobsRes.docs : prev.jobs,
          classifieds:
            allClassifiedsRes.ok && allClassifiedsRes.docs.length > 0
              ? allClassifiedsRes.docs
              : prev.classifieds,
          plans:
            allPlansRes.ok && allPlansRes.docs.length > 0
              ? resolvePortalPlans(allPlansRes.docs)
              : prev.plans,
          };
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'admin_collections');
      }
    },
    [fetchCollectionSafe]
  );

  // Restore server cookie session on reload without storing raw tokens in web storage
  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth/me', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.user) return;
        setAdminSessionState((prev) =>
          prev || {
            email: data.user.email,
            role: data.user.role || 'SUPERADMINISTRADOR',
            token: data.token || '',
            mode: 'server',
          }
        );
      })
      .catch(() => {});

    // Also pull shared server/Vercel-Blob sync snapshot without overwriting fresher real Firestore news
    fetch('/api/portal-sync')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.slices || typeof data.slices !== 'object') return;
        const slices = data.slices as Partial<PortalState>;
        if (Object.keys(slices).length === 0) return;

        setState((prev) => {
          const incomingNews = Array.isArray(slices.news)
            ? slices.news.map((n) => normalizeNewsArticle(n as unknown as Record<string, unknown>))
            : null;
          const mergedNews = incomingNews
            ? mergeNewsLists(
                incomingNews,
                hasCustomRealNews(prev.news) ? prev.news : []
              )
            : prev.news;

          const normalizedSlices: Partial<PortalState> = {
            ...slices,
            ...(incomingNews ? { news: mergedNews } : {}),
            ...(Array.isArray(slices.companies)
              ? { companies: hydrateCompanyDefaults(slices.companies) }
              : {}),
          };
          return { ...prev, ...normalizedSlices };
        });

        if (slices.radioSettings) {
          setRadioContextSettings(slices.radioSettings);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [setRadioContextSettings]);

  // Real-time cross-tab sync (BroadcastChannel + localStorage event)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let channel: BroadcastChannel | null = null;

    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = (evt) => {
        const msg = evt.data as { type?: string; key?: keyof PortalState; value?: unknown };
        if (msg?.type === 'slice_update' && msg.key) {
          const nextValue =
            msg.key === 'news' && Array.isArray(msg.value)
              ? sortNewsNewestFirst(
                  (msg.value as unknown[]).map((n) =>
                    normalizeNewsArticle(n as Record<string, unknown>)
                  )
                )
              : msg.key === 'companies' && Array.isArray(msg.value)
              ? hydrateCompanyDefaults(msg.value as Company[])
              : msg.value;
          setState((prev) => ({ ...prev, [msg.key!]: nextValue }));
          if (msg.key === 'radioSettings' && msg.value) {
            setRadioContextSettings(msg.value as RadioSettings);
          }
        }
      };
    }

    const onStorage = (evt: StorageEvent) => {
      if (evt.key !== LOCAL_STATE_KEY || !evt.newValue) return;
      try {
        const parsed = JSON.parse(evt.newValue) as Partial<PortalState>;
        const normalized: Partial<PortalState> = {
          ...parsed,
          ...(Array.isArray(parsed.news)
            ? {
                news: sortNewsNewestFirst(
                  parsed.news.map((n) =>
                    normalizeNewsArticle(n as unknown as Record<string, unknown>)
                  )
                ),
              }
            : {}),
          ...(Array.isArray(parsed.companies)
            ? { companies: hydrateCompanyDefaults(parsed.companies) }
            : {}),
        };
        setState((prev) => ({ ...prev, ...normalized }));
        if (parsed.radioSettings) {
          setRadioContextSettings(parsed.radioSettings);
        }
      } catch {
        // ignore parse errors
      }
    };

    window.addEventListener('storage', onStorage);
    return () => {
      channel?.close();
      window.removeEventListener('storage', onStorage);
    };
  }, [setRadioContextSettings]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        try {
          const token = await user.getIdToken();
          setAdminSession({
            email: user.email || 'admin@folhaserranatv',
            role: 'SUPERADMINISTRADOR',
            token,
            mode: 'firebase',
          });
          if (
            user.email === 'admin@x.com' ||
            user.email === 'jonasthugsantos@gmail.com' ||
            user.email === 'jonasjessicalove@gmail.com' ||
            user.uid === 'HOtYNAoDj7M0ZfZh3B3ogzVA7FL2'
          ) {
            await setDoc(
              doc(db, 'admins', user.uid),
              {
                uid: user.uid,
                email: user.email || 'admin@x.com',
                role: 'SUPERADMINISTRADOR',
                active: true,
                createdAt: new Date().toISOString(),
              },
              { merge: true }
            ).catch(() => {});
          }
          await flushPendingOverridesToFirestore();
        } catch {
          // ignore token fetch error
        }
        if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
          void refreshAdminData();
        }
      }
    });
    void refreshPublicData();
    return unsub;
  }, [flushPendingOverridesToFirestore, refreshAdminData, refreshPublicData, setAdminSession]);

  const trackEvent = useCallback(
    (eventType: AnalyticsEvent['eventType'], path: string, targetId?: string) => {
      const device: AnalyticsEvent['device'] =
        typeof window !== 'undefined' && window.innerWidth < 768
          ? 'mobile'
          : typeof window !== 'undefined' && window.innerWidth < 1024
          ? 'tablet'
          : 'desktop';

      const event: AnalyticsEvent = {
        id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        eventType,
        path: path.slice(0, 300),
        ...(targetId ? { targetId } : {}),
        device,
        source: typeof document !== 'undefined' && document.referrer ? document.referrer.slice(0, 120) : 'direto',
        sessionId: getSessionId(),
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        analyticsEvents: [event, ...prev.analyticsEvents].slice(0, 500),
      }));

      if (auth.currentUser) {
        try {
          const ref = doc(db, 'analytics_events', event.id!);
          const payload = sanitizeFirestorePayload(event as unknown as Record<string, unknown>);
          void setDoc(ref, payload).catch(() => {});
        } catch {
          // never crash UI rendering on background analytics write
        }
      }
    },
    []
  );

  useEffect(() => {
    registerTracker((evt) => {
      trackEvent(evt, typeof window !== 'undefined' ? window.location.pathname : '/web-radio');
    });
  }, [registerTracker, trackEvent]);

  const logAudit = useCallback(
    async (
      action: string,
      module: string,
      details: string,
      severity: AuditLog['severity'] = 'info'
    ) => {
      const id = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const entry: AuditLog = {
        id,
        actorEmail: firebaseUser?.email || adminSession?.email || 'sistema',
        actorId: firebaseUser?.uid || 'server-session',
        action: action.slice(0, 120),
        module: module.slice(0, 80),
        details: details.slice(0, 1000),
        severity,
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        auditLogs: [entry, ...prev.auditLogs].slice(0, 200),
      }));

      if (auth.currentUser) {
        try {
          const payload = sanitizeFirestorePayload(entry as unknown as Record<string, unknown>);
          await setDoc(doc(db, 'audit_logs', id), payload);
        } catch (err) {
          console.warn('Audit log Firestore skip:', err);
        }
      }
    },
    [adminSession?.email, firebaseUser?.email, firebaseUser?.uid]
  );

  const saveItem = useCallback(
    async <T extends { id?: string }>(
      collectionName: string,
      stateKey: keyof PortalState,
      item: T,
      auditAction?: string
    ): Promise<T> => {
      const id = item.id || `${collectionName}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const withId = { ...item, id };
      let nextListForSync: unknown = null;

      setState((prev) => {
        const list = prev[stateKey];
        if (Array.isArray(list)) {
          const exists = list.some((x: any) => x.id === id);
          const rawUpdated = exists
            ? list.map((x: any) => (x.id === id ? withId : x))
            : [withId, ...list];
          const updated =
            stateKey === 'news'
              ? sortNewsNewestFirst(
                  rawUpdated.map((n) =>
                    normalizeNewsArticle(n as unknown as Record<string, unknown>)
                  )
                )
              : rawUpdated;
          nextListForSync = updated;
          writeLocalOverride(stateKey, updated as PortalState[typeof stateKey]);
          writeFirestoreCacheSlices(
            { [stateKey]: updated } as Partial<PortalState>,
            stateKey === 'news' ? { newsFetchedAt: Date.now() } : undefined
          );
          broadcastSliceUpdate(stateKey, updated);
          if (stateKey === 'plans') {
            try {
              localStorage.setItem('fstv_plans_local', JSON.stringify(updated));
            } catch {
              // ignore storage quota errors
            }
          }
          if (stateKey === 'companies') {
            try {
              localStorage.setItem('fstv_companies_local', JSON.stringify(updated));
            } catch {
              // ignore storage quota errors
            }
          }
          return { ...prev, [stateKey]: updated };
        }
        return prev;
      });

      if (nextListForSync !== null && adminSession?.token) {
        void pushServerSyncSlice(stateKey, nextListForSync);
      }

      if (auth.currentUser) {
        try {
          const payload = sanitizeFirestorePayload(withId as unknown as Record<string, unknown>);
          await setDoc(doc(db, collectionName, id), payload, { merge: true });
        } catch (err) {
          if (isQuotaExceededError(err)) {
            markPendingSyncKey(stateKey);
            setFirestoreQuotaExceeded(true);
            setLastFirestoreError(
              'Cota diária gratuita do Firestore atingida; alteração salva localmente e no servidor para sincronização.'
            );
          } else {
            handleFirestoreError(err, OperationType.WRITE, `${collectionName}/${id}`);
          }
        }
      } else {
        markPendingSyncKey(stateKey);
        if (nextListForSync !== null && !adminSession?.token) {
          void pushServerSyncSlice(stateKey, nextListForSync);
        }
      }

      if (auditAction) {
        void logAudit(auditAction, collectionName, `Registro ${id} salvo.`);
      }
      return withId;
    },
    [adminSession?.token, logAudit, pushServerSyncSlice]
  );

  const deleteItem = useCallback(
    async (
      collectionName: string,
      stateKey: keyof PortalState,
      id: string,
      auditAction?: string
    ) => {
      let nextListForSync: unknown = null;
      setState((prev) => {
        const list = prev[stateKey];
        if (Array.isArray(list)) {
          const updated = list.filter((x: any) => x.id !== id);
          nextListForSync = updated;
          writeLocalOverride(stateKey, updated as PortalState[typeof stateKey]);
          writeFirestoreCacheSlices(
            { [stateKey]: updated } as Partial<PortalState>,
            stateKey === 'news' ? { newsFetchedAt: Date.now() } : undefined
          );
          broadcastSliceUpdate(stateKey, updated);
          if (stateKey === 'plans') {
            try {
              localStorage.setItem('fstv_plans_local', JSON.stringify(updated));
            } catch {
              // ignore storage errors
            }
          }
          if (stateKey === 'companies') {
            try {
              localStorage.setItem('fstv_companies_local', JSON.stringify(updated));
            } catch {
              // ignore storage errors
            }
          }
          return { ...prev, [stateKey]: updated };
        }
        return prev;
      });

      if (nextListForSync !== null && adminSession?.token) {
        void pushServerSyncSlice(stateKey, nextListForSync);
      }

      if (auth.currentUser) {
        try {
          await deleteDoc(doc(db, collectionName, id));
        } catch (err) {
          if (isQuotaExceededError(err)) {
            markPendingSyncKey(stateKey);
            setFirestoreQuotaExceeded(true);
          } else {
            handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${id}`);
          }
        }
      } else {
        markPendingSyncKey(stateKey);
        if (nextListForSync !== null && !adminSession?.token) {
          void pushServerSyncSlice(stateKey, nextListForSync);
        }
      }

      if (auditAction) {
        void logAudit(auditAction, collectionName, `Registro ${id} removido.`, 'warning');
      }
    },
    [adminSession?.token, logAudit, pushServerSyncSlice]
  );

  const importNewsBatch = useCallback(
    async (articles: NewsArticle[]): Promise<{ imported: number }> => {
      const normalized = articles
        .filter((a) => a && typeof a.title === 'string' && a.title.trim().length >= 3)
        .map((a, index) => {
          const base = normalizeNewsArticle(a as unknown as Record<string, unknown>);
          return {
            ...base,
            id: base.id || `news-imp-${Date.now()}-${index}`,
          };
        });

      if (normalized.length === 0) return { imported: 0 };

      let mergedForSync: NewsArticle[] = [];
      setState((prev) => {
        mergedForSync = mergeNewsLists(normalized, prev.news);
        writeLocalOverride('news', mergedForSync);
        writeFirestoreCacheSlices({ news: mergedForSync }, { newsFetchedAt: Date.now() });
        broadcastSliceUpdate('news', mergedForSync);
        return { ...prev, news: mergedForSync };
      });

      if (adminSession?.token) {
        void pushServerSyncSlice('news', mergedForSync);
      }

      if (auth.currentUser) {
        try {
          const batch = writeBatch(db);
          for (const item of normalized.slice(0, 60)) {
            const clean = sanitizeFirestorePayload(item as unknown as Record<string, unknown>);
            batch.set(doc(db, 'news', item.id!), clean, { merge: true });
          }
          await batch.commit();
        } catch (err) {
          if (isQuotaExceededError(err)) {
            markPendingSyncKey('news');
            setFirestoreQuotaExceeded(true);
          } else {
            console.warn('Importação em lote Firestore:', err);
          }
        }
      } else {
        markPendingSyncKey('news');
      }

      void logAudit(
        'Importar notícias (JSON)',
        'news',
        `${normalized.length} notícia(s) importadas para o portal.`
      );
      return { imported: normalized.length };
    },
    [adminSession?.token, logAudit, pushServerSyncSlice]
  );

  const saveSettings = useCallback(
    async (next: PortalSettings) => {
      const updated = { ...next, id: 'default', updatedAt: new Date().toISOString() };
      writeLocalOverride('settings', updated);
      writeFirestoreCacheSlices({ settings: updated }, { catalogFetchedAt: Date.now() });
      broadcastSliceUpdate('settings', updated);
      setState((prev) => ({ ...prev, settings: updated }));

      if (auth.currentUser) {
        try {
          const payload = sanitizeFirestorePayload(updated as unknown as Record<string, unknown>);
          await setDoc(doc(db, 'settings', 'default'), payload, { merge: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'settings/default');
        }
      } else {
        markPendingSyncKey('settings');
        void pushServerSyncSlice('settings', updated);
      }
      void logAudit('Atualizar configurações gerais', 'settings', 'Configurações do portal atualizadas.');
    },
    [logAudit, pushServerSyncSlice]
  );

  const saveRadioSettings = useCallback(
    async (next: RadioSettings) => {
      const updated = { ...next, id: 'default', updatedAt: new Date().toISOString() };
      writeLocalOverride('radioSettings', updated);
      writeFirestoreCacheSlices({ radioSettings: updated }, { catalogFetchedAt: Date.now() });
      broadcastSliceUpdate('radioSettings', updated);
      setState((prev) => ({ ...prev, radioSettings: updated }));
      setRadioContextSettings(updated);

      if (auth.currentUser) {
        try {
          const payload = sanitizeFirestorePayload(updated as unknown as Record<string, unknown>);
          await setDoc(doc(db, 'radio_settings', 'default'), payload, { merge: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'radio_settings/default');
        }
      } else {
        markPendingSyncKey('radioSettings');
        void pushServerSyncSlice('radioSettings', updated);
      }
      void logAudit('Atualizar Rádio Web', 'radio_settings', `Streaming: ${updated.streamUrl}`);
    },
    [logAudit, pushServerSyncSlice, setRadioContextSettings]
  );

  const seedInitialFirestore = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (!auth.currentUser) {
      return {
        ok: false,
        message: 'Entre com Google ou conta Firebase verificada para sincronizar os registros iniciais no Firestore.',
      };
    }

    try {
      const existingNewsSnap = await getDocs(query(collection(db, 'news'), limit(1)));
      const batch = writeBatch(db);
      const addDocToBatch = (col: string, id: string, data: Record<string, unknown>) => {
        const clean = sanitizeFirestorePayload(data);
        batch.set(doc(db, col, id), clean, { merge: true });
      };

      addDocToBatch('settings', 'default', DEFAULT_SETTINGS as unknown as Record<string, unknown>);
      addDocToBatch('radio_settings', 'default', DEFAULT_RADIO_SETTINGS as unknown as Record<string, unknown>);
      DEFAULT_CATEGORIES.forEach((c) => addDocToBatch('categories', c.id!, c as unknown as Record<string, unknown>));
      if (existingNewsSnap.empty) {
        DEFAULT_NEWS.forEach((n) => addDocToBatch('news', n.id!, n as unknown as Record<string, unknown>));
      }
      DEFAULT_RADIO_PROGRAMS.forEach((p) => addDocToBatch('radio_programs', p.id!, p as unknown as Record<string, unknown>));
      DEFAULT_SOCIAL_LINKS.forEach((s) => addDocToBatch('social_links', s.id!, s as unknown as Record<string, unknown>));
      DEFAULT_PLANS.forEach((pl) => addDocToBatch('plans', pl.id!, pl as unknown as Record<string, unknown>));
      DEFAULT_COMPANIES.forEach((co) => addDocToBatch('companies', co.id!, co as unknown as Record<string, unknown>));
      DEFAULT_TOURISM.forEach((t) => addDocToBatch('tourism', t.id!, t as unknown as Record<string, unknown>));
      DEFAULT_RESTAURANTS.forEach((r) => addDocToBatch('restaurants', r.id!, r as unknown as Record<string, unknown>));
      DEFAULT_MENUS.forEach((m) => addDocToBatch('menus', m.id!, m as unknown as Record<string, unknown>));
      DEFAULT_JOBS.forEach((j) => addDocToBatch('job_vacancies', j.id!, j as unknown as Record<string, unknown>));
      DEFAULT_CLASSIFIEDS.forEach((cl) => addDocToBatch('classifieds', cl.id!, cl as unknown as Record<string, unknown>));
      DEFAULT_PUBLIC_SERVICES.forEach((sv) => addDocToBatch('public_services', sv.id!, sv as unknown as Record<string, unknown>));

      await batch.commit();
      setFirestoreSeeded(true);
      await refreshPublicData(true);
      return { ok: true, message: 'Estrutura inicial sincronizada com sucesso no Firebase Firestore!' };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
    }
  }, [refreshPublicData]);

  const signInWithGoogleAdmin = useCallback(async () => {
    const result = await signInWithPopup(auth, googleProvider);
    const u = result.user;
    setAdminSession({
      email: u.email || 'admin@folhaserranatv',
      role: 'SUPERADMINISTRADOR',
      token: await u.getIdToken(),
      mode: 'firebase',
    });
    void logAudit('Login Google Firebase', 'security', `Acesso administrativo por ${u.email}`, 'security');
    return u;
  }, [logAudit, setAdminSession]);

  const logoutAll = useCallback(async () => {
    setAdminSession(null);
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // ignore network errors
    }
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, [setAdminSession]);

  return (
    <PortalContext.Provider
      value={{
        state,
        authReady,
        firebaseUser,
        adminSession,
        isAdminAuthenticated,
        loadingData,
        firestoreSeeded,
        firestoreQuotaExceeded,
        lastFirestoreError,
        setAdminSession,
        signInWithGoogleAdmin,
        logoutAll,
        refreshPublicData,
        refreshAdminData,
        saveItem,
        deleteItem,
        saveSettings,
        saveRadioSettings,
        seedInitialFirestore,
        importNewsBatch,
        trackEvent,
        logAudit,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
};

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error('usePortal deve ser usado dentro de PortalProvider');
  return ctx;
}
