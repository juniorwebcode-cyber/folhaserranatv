import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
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
} from '../data/seedCatalog';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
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

function readLocalOverride<K extends keyof PortalState>(key: K): PortalState[K] | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(LOCAL_STATE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Partial<PortalState>;
    return key in map ? (map[key] as PortalState[K]) : null;
  } catch {
    return null;
  }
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

const INITIAL_PORTAL_STATE: PortalState = {
  news: readLocalOverride('news') ?? DEFAULT_NEWS,
  categories: readLocalOverride('categories') ?? DEFAULT_CATEGORIES,
  media: readLocalOverride('media') ?? [],
  videos: readLocalOverride('videos') ?? DEFAULT_VIDEOS,
  radioSettings: readLocalOverride('radioSettings') ?? DEFAULT_RADIO_SETTINGS,
  radioPrograms: readLocalOverride('radioPrograms') ?? DEFAULT_RADIO_PROGRAMS,
  socialLinks: readLocalOverride('socialLinks') ?? DEFAULT_SOCIAL_LINKS,
  companies: (() => {
    const overridden = readLocalOverride('companies');
    if (Array.isArray(overridden)) return overridden;
    try {
      const saved =
        typeof window !== 'undefined' ? localStorage.getItem('fstv_companies_local') : null;
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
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
  settings: readLocalOverride('settings') ?? DEFAULT_SETTINGS,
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
  const [adminSession, setAdminSessionState] = useState<AdminSessionUser | null>(() => {
    try {
      const saved = sessionStorage.getItem('fstv_admin_session');
      return saved ? (JSON.parse(saved) as AdminSessionUser) : null;
    } catch {
      return null;
    }
  });
  const [loadingData, setLoadingData] = useState(true);
  const [firestoreSeeded, setFirestoreSeeded] = useState(false);
  const { setSettings: setRadioContextSettings, registerTracker } = useRadio();

  const setAdminSession = useCallback((session: AdminSessionUser | null) => {
    setAdminSessionState(session);
    try {
      if (session) {
        sessionStorage.setItem('fstv_admin_session', JSON.stringify(session));
      } else {
        sessionStorage.removeItem('fstv_admin_session');
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const isAdminAuthenticated = Boolean(adminSession || firebaseUser);

  const fetchCollectionSafe = useCallback(
    async <T,>(path: string, constraints: any[] = [limit(100)]): Promise<T[]> => {
      try {
        const q = query(collection(db, path), ...constraints);
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
      } catch (err) {
        // Only surface permission errors loudly for authenticated staff queries; public fallbacks handle empty DBs cleanly
        console.warn(`Leitura Firestore em ${path}:`, err instanceof Error ? err.message : err);
        return [];
      }
    },
    []
  );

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
        fetchCollectionSafe<NewsArticle>('news', [where('status', '==', 'published'), limit(80)]),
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

      const hasFirestoreContent =
        newsDocs.length > 0 || catDocs.length > 0 || settingsDocs.length > 0;
      setFirestoreSeeded(hasFirestoreContent);

      const resolvedRadio =
        radioSetDocs[0] || readLocalOverride('radioSettings') || DEFAULT_RADIO_SETTINGS;
      setRadioContextSettings(resolvedRadio);

      setState((prev) => ({
        ...prev,
        news: newsDocs.length > 0 ? newsDocs : prev.news,
        categories: catDocs.length > 0 ? catDocs : prev.categories,
        videos: vidDocs.length > 0 ? vidDocs : prev.videos,
        radioSettings: resolvedRadio,
        radioPrograms: radioProgDocs.length > 0 ? radioProgDocs : prev.radioPrograms,
        socialLinks: socialDocs.length > 0 ? socialDocs : prev.socialLinks,
        companies: compDocs.length > 0 ? compDocs : prev.companies,
        advertisements: adDocs.length > 0 ? adDocs : prev.advertisements,
        plans: planDocs.length > 0 ? planDocs : prev.plans,
        jobs: jobDocs.length > 0 ? jobDocs : prev.jobs,
        tourism: tourDocs.length > 0 ? tourDocs : prev.tourism,
        restaurants: restDocs.length > 0 ? restDocs : prev.restaurants,
        menus: menuDocs.length > 0 ? menuDocs : prev.menus,
        classifieds: classDocs.length > 0 ? classDocs : prev.classifieds,
        banners: bannerDocs.length > 0 ? bannerDocs : prev.banners,
        publicServices: srvDocs.length > 0 ? srvDocs : prev.publicServices,
        settings: settingsDocs[0] || prev.settings,
        comments: commentDocs.length > 0 ? commentDocs : prev.comments,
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
        fetchCollectionSafe<NewsArticle>('news', [limit(150)]),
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
        news: allNews.length > 0 ? allNews : prev.news,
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
        companies: allCompanies.length > 0 ? allCompanies : prev.companies,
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
            user.uid === 'HOtYNAoDj7M0ZfZh3B3ogzVA7FL2'
          ) {
            void setDoc(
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
        } catch {
          // ignore token fetch error
        }
        void refreshAdminData();
      }
    });
    void refreshPublicData();
    return unsub;
  }, [refreshAdminData, refreshPublicData, setAdminSession]);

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
        targetId,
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
        const ref = doc(db, 'analytics_events', event.id!);
        const payload: Record<string, unknown> = { ...event };
        delete payload.id;
        void setDoc(ref, payload).catch(() => {});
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
          const payload: Record<string, unknown> = { ...entry };
          delete payload.id;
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

      setState((prev) => {
        const list = prev[stateKey];
        if (Array.isArray(list)) {
          const exists = list.some((x: any) => x.id === id);
          const updated = exists
            ? list.map((x: any) => (x.id === id ? withId : x))
            : [withId, ...list];
          writeLocalOverride(stateKey, updated as PortalState[typeof stateKey]);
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
          const payload: Record<string, unknown> = { ...withId };
          delete payload.id;
          Object.keys(payload).forEach((k) => {
            if (payload[k] === undefined) delete payload[k];
          });
          await setDoc(doc(db, collectionName, id), payload, { merge: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `${collectionName}/${id}`);
        }
      }

      if (auditAction) {
        void logAudit(auditAction, collectionName, `Registro ${id} salvo.`);
      }
      return withId;
    },
    [logAudit]
  );

  const deleteItem = useCallback(
    async (
      collectionName: string,
      stateKey: keyof PortalState,
      id: string,
      auditAction?: string
    ) => {
      setState((prev) => {
        const list = prev[stateKey];
        if (Array.isArray(list)) {
          const updated = list.filter((x: any) => x.id !== id);
          writeLocalOverride(stateKey, updated as PortalState[typeof stateKey]);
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
      }

      if (auditAction) {
        void logAudit(auditAction, collectionName, `Registro ${id} removido.`, 'warning');
      }
    },
    [logAudit]
  );

  const saveSettings = useCallback(
    async (next: PortalSettings) => {
      const updated = { ...next, id: 'default', updatedAt: new Date().toISOString() };
      writeLocalOverride('settings', updated);
      setState((prev) => ({ ...prev, settings: updated }));

      if (auth.currentUser) {
        try {
          const payload: Record<string, unknown> = { ...updated };
          delete payload.id;
          await setDoc(doc(db, 'settings', 'default'), payload, { merge: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'settings/default');
        }
      }
      void logAudit('Atualizar configurações gerais', 'settings', 'Configurações do portal atualizadas.');
    },
    [logAudit]
  );

  const saveRadioSettings = useCallback(
    async (next: RadioSettings) => {
      const updated = { ...next, id: 'default', updatedAt: new Date().toISOString() };
      writeLocalOverride('radioSettings', updated);
      setState((prev) => ({ ...prev, radioSettings: updated }));
      setRadioContextSettings(updated);

      if (auth.currentUser) {
        try {
          const payload: Record<string, unknown> = { ...updated };
          delete payload.id;
          await setDoc(doc(db, 'radio_settings', 'default'), payload, { merge: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'radio_settings/default');
        }
      }
      void logAudit('Atualizar Rádio Web', 'radio_settings', `Streaming: ${updated.streamUrl}`);
    },
    [logAudit, setRadioContextSettings]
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
        const clean: Record<string, unknown> = { ...data };
        delete clean.id;
        Object.keys(clean).forEach((k) => {
          if (clean[k] === undefined) delete clean[k];
        });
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
  }, [logAudit]);

  const logoutAll = useCallback(async () => {
    setAdminSession(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, []);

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
