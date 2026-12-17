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
} from '../data/seedCatalog';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { sortNewsNewestFirst } from '../utils/newsOrder';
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
const SYNC_CHANNEL_NAME = 'fstv_portal_sync';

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
  news: sortNewsNewestFirst(readLocalOverride('news') ?? DEFAULT_NEWS),
  categories: readLocalOverride('categories') ?? DEFAULT_CATEGORIES,
  media: readLocalOverride('media') ?? [],
  videos: readLocalOverride('videos') ?? DEFAULT_VIDEOS,
  radioSettings: readLocalOverride('radioSettings') ?? DEFAULT_RADIO_SETTINGS,
  radioPrograms: readLocalOverride('radioPrograms') ?? DEFAULT_RADIO_PROGRAMS,
  socialLinks: readLocalOverride('socialLinks') ?? DEFAULT_SOCIAL_LINKS,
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
    if (Array.isArray(overridden) && overridden.length > 0) return overridden;
    try {
      const saved = typeof window !== 'undefined' ? localStorage.getItem('fstv_plans_local') : null;
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore local storage read errors
    }
    return DEFAULT_PLANS;
  })(),
  subscriptions: [],
  payments: [],
  jobs: readLocalOverride('jobs') ?? DEFAULT_JOBS,
  resumes: [],
  tourism: readLocalOverride('tourism') ?? DEFAULT_TOURISM,
  restaurants: readLocalOverride('restaurants') ?? DEFAULT_RESTAURANTS,
  menus: readLocalOverride('menus') ?? DEFAULT_MENUS,
  classifieds: readLocalOverride('classifieds') ?? DEFAULT_CLASSIFIEDS,
  banners: readLocalOverride('banners') ?? DEFAULT_BANNERS,
  contacts: readLocalOverride('contacts') ?? [],
  commercialLeads: readLocalOverride('commercialLeads') ?? [],
  comments: readLocalOverride('comments') ?? [],
  publicServices: readLocalOverride('publicServices') ?? DEFAULT_PUBLIC_SERVICES,
  settings: (() => {
    const raw = readLocalOverride('settings') ?? DEFAULT_SETTINGS;
    return {
      ...raw,
      logoUrl: resolveBrandLogoUrl(raw.logoUrl),
      email: resolveOfficialEmail(raw.email),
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
  setAdminSession: (session: AdminSessionUser | null) => void;
  signInWithGoogleAdmin: () => Promise<User | null>;
  logoutAll: () => Promise<void>;
  refreshPublicData: () => Promise<void>;
  refreshAdminData: () => Promise<void>;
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
  const { setSettings: setRadioContextSettings, registerTracker } = useRadio();

  const setAdminSession = useCallback((session: AdminSessionUser | null) => {
    setAdminSessionState(session);
  }, []);

  const isAdminAuthenticated = Boolean(adminSession || firebaseUser);

  const fetchCollectionSafe = useCallback(
    async <T,>(path: string, constraints: any[] = [limit(100)]): Promise<T[]> => {
      try {
        const q = query(collection(db, path), ...constraints);
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
      } catch (err) {
        console.warn(`Leitura Firestore em ${path}:`, err instanceof Error ? err.message : err);
        return [];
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

  const refreshPublicData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [
        newsDocs,
        catDocs,
        vidDocs,
        radioSetDocs,
        radioProgDocs,
        socialDocs,
        compDocs,
        adDocs,
        planDocs,
        jobDocs,
        tourDocs,
        restDocs,
        menuDocs,
        classDocs,
        bannerDocs,
        srvDocs,
        settingsDocs,
        commentDocs,
      ] = await Promise.all([
        fetchCollectionSafe<NewsArticle>('news', [where('status', '==', 'published'), limit(250)]),
        fetchCollectionSafe<Category>('categories', [where('active', '==', true), limit(50)]),
        fetchCollectionSafe<VideoItem>('videos', [where('status', '==', 'published'), limit(40)]),
        fetchCollectionSafe<RadioSettings>('radio_settings', [limit(5)]),
        fetchCollectionSafe<RadioProgram>('radio_programs', [where('active', '==', true), limit(30)]),
        fetchCollectionSafe<SocialLink>('social_links', [where('active', '==', true), limit(15)]),
        fetchCollectionSafe<Company>('companies', [where('status', '==', 'active'), limit(100)]),
        fetchCollectionSafe<Advertisement>('advertisements', [where('status', '==', 'active'), limit(40)]),
        fetchCollectionSafe<Plan>('plans', [where('active', '==', true), limit(20)]),
        fetchCollectionSafe<JobVacancy>('job_vacancies', [where('status', '==', 'active'), limit(60)]),
        fetchCollectionSafe<TourismSpot>('tourism', [where('status', '==', 'active'), limit(40)]),
        fetchCollectionSafe<Restaurant>('restaurants', [where('status', '==', 'active'), limit(50)]),
        fetchCollectionSafe<MenuItem>('menus', [where('available', '==', true), limit(150)]),
        fetchCollectionSafe<ClassifiedAd>('classifieds', [where('status', '==', 'active'), limit(80)]),
        fetchCollectionSafe<Banner>('banners', [where('active', '==', true), limit(30)]),
        fetchCollectionSafe<PublicService>('public_services', [where('active', '==', true), limit(60)]),
        fetchCollectionSafe<PortalSettings>('settings', [limit(5)]),
        fetchCollectionSafe<CommentItem>('comments', [where('status', '==', 'approved'), limit(100)]),
      ]);

      const pendingKeys = readPendingSyncKeys();
      const hasFirestoreContent =
        newsDocs.length > 0 || catDocs.length > 0 || settingsDocs.length > 0;
      setFirestoreSeeded(hasFirestoreContent);

      const resolvedRadio =
        !pendingKeys.has('radioSettings') && radioSetDocs[0]
          ? radioSetDocs[0]
          : readLocalOverride('radioSettings') || radioSetDocs[0] || DEFAULT_RADIO_SETTINGS;
      setRadioContextSettings(resolvedRadio);

      setState((prev) => ({
        ...prev,
        news:
          !pendingKeys.has('news') && newsDocs.length > 0
            ? sortNewsNewestFirst(newsDocs)
            : prev.news,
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
        plans: !pendingKeys.has('plans') && planDocs.length > 0 ? planDocs : prev.plans,
        jobs: !pendingKeys.has('jobs') && jobDocs.length > 0 ? jobDocs : prev.jobs,
        tourism: !pendingKeys.has('tourism') && tourDocs.length > 0 ? tourDocs : prev.tourism,
        restaurants: !pendingKeys.has('restaurants') && restDocs.length > 0 ? restDocs : prev.restaurants,
        menus: !pendingKeys.has('menus') && menuDocs.length > 0 ? menuDocs : prev.menus,
        classifieds: !pendingKeys.has('classifieds') && classDocs.length > 0 ? classDocs : prev.classifieds,
        banners: !pendingKeys.has('banners') && bannerDocs.length > 0 ? bannerDocs : prev.banners,
        publicServices: !pendingKeys.has('publicServices') && srvDocs.length > 0 ? srvDocs : prev.publicServices,
        settings:
          !pendingKeys.has('settings') && settingsDocs[0]
            ? {
                ...settingsDocs[0],
                logoUrl: resolveBrandLogoUrl(settingsDocs[0].logoUrl),
                email: resolveOfficialEmail(settingsDocs[0].email),
              }
            : prev.settings,
        comments: !pendingKeys.has('comments') && commentDocs.length > 0 ? commentDocs : prev.comments,
      }));
    } finally {
      setLoadingData(false);
    }
  }, [fetchCollectionSafe, setRadioContextSettings]);

  const refreshAdminData = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const [
        allNews,
        allMedia,
        allSubs,
        allPay,
        allLeads,
        allContacts,
        allResumes,
        allUsers,
        allLogs,
        allEvents,
        allComments,
        allCompanies,
        allBanners,
        allAds,
        allJobs,
        allClassifieds,
        allPlans,
      ] = await Promise.all([
        fetchCollectionSafe<NewsArticle>('news', [limit(250)]),
        fetchCollectionSafe<MediaAsset>('media', [limit(250)]),
        fetchCollectionSafe<Subscription>('subscriptions', [limit(100)]),
        fetchCollectionSafe<Payment>('payments', [limit(150)]),
        fetchCollectionSafe<CommercialLead>('commercial_leads', [limit(120)]),
        fetchCollectionSafe<ContactMessage>('contacts', [limit(100)]),
        fetchCollectionSafe<Resume>('resumes', [limit(100)]),
        fetchCollectionSafe<UserProfile>('users', [limit(100)]),
        fetchCollectionSafe<AuditLog>('audit_logs', [limit(150)]),
        fetchCollectionSafe<AnalyticsEvent>('analytics_events', [limit(500)]),
        fetchCollectionSafe<CommentItem>('comments', [limit(120)]),
        fetchCollectionSafe<Company>('companies', [limit(150)]),
        fetchCollectionSafe<Banner>('banners', [limit(60)]),
        fetchCollectionSafe<Advertisement>('advertisements', [limit(80)]),
        fetchCollectionSafe<JobVacancy>('job_vacancies', [limit(100)]),
        fetchCollectionSafe<ClassifiedAd>('classifieds', [limit(120)]),
        fetchCollectionSafe<Plan>('plans', [limit(50)]),
      ]);

      setState((prev) => ({
        ...prev,
        news: allNews.length > 0 ? sortNewsNewestFirst(allNews) : prev.news,
        media: allMedia,
        subscriptions: allSubs,
        payments: allPay,
        commercialLeads: allLeads,
        contacts: allContacts,
        resumes: allResumes,
        users: allUsers,
        auditLogs: allLogs,
        analyticsEvents: allEvents,
        comments: allComments,
        companies:
          allCompanies.length > 0 ? hydrateCompanyDefaults(allCompanies) : prev.companies,
        banners: allBanners,
        advertisements: allAds,
        jobs: allJobs.length > 0 ? allJobs : prev.jobs,
        classifieds: allClassifieds.length > 0 ? allClassifieds : prev.classifieds,
        plans: allPlans.length > 0 ? allPlans : prev.plans,
      }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin_collections');
    }
  }, [fetchCollectionSafe]);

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

    // Also pull shared server/Vercel-Blob sync snapshot if present
    fetch('/api/portal-sync')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.slices || typeof data.slices !== 'object') return;
        const slices = data.slices as Partial<PortalState>;
        if (Object.keys(slices).length === 0) return;
        const normalizedSlices: Partial<PortalState> = {
          ...slices,
          ...(Array.isArray(slices.news) ? { news: sortNewsNewestFirst(slices.news) } : {}),
          ...(Array.isArray(slices.companies)
            ? { companies: hydrateCompanyDefaults(slices.companies) }
            : {}),
        };
        setState((prev) => ({ ...prev, ...normalizedSlices }));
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
              ? sortNewsNewestFirst(msg.value as NewsArticle[])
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
          ...(Array.isArray(parsed.news) ? { news: sortNewsNewestFirst(parsed.news) } : {}),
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

  // Real-time Firestore onSnapshot subscriptions for live portal updates across all visitors
  useEffect(() => {
    const subscriptions: Array<{
      key: keyof PortalState;
      col: string;
      constraints: any[];
      single?: boolean;
    }> = [
      { key: 'news', col: 'news', constraints: [where('status', '==', 'published'), limit(250)] },
      { key: 'categories', col: 'categories', constraints: [where('active', '==', true), limit(50)] },
      { key: 'videos', col: 'videos', constraints: [where('status', '==', 'published'), limit(40)] },
      { key: 'radioSettings', col: 'radio_settings', constraints: [limit(5)], single: true },
      { key: 'radioPrograms', col: 'radio_programs', constraints: [where('active', '==', true), limit(30)] },
      { key: 'socialLinks', col: 'social_links', constraints: [where('active', '==', true), limit(15)] },
      { key: 'companies', col: 'companies', constraints: [where('status', '==', 'active'), limit(100)] },
      { key: 'advertisements', col: 'advertisements', constraints: [where('status', '==', 'active'), limit(40)] },
      { key: 'plans', col: 'plans', constraints: [where('active', '==', true), limit(20)] },
      { key: 'jobs', col: 'job_vacancies', constraints: [where('status', '==', 'active'), limit(60)] },
      { key: 'tourism', col: 'tourism', constraints: [where('status', '==', 'active'), limit(40)] },
      { key: 'restaurants', col: 'restaurants', constraints: [where('status', '==', 'active'), limit(50)] },
      { key: 'menus', col: 'menus', constraints: [where('available', '==', true), limit(150)] },
      { key: 'classifieds', col: 'classifieds', constraints: [where('status', '==', 'active'), limit(80)] },
      { key: 'banners', col: 'banners', constraints: [where('active', '==', true), limit(30)] },
      { key: 'publicServices', col: 'public_services', constraints: [where('active', '==', true), limit(60)] },
      { key: 'settings', col: 'settings', constraints: [limit(5)], single: true },
      { key: 'comments', col: 'comments', constraints: [where('status', '==', 'approved'), limit(100)] },
    ];

    const unsubscribers = subscriptions.map(({ key, col, constraints, single }) => {
      const q = query(collection(db, col), ...constraints);
      return onSnapshot(
        q,
        (snap) => {
          const pending = readPendingSyncKeys();
          if (pending.has(String(key))) return;
          const docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }));
          if (docs.length === 0) return;

          if (key === 'news' || key === 'categories' || key === 'settings') {
            setFirestoreSeeded(true);
          }

          if (single) {
            const first =
              key === 'settings'
                ? {
                    ...(docs[0] as PortalSettings),
                    logoUrl: resolveBrandLogoUrl((docs[0] as PortalSettings).logoUrl),
                    email: resolveOfficialEmail((docs[0] as PortalSettings).email),
                  }
                : (docs[0] as any);
            setState((prev) => ({ ...prev, [key]: first }));
            if (key === 'radioSettings') {
              setRadioContextSettings(first as RadioSettings);
            }
          } else {
            const nextDocs =
              key === 'news'
                ? sortNewsNewestFirst(docs as unknown as NewsArticle[])
                : key === 'companies'
                ? hydrateCompanyDefaults(docs as unknown as Company[])
                : docs;
            setState((prev) => ({ ...prev, [key]: nextDocs as any }));
          }
        },
        (err) => {
          console.warn(`Realtime Firestore em ${col}:`, err.message);
        }
      );
    });

    return () => {
      unsubscribers.forEach((unsub) => unsub());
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
        void refreshAdminData();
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
              ? sortNewsNewestFirst(rawUpdated as unknown as NewsArticle[])
              : rawUpdated;
          nextListForSync = updated;
          writeLocalOverride(stateKey, updated as PortalState[typeof stateKey]);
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

      if (auth.currentUser) {
        try {
          const payload = sanitizeFirestorePayload(withId as unknown as Record<string, unknown>);
          await setDoc(doc(db, collectionName, id), payload, { merge: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `${collectionName}/${id}`);
        }
      } else {
        markPendingSyncKey(stateKey);
        if (nextListForSync !== null) {
          void pushServerSyncSlice(stateKey, nextListForSync);
        }
      }

      if (auditAction) {
        void logAudit(auditAction, collectionName, `Registro ${id} salvo.`);
      }
      return withId;
    },
    [logAudit, pushServerSyncSlice]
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

      if (auth.currentUser) {
        try {
          await deleteDoc(doc(db, collectionName, id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${id}`);
        }
      } else {
        markPendingSyncKey(stateKey);
        if (nextListForSync !== null) {
          void pushServerSyncSlice(stateKey, nextListForSync);
        }
      }

      if (auditAction) {
        void logAudit(auditAction, collectionName, `Registro ${id} removido.`, 'warning');
      }
    },
    [logAudit, pushServerSyncSlice]
  );

  const saveSettings = useCallback(
    async (next: PortalSettings) => {
      const updated = { ...next, id: 'default', updatedAt: new Date().toISOString() };
      writeLocalOverride('settings', updated);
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
      const batch = writeBatch(db);
      const addDocToBatch = (col: string, id: string, data: Record<string, unknown>) => {
        const clean = sanitizeFirestorePayload(data);
        batch.set(doc(db, col, id), clean, { merge: true });
      };

      addDocToBatch('settings', 'default', DEFAULT_SETTINGS as unknown as Record<string, unknown>);
      addDocToBatch('radio_settings', 'default', DEFAULT_RADIO_SETTINGS as unknown as Record<string, unknown>);
      DEFAULT_CATEGORIES.forEach((c) => addDocToBatch('categories', c.id!, c as unknown as Record<string, unknown>));
      DEFAULT_NEWS.forEach((n) => addDocToBatch('news', n.id!, n as unknown as Record<string, unknown>));
      DEFAULT_RADIO_PROGRAMS.forEach((p) => addDocToBatch('radio_programs', p.id!, p as unknown as Record<string, unknown>));
      DEFAULT_SOCIAL_LINKS.forEach((s) => addDocToBatch('social_links', s.id!, s as unknown as Record<string, unknown>));
      DEFAULT_PLANS.forEach((pl) => addDocToBatch('plans', pl.id!, pl as unknown as Record<string, unknown>));
      DEFAULT_COMPANIES.forEach((co) => addDocToBatch('companies', co.id!, co as unknown as Record<string, unknown>));
      DEFAULT_TOURISM.forEach((t) => addDocToBatch('tourism', t.id!, t as unknown as Record<string, unknown>));
      DEFAULT_RESTAURANTS.forEach((r) => addDocToBatch('restaurants', r.id!, r as unknown as Record<string, unknown>));
      DEFAULT_MENUS.forEach((m) => addDocToBatch('menus', m.id!, m as unknown as Record<string, unknown>));
      DEFAULT_PUBLIC_SERVICES.forEach((sv) => addDocToBatch('public_services', sv.id!, sv as unknown as Record<string, unknown>));

      await batch.commit();
      setFirestoreSeeded(true);
      await refreshPublicData();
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
