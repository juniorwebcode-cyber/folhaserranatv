import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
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
  ContactMessage,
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

interface PendingDeleteEntry {
  collectionName: string;
  stateKey: keyof PortalState;
  id: string;
}

interface SyncMetaDoc {
  id: string;
  seededSlices?: string[];
  deletedBySlice?: Record<string, string[]>;
  updatedAt?: string;
}

const LOCAL_STATE_KEY = 'fstv_portal_local_overrides_v1';
const LOCAL_PENDING_SYNC_KEY = 'fstv_pending_firestore_sync_v1';
const LOCAL_PENDING_DELETES_KEY = 'fstv_pending_firestore_deletes_v1';
const LOCAL_DELETED_TOMBSTONES_KEY = 'fstv_deleted_tombstones_v1';
const LOCAL_SEEDED_SLICES_KEY = 'fstv_seeded_slices_v1';
const FIRESTORE_CACHE_KEY = 'fstv_firestore_cache_v1';
const LOCAL_ANALYTICS_KEY = 'fstv_analytics_local_v1';
const SYNC_CHANNEL_NAME = 'fstv_portal_sync';
const NEWS_CACHE_TTL_MS = 10 * 60 * 1000;
const CATALOG_CACHE_TTL_MS = 45 * 60 * 1000;
const ADMIN_CACHE_TTL_MS = 10 * 60 * 1000;

const COLLECTION_FOR_SLICE: Partial<Record<keyof PortalState, string>> = {
  news: 'news',
  categories: 'categories',
  media: 'media',
  videos: 'videos',
  radioPrograms: 'radio_programs',
  socialLinks: 'social_links',
  companies: 'companies',
  advertisements: 'advertisements',
  plans: 'plans',
  subscriptions: 'subscriptions',
  payments: 'payments',
  jobs: 'job_vacancies',
  resumes: 'resumes',
  tourism: 'tourism',
  restaurants: 'restaurants',
  menus: 'menus',
  classifieds: 'classifieds',
  banners: 'banners',
  contacts: 'contacts',
  commercialLeads: 'commercial_leads',
  comments: 'comments',
  publicServices: 'public_services',
  users: 'users',
  roles: 'roles',
  permissions: 'permissions',
};

const DEFAULT_ARRAY_SLICES: Partial<Record<keyof PortalState, unknown[]>> = {
  news: DEFAULT_NEWS,
  categories: DEFAULT_CATEGORIES,
  videos: DEFAULT_VIDEOS,
  radioPrograms: DEFAULT_RADIO_PROGRAMS,
  socialLinks: DEFAULT_SOCIAL_LINKS,
  companies: DEFAULT_COMPANIES,
  plans: DEFAULT_PLANS,
  jobs: DEFAULT_JOBS,
  tourism: DEFAULT_TOURISM,
  restaurants: DEFAULT_RESTAURANTS,
  menus: DEFAULT_MENUS,
  classifieds: DEFAULT_CLASSIFIEDS,
  banners: DEFAULT_BANNERS,
  publicServices: DEFAULT_PUBLIC_SERVICES,
};

// Collections that always reflect Firestore directly once the database has been initialized,
// even when they currently have 0 active/published documents.
const DIRECT_FIRESTORE_EMPTY_ALLOWED_SLICES = new Set<keyof PortalState>([
  'news',
  'categories',
  'media',
  'companies',
  'advertisements',
  'plans',
  'subscriptions',
  'payments',
  'jobs',
  'resumes',
  'banners',
  'contacts',
  'commercialLeads',
  'comments',
  'users',
  'roles',
  'permissions',
]);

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

const FSTV_LAST_WRITE_TS_KEY = 'fstv_last_write_ts';

function markPortalJustWrote(): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(FSTV_LAST_WRITE_TS_KEY, String(Date.now()));
    }
  } catch {
    // ignore storage restrictions
  }
}

function shouldForceFreshSync(windowMs = 120_000): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const raw = Number(window.localStorage.getItem(FSTV_LAST_WRITE_TS_KEY) || 0);
    return raw > 0 && Date.now() - raw < windowMs;
  } catch {
    return false;
  }
}

function mergeRecordListsByUpdatedAt<T extends { id?: string; updatedAt?: string; createdAt?: string }>(
  firestoreList: T[],
  serverBlobList: T[]
): T[] {
  const byId = new Map<string, T>();
  const readTs = (entry: T): number =>
    parseNewsDateMs(entry.updatedAt) || parseNewsDateMs(entry.createdAt) || 0;

  const upsert = (entry: T, preferOnTie: boolean) => {
    const id = entry?.id;
    if (!id) return;
    const prev = byId.get(id);
    if (!prev) {
      byId.set(id, entry);
      return;
    }
    const prevTs = readTs(prev);
    const nextTs = readTs(entry);
    if (nextTs > prevTs || (nextTs === prevTs && preferOnTie)) {
      byId.set(id, entry);
    }
  };

  firestoreList.forEach((e) => upsert(e, false));
  serverBlobList.forEach((e) => upsert(e, true));
  return Array.from(byId.values());
}

function mergeCommentLists(primary: CommentItem[], secondary: CommentItem[]): CommentItem[] {
  const byId = new Map<string, CommentItem>();
  const statusRank = (s?: string) => (s === 'approved' || s === 'rejected' ? 2 : 1);
  const upsert = (item: CommentItem) => {
    const id = item.id || `${item.newsId}-${item.createdAt}-${item.authorName}`;
    if (!id) return;
    if (!byId.has(id)) {
      byId.set(id, item);
      return;
    }
    const prev = byId.get(id)!;
    const prevMs =
      parseNewsDateMs((prev as unknown as { updatedAt?: string }).updatedAt) ||
      parseNewsDateMs(prev.createdAt);
    const nextMs =
      parseNewsDateMs((item as unknown as { updatedAt?: string }).updatedAt) ||
      parseNewsDateMs(item.createdAt);
    if (nextMs > prevMs) {
      byId.set(id, item);
    } else if (nextMs === prevMs && statusRank(item.status) >= statusRank(prev.status)) {
      byId.set(id, item);
    }
  };
  secondary.forEach(upsert);
  primary.forEach(upsert);
  return Array.from(byId.values()).sort(
    (a, b) => parseNewsDateMs(b.createdAt) - parseNewsDateMs(a.createdAt)
  );
}

function isQuotaExceededError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = msg.toLowerCase();
  return (
    lower.includes('resource-exhausted') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota limit exceeded') ||
    lower.includes('quota exceeded') ||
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

function removeLocalOverrideKey(key: keyof PortalState): void {
  try {
    if (typeof window === 'undefined') return;
    const raw = localStorage.getItem(LOCAL_STATE_KEY);
    if (!raw) return;
    const map = JSON.parse(raw) as Record<string, unknown>;
    if (key in map) {
      delete map[key as string];
      localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(map));
    }
  } catch {
    // ignore storage errors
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

function removePendingSyncKey(key: keyof PortalState): void {
  try {
    if (typeof window === 'undefined') return;
    const current = readPendingSyncKeys();
    if (current.delete(String(key))) {
      localStorage.setItem(LOCAL_PENDING_SYNC_KEY, JSON.stringify(Array.from(current)));
    }
  } catch {
    // ignore storage errors
  }
}

function readPendingDeletes(): PendingDeleteEntry[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = localStorage.getItem(LOCAL_PENDING_DELETES_KEY);
    const parsed = raw ? (JSON.parse(raw) as PendingDeleteEntry[]) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => x && x.collectionName && x.id) : [];
  } catch {
    return [];
  }
}

function addPendingDelete(entry: PendingDeleteEntry): void {
  try {
    if (typeof window === 'undefined') return;
    const current = readPendingDeletes().filter(
      (x) => !(x.collectionName === entry.collectionName && x.id === entry.id)
    );
    current.push(entry);
    localStorage.setItem(LOCAL_PENDING_DELETES_KEY, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }
}

function removePendingDelete(collectionName: string, id: string): void {
  try {
    if (typeof window === 'undefined') return;
    const current = readPendingDeletes().filter(
      (x) => !(x.collectionName === collectionName && x.id === id)
    );
    localStorage.setItem(LOCAL_PENDING_DELETES_KEY, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }
}

function clearPendingSyncState(): void {
  try {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(LOCAL_PENDING_SYNC_KEY);
    localStorage.removeItem(LOCAL_PENDING_DELETES_KEY);
  } catch {
    // ignore storage errors
  }
}

function readDeletedTombstones(): Record<string, string[]> {
  try {
    if (typeof window === 'undefined') return {};
    const raw = localStorage.getItem(LOCAL_DELETED_TOMBSTONES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string[]>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function addDeletedTombstone(stateKey: keyof PortalState, id: string): Record<string, string[]> {
  const current = readDeletedTombstones();
  const list = Array.isArray(current[stateKey]) ? current[stateKey] : [];
  if (!list.includes(id)) {
    current[stateKey] = [...list, id].slice(-250);
  }
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCAL_DELETED_TOMBSTONES_KEY, JSON.stringify(current));
    }
  } catch {
    // ignore storage errors
  }
  return current;
}

function removeDeletedTombstone(stateKey: keyof PortalState, id: string): Record<string, string[]> {
  const current = readDeletedTombstones();
  const list = Array.isArray(current[stateKey]) ? current[stateKey] : [];
  if (list.includes(id)) {
    current[stateKey] = list.filter((item) => item !== id);
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(LOCAL_DELETED_TOMBSTONES_KEY, JSON.stringify(current));
      }
    } catch {
      // ignore storage errors
    }
  }
  return current;
}

function writeDeletedTombstonesMap(next: Record<string, string[]>): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCAL_DELETED_TOMBSTONES_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage errors
  }
}

function readSeededSlices(): Set<string> {
  try {
    if (typeof window === 'undefined') return new Set();
    const raw = localStorage.getItem(LOCAL_SEEDED_SLICES_KEY);
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function addSeededSlices(keys: Array<keyof PortalState | string>): Set<string> {
  const current = readSeededSlices();
  keys.forEach((k) => current.add(String(k)));
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCAL_SEEDED_SLICES_KEY, JSON.stringify(Array.from(current)));
    }
  } catch {
    // ignore storage errors
  }
  return current;
}

function filterOutTombstones<T extends { id?: string }>(
  list: T[],
  stateKey: keyof PortalState,
  tombstonesMap?: Record<string, string[]>
): T[] {
  const map = tombstonesMap || readDeletedTombstones();
  const deleted = new Set(map[stateKey] || []);
  if (deleted.size === 0) return list;
  return list.filter((item) => !item?.id || !deleted.has(item.id));
}

function countPendingItems(): number {
  const keys = readPendingSyncKeys();
  const deletes = readPendingDeletes();
  return keys.size + deletes.length;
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

function sanitizeFirestorePayload(
  data: Record<string, unknown>,
  stripRootId = true
): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if ((stripRootId && k === 'id') || v === undefined) continue;
    if (typeof v === 'string') {
      // Trim redundant trailing whitespace/blank lines to shave Firestore bytes safely
      clean[k] = v.length > 200 ? v.replace(/[ \t]+\n/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim() : v;
    } else if (Array.isArray(v)) {
      clean[k] = v
        .map((item) =>
          item && typeof item === 'object' && !Array.isArray(item)
            ? sanitizeFirestorePayload(item as Record<string, unknown>, false)
            : item
        )
        .filter((item) => item !== undefined);
    } else if (v && typeof v === 'object' && !(v instanceof Date)) {
      clean[k] = sanitizeFirestorePayload(v as Record<string, unknown>, false);
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

function stableComparablePayload(obj: unknown): string {
  try {
    const record = obj && typeof obj === 'object' ? { ...(obj as Record<string, unknown>) } : obj;
    if (record && typeof record === 'object' && !Array.isArray(record)) {
      delete (record as Record<string, unknown>).updatedAt;
    }
    return JSON.stringify(record);
  } catch {
    return '';
  }
}

function readLocalAnalyticsEvents(): AnalyticsEvent[] {
  try {
    const raw = localStorage.getItem(LOCAL_ANALYTICS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AnalyticsEvent[]).slice(0, 200) : [];
  } catch {
    return [];
  }
}

function writeLocalAnalyticsEvents(events: AnalyticsEvent[]): void {
  try {
    localStorage.setItem(LOCAL_ANALYTICS_KEY, JSON.stringify(events.slice(0, 200)));
  } catch {
    // ignore storage quota errors
  }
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

function normalizeSettingsDoc(raw?: Partial<PortalSettings> | null): PortalSettings {
  const merged = { ...DEFAULT_SETTINGS, ...(raw || {}) };
  return {
    ...merged,
    logoUrl: resolveBrandLogoUrl(merged.logoUrl),
    email: resolveOfficialEmail(merged.email),
    pixKey: resolvePixKey(merged.pixKey),
    pixHolder: resolvePixHolder(merged.pixHolder),
  };
}

function getInitialArraySlice<T extends { id?: string }>(
  key: keyof PortalState,
  fallback: T[],
  legacyStorageKey?: string
): T[] {
  const tombstones = readDeletedTombstones();
  const seeded = readSeededSlices();
  const overridden = readLocalOverride(key);
  if (Array.isArray(overridden)) {
    return filterOutTombstones(overridden as unknown as T[], key, tombstones);
  }
  const cached = readFirestoreCacheSlice(key);
  if (Array.isArray(cached)) {
    if (cached.length > 0 || seeded.has(String(key))) {
      return filterOutTombstones(cached as unknown as T[], key, tombstones);
    }
  }
  if (legacyStorageKey && typeof window !== 'undefined') {
    try {
      const legacy = localStorage.getItem(legacyStorageKey);
      if (legacy) {
        const parsed = JSON.parse(legacy);
        if (Array.isArray(parsed)) {
          return filterOutTombstones(parsed as T[], key, tombstones);
        }
      }
    } catch {
      // ignore legacy parse errors
    }
  }
  return seeded.has(String(key)) ? [] : filterOutTombstones(fallback, key, tombstones);
}

const INITIAL_PORTAL_STATE: PortalState = {
  news: (() => {
    const tombstones = readDeletedTombstones();
    const seeded = readSeededSlices();
    const localNews = readLocalOverride('news');
    const cachedNews = readFirestoreCacheSlice('news');
    if (Array.isArray(localNews)) {
      const cleanedLocal = filterOutTombstones(
        localNews.map((n) => normalizeNewsArticle(n as unknown as Record<string, unknown>)),
        'news',
        tombstones
      );
      if (cleanedLocal.length > 0 || seeded.has('news')) {
        return sortNewsNewestFirst(cleanedLocal);
      }
    }
    if (Array.isArray(cachedNews)) {
      const cleanedCached = filterOutTombstones(
        cachedNews.map((n) => normalizeNewsArticle(n as unknown as Record<string, unknown>)),
        'news',
        tombstones
      );
      if (cleanedCached.length > 0 || seeded.has('news')) {
        return sortNewsNewestFirst(cleanedCached);
      }
    }
    return seeded.has('news')
      ? []
      : sortNewsNewestFirst(
          filterOutTombstones(DEFAULT_NEWS, 'news', tombstones).map((n) =>
            normalizeNewsArticle(n as unknown as Record<string, unknown>)
          )
        );
  })(),
  categories: getInitialArraySlice('categories', DEFAULT_CATEGORIES),
  media: getInitialArraySlice('media', []),
  videos: getInitialArraySlice('videos', DEFAULT_VIDEOS),
  radioSettings:
    readLocalOverride('radioSettings') ??
    readFirestoreCacheSlice('radioSettings') ??
    DEFAULT_RADIO_SETTINGS,
  radioPrograms: getInitialArraySlice('radioPrograms', DEFAULT_RADIO_PROGRAMS),
  socialLinks: getInitialArraySlice('socialLinks', DEFAULT_SOCIAL_LINKS),
  companies: hydrateCompanyDefaults(
    getInitialArraySlice('companies', DEFAULT_COMPANIES, 'fstv_companies_local')
  ),
  advertisements: getInitialArraySlice('advertisements', []),
  plans: (() => {
    const seeded = readSeededSlices();
    const raw = getInitialArraySlice('plans', DEFAULT_PLANS, 'fstv_plans_local');
    return resolvePortalPlans(raw, seeded.has('plans'));
  })(),
  subscriptions: getInitialArraySlice('subscriptions', []),
  payments: getInitialArraySlice('payments', []),
  jobs: getInitialArraySlice('jobs', DEFAULT_JOBS),
  resumes: getInitialArraySlice('resumes', []),
  tourism: getInitialArraySlice('tourism', DEFAULT_TOURISM),
  restaurants: getInitialArraySlice('restaurants', DEFAULT_RESTAURANTS),
  menus: getInitialArraySlice('menus', DEFAULT_MENUS),
  classifieds: getInitialArraySlice('classifieds', DEFAULT_CLASSIFIEDS),
  banners: getInitialArraySlice('banners', DEFAULT_BANNERS),
  contacts: getInitialArraySlice('contacts', []),
  commercialLeads: getInitialArraySlice('commercialLeads', []),
  comments: getInitialArraySlice('comments', []),
  publicServices: getInitialArraySlice('publicServices', DEFAULT_PUBLIC_SERVICES),
  settings: normalizeSettingsDoc(readLocalOverride('settings') ?? readFirestoreCacheSlice('settings')),
  users: getInitialArraySlice('users', []),
  roles: getInitialArraySlice('roles', []),
  permissions: getInitialArraySlice('permissions', []),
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
  lastPersistTarget: 'firestore' | 'blob' | 'local' | null;
  pendingSyncCount: number;
  setAdminSession: (session: AdminSessionUser | null) => void;
  signInWithGoogleAdmin: () => Promise<User | null>;
  logoutAll: () => Promise<void>;
  refreshPublicData: (force?: boolean) => Promise<void>;
  refreshAdminData: (force?: boolean) => Promise<void>;
  syncPendingToCloudNow: () => Promise<{ synced: number; failed: number }>;
  submitPublicComment: (comment: Omit<CommentItem, 'id'>) => Promise<{
    item: CommentItem;
    persistedToFirestore: boolean;
    persistedToServer: boolean;
    quotaExceeded: boolean;
    errorMessage?: string;
  }>;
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
  const [lastPersistTarget, setLastPersistTarget] = useState<'firestore' | 'blob' | 'local' | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => countPendingItems());
  const { setSettings: setRadioContextSettings, registerTracker } = useRadio();

  const stateRef = useRef<PortalState>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const firestoreLiveLoadedRef = useRef<Set<keyof PortalState>>(new Set());
  const quotaExceededRef = useRef<boolean>(false);
  useEffect(() => {
    quotaExceededRef.current = firestoreQuotaExceeded;
  }, [firestoreQuotaExceeded]);
  const adminTokenRef = useRef<string>('');
  useEffect(() => {
    adminTokenRef.current = adminSession?.token || '';
  }, [adminSession?.token]);

  const refreshPendingCounter = useCallback(() => {
    setPendingSyncCount(countPendingItems());
  }, []);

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

  const pushServerSyncSlices = useCallback(
    async (
      slices: Record<string, unknown>
    ): Promise<{ ok: boolean; persistedToBlob: boolean; blobError?: string }> => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        let token = adminTokenRef.current;
        if (auth.currentUser) {
          try {
            token = await auth.currentUser.getIdToken();
            adminTokenRef.current = token;
          } catch {
            // fallback to existing token or cookie
          }
        }
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        const res = await fetch('/api/portal-sync', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ slices }),
        });
        if (!res.ok) {
          return {
            ok: false,
            persistedToBlob: false,
            blobError: `Servidor respondeu HTTP ${res.status} ao sincronizar.`,
          };
        }
        const data = (await res.json()) as {
          ok?: boolean;
          persistedToBlob?: boolean;
          blobError?: string;
        };
        return {
          ok: Boolean(data.ok),
          persistedToBlob: Boolean(data.persistedToBlob),
          ...(data.blobError ? { blobError: data.blobError } : {}),
        };
      } catch (err) {
        return {
          ok: false,
          persistedToBlob: false,
          blobError: err instanceof Error ? err.message : 'Erro de rede ao sincronizar.',
        };
      }
    },
    []
  );

  const pushServerSyncSlice = useCallback(
    async (
      key: keyof PortalState,
      value: unknown
    ): Promise<{ ok: boolean; persistedToBlob: boolean; blobError?: string }> => {
      return pushServerSyncSlices({
        [key]: value,
        __tombstones: readDeletedTombstones(),
        __seededSlices: Array.from(readSeededSlices()),
      });
    },
    [pushServerSyncSlices]
  );

  const pushServerSyncMutation = useCallback(
    async (payload: {
      action: 'upsert' | 'delete';
      stateKey: keyof PortalState;
      item?: unknown;
      id?: string;
    }): Promise<{ ok: boolean; persistedToBlob: boolean; blobError?: string; item?: unknown }> => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        let token = adminTokenRef.current;
        if (auth.currentUser) {
          try {
            token = await auth.currentUser.getIdToken();
            adminTokenRef.current = token;
          } catch {
            // fallback to existing token or cookie
          }
        }
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        const res = await fetch('/api/portal-sync/item', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            ...payload,
            tombstones: readDeletedTombstones(),
            seededSlices: Array.from(readSeededSlices()),
          }),
        });
        if (!res.ok) {
          return {
            ok: false,
            persistedToBlob: false,
            blobError: `Servidor respondeu HTTP ${res.status} ao sincronizar.`,
          };
        }
        const data = (await res.json()) as {
          ok?: boolean;
          persistedToBlob?: boolean;
          blobError?: string;
          item?: unknown;
        };
        return {
          ok: Boolean(data.ok),
          persistedToBlob: Boolean(data.persistedToBlob),
          ...(data.blobError ? { blobError: data.blobError } : {}),
          ...(data.item !== undefined ? { item: data.item } : {}),
        };
      } catch (err) {
        return {
          ok: false,
          persistedToBlob: false,
          blobError: err instanceof Error ? err.message : 'Erro de rede ao sincronizar.',
        };
      }
    },
    []
  );

  const lastSyncMetaHashRef = useRef<string>('');
  const lastAuditKeyRef = useRef<{ key: string; at: number }>({ key: '', at: 0 });
  const serverSyncedNewsRef = useRef<NewsArticle[]>([]);
  const serverSyncedSlicesRef = useRef<Record<string, unknown>>({});
  const serverTombstonesRef = useRef<Record<string, string[]>>({});

  const persistSyncMetaToFirestore = useCallback(
    async (seededKeys: Set<string>, tombstones: Record<string, string[]>) => {
      if (!auth.currentUser) return;
      const sortedSeeded = Array.from(seededKeys).sort();
      const normalizedTombstones: Record<string, string[]> = {};
      for (const k of Object.keys(tombstones).sort()) {
        normalizedTombstones[k] = [...(tombstones[k] || [])].sort();
      }
      const nextHash = JSON.stringify({ s: sortedSeeded, d: normalizedTombstones });
      // Skip Firestore write when sync metadata did not change (saves 1 write op per save!)
      if (lastSyncMetaHashRef.current === nextHash) return;

      try {
        await setDoc(
          doc(db, 'settings', 'sync_meta'),
          {
            seededSlices: sortedSeeded,
            deletedBySlice: normalizedTombstones,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        lastSyncMetaHashRef.current = nextHash;
      } catch {
        // non-blocking metadata sync
      }
    },
    []
  );

  // When an admin creates/edits/deletes in a collection that was still displaying unseeded DEFAULT_* items,
  // materialize the remaining visible items into Firestore so edits/deletes stick across all devices.
  const ensureSliceMaterializedInFirestore = useCallback(
    async (stateKey: keyof PortalState, listSnapshot: Array<{ id?: string }>) => {
      if (!auth.currentUser) return;
      const colName = COLLECTION_FOR_SLICE[stateKey];
      if (!colName) return;
      const seeded = readSeededSlices();
      if (seeded.has(String(stateKey))) return;

      // For news, never re-upload existing Firestore/large base64 articles in one giant batch.
      if (stateKey === 'news' && hasCustomRealNews(listSnapshot as NewsArticle[])) {
        const nextSeeded = addSeededSlices([stateKey]);
        await persistSyncMetaToFirestore(nextSeeded, readDeletedTombstones());
        return;
      }

      const defaults = DEFAULT_ARRAY_SLICES[stateKey];
      if (Array.isArray(defaults) && defaults.length > 0 && listSnapshot.length > 0) {
        const itemsToSeed = listSnapshot.filter((x) => x && x.id);
        for (let i = 0; i < itemsToSeed.length; i += 400) {
          const chunk = itemsToSeed.slice(i, i + 400);
          const batch = writeBatch(db);
          chunk.forEach((entry) => {
            const clean = sanitizeFirestorePayload(entry as unknown as Record<string, unknown>);
            batch.set(doc(db, colName, entry.id!), clean, { merge: true });
          });
          await batch.commit();
        }
      }
      const nextSeeded = addSeededSlices([stateKey]);
      await persistSyncMetaToFirestore(nextSeeded, readDeletedTombstones());
    },
    [persistSyncMetaToFirestore]
  );

  const flushPendingOverridesToFirestore = useCallback(async (): Promise<{
    synced: number;
    failed: number;
  }> => {
    if (!auth.currentUser) {
      return { synced: 0, failed: countPendingItems() };
    }

    const pendingKeys = readPendingSyncKeys();
    const pendingDeletes = readPendingDeletes();
    if (pendingKeys.size === 0 && pendingDeletes.length === 0) {
      return { synced: 0, failed: 0 };
    }

    const overrides = readLocalOverridesMap();
    let synced = 0;
    let failed = 0;

    try {
      const ops: Array<
        | { type: 'set'; col: string; id: string; data: Record<string, unknown> }
        | { type: 'delete'; col: string; id: string }
      > = [];

      for (const delEntry of pendingDeletes) {
        ops.push({ type: 'delete', col: delEntry.collectionName, id: delEntry.id });
      }

      for (const keyStr of pendingKeys) {
        const key = keyStr as keyof PortalState;
        if (key === 'settings' && overrides.settings) {
          ops.push({
            type: 'set',
            col: 'settings',
            id: 'default',
            data: sanitizeFirestorePayload(overrides.settings as unknown as Record<string, unknown>),
          });
        } else if (key === 'radioSettings' && overrides.radioSettings) {
          ops.push({
            type: 'set',
            col: 'radio_settings',
            id: 'default',
            data: sanitizeFirestorePayload(
              overrides.radioSettings as unknown as Record<string, unknown>
            ),
          });
        } else {
          const colName = COLLECTION_FOR_SLICE[key];
          const list = overrides[key];
          if (colName && Array.isArray(list)) {
            for (const entry of list) {
              const item = entry as { id?: string };
              if (!item?.id) continue;
              ops.push({
                type: 'set',
                col: colName,
                id: item.id,
                data: sanitizeFirestorePayload(item as unknown as Record<string, unknown>),
              });
            }
          }
        }
      }

      for (let i = 0; i < ops.length; i += 400) {
        const chunk = ops.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const op of chunk) {
          if (op.type === 'set') {
            batch.set(doc(db, op.col, op.id), op.data, { merge: true });
          } else {
            batch.delete(doc(db, op.col, op.id));
          }
        }
        await batch.commit();
        synced += chunk.length;
      }

      const nextSeeded = addSeededSlices(Array.from(pendingKeys));
      await persistSyncMetaToFirestore(nextSeeded, readDeletedTombstones());

      clearPendingSyncState();
      setFirestoreQuotaExceeded(false);
      setLastFirestoreError(null);
      refreshPendingCounter();
      return { synced, failed: 0 };
    } catch (err) {
      failed = countPendingItems();
      const msg = err instanceof Error ? err.message : String(err);
      if (isQuotaExceededError(err)) {
        setFirestoreQuotaExceeded(true);
      }
      setLastFirestoreError(msg);
      console.warn('Sincronização pendente Firestore:', msg);
      refreshPendingCounter();
      return { synced, failed };
    }
  }, [persistSyncMetaToFirestore, refreshPendingCounter]);

  const refreshPublicData = useCallback(
    async (force = false) => {
      setLoadingData(true);
      try {
        const cache = readFirestoreCacheStore();
        const now = Date.now();
        const pendingKeys = readPendingSyncKeys();
        const localTombstones = readDeletedTombstones();
        const localSeeded = readSeededSlices();

        const newsFresh =
          !force &&
          typeof cache.newsFetchedAt === 'number' &&
          now - cache.newsFetchedAt < NEWS_CACHE_TTL_MS &&
          Array.isArray(cache.slices.news);
        const catalogFresh =
          !force &&
          typeof cache.catalogFetchedAt === 'number' &&
          now - cache.catalogFetchedAt < CATALOG_CACHE_TTL_MS &&
          Boolean(cache.slices.categories || cache.slices.settings);

        if (newsFresh && catalogFresh) {
          const cachedRadio =
            !pendingKeys.has('radioSettings') && cache.slices.radioSettings
              ? cache.slices.radioSettings
              : readLocalOverride('radioSettings') || DEFAULT_RADIO_SETTINGS;
          setRadioContextSettings(cachedRadio);

          setState((prev) => {
            const pickSlice = <T extends { id?: string }>(
              key: keyof PortalState,
              current: T[],
              post?: (arr: T[]) => T[]
            ): T[] => {
              const override = pendingKeys.has(String(key)) ? readLocalOverride(key) : null;
              const raw = Array.isArray(override)
                ? (override as unknown as T[])
                : Array.isArray(cache.slices[key])
                ? (cache.slices[key] as unknown as T[])
                : current;
              const clean = filterOutTombstones(raw, key, localTombstones);
              return post ? post(clean) : clean;
            };

            return {
              ...prev,
              news: pickSlice('news', prev.news, (list) =>
                sortNewsNewestFirst(
                  list.map((n) => normalizeNewsArticle(n as unknown as Record<string, unknown>))
                )
              ),
              categories: pickSlice('categories', prev.categories),
              videos: pickSlice('videos', prev.videos),
              radioSettings: cachedRadio,
              radioPrograms: pickSlice('radioPrograms', prev.radioPrograms),
              socialLinks: pickSlice('socialLinks', prev.socialLinks),
              companies: pickSlice('companies', prev.companies, hydrateCompanyDefaults),
              advertisements: pickSlice('advertisements', prev.advertisements),
              plans: pickSlice('plans', prev.plans, (arr) =>
                resolvePortalPlans(arr, localSeeded.has('plans'))
              ),
              jobs: pickSlice('jobs', prev.jobs),
              tourism: pickSlice('tourism', prev.tourism),
              restaurants: pickSlice('restaurants', prev.restaurants),
              menus: pickSlice('menus', prev.menus),
              classifieds: pickSlice('classifieds', prev.classifieds),
              banners: pickSlice('banners', prev.banners),
              publicServices: pickSlice('publicServices', prev.publicServices),
              settings:
                !pendingKeys.has('settings') && cache.slices.settings
                  ? normalizeSettingsDoc(cache.slices.settings)
                  : normalizeSettingsDoc(readLocalOverride('settings') || prev.settings),
              comments: pickSlice('comments', prev.comments),
            };
          });
          setLoadingData(false);
          return;
        }

        const newsRes = newsFresh
          ? { docs: (cache.slices.news || []) as unknown as Record<string, unknown>[], ok: true }
          : await fetchCollectionSafe<Record<string, unknown>>('news', [
              where('status', '==', 'published'),
              limit(250),
            ]);

        if (newsRes.ok) {
          setFirestoreQuotaExceeded(false);
          setLastFirestoreError(null);
          firestoreLiveLoadedRef.current.add('news');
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
        let syncMetaDoc: SyncMetaDoc | null = null;
        let commentDocs = cache.slices.comments || [];

        const sliceReadOk: Partial<Record<keyof PortalState, boolean>> = {};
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
            fetchCollectionSafe<Company>('companies', [where('status', '==', 'active'), limit(50)]),
            fetchCollectionSafe<Advertisement>('advertisements', [where('status', '==', 'active'), limit(25)]),
            fetchCollectionSafe<Plan>('plans', [where('active', '==', true), limit(15)]),
            fetchCollectionSafe<JobVacancy>('job_vacancies', [where('status', '==', 'active'), limit(35)]),
            fetchCollectionSafe<TourismSpot>('tourism', [where('status', '==', 'active'), limit(25)]),
            fetchCollectionSafe<Restaurant>('restaurants', [where('status', '==', 'active'), limit(30)]),
            fetchCollectionSafe<MenuItem>('menus', [where('available', '==', true), limit(80)]),
            fetchCollectionSafe<ClassifiedAd>('classifieds', [where('status', '==', 'active'), limit(40)]),
            fetchCollectionSafe<Banner>('banners', [where('active', '==', true), limit(20)]),
            fetchCollectionSafe<PublicService>('public_services', [where('active', '==', true), limit(35)]),
            fetchCollectionSafe<Record<string, unknown>>('settings', [limit(5)]),
            fetchCollectionSafe<CommentItem>('comments', [where('status', '==', 'approved'), limit(150)]),
          ]);

          catalogReadOk = cRes.ok || stRes.ok || coRes.ok;
          const markOk = (k: keyof PortalState, ok: boolean) => {
            sliceReadOk[k] = ok;
            if (ok) firestoreLiveLoadedRef.current.add(k);
          };

          markOk('categories', cRes.ok);
          if (cRes.ok) catDocs = cRes.docs;

          markOk('videos', vRes.ok);
          if (vRes.ok) vidDocs = vRes.docs;

          markOk('radioSettings', rsRes.ok);
          if (rsRes.ok) radioSetDocs = rsRes.docs;

          markOk('radioPrograms', rpRes.ok);
          if (rpRes.ok) radioProgDocs = rpRes.docs;

          markOk('socialLinks', soRes.ok);
          if (soRes.ok) socialDocs = soRes.docs;

          markOk('companies', coRes.ok);
          if (coRes.ok) compDocs = coRes.docs;

          markOk('advertisements', adRes.ok);
          if (adRes.ok) adDocs = adRes.docs;

          markOk('plans', plRes.ok);
          if (plRes.ok) planDocs = plRes.docs;

          markOk('jobs', jbRes.ok);
          if (jbRes.ok) jobDocs = jbRes.docs;

          markOk('tourism', trRes.ok);
          if (trRes.ok) tourDocs = trRes.docs;

          markOk('restaurants', rtRes.ok);
          if (rtRes.ok) restDocs = rtRes.docs;

          markOk('menus', mnRes.ok);
          if (mnRes.ok) menuDocs = mnRes.docs;

          markOk('classifieds', clRes.ok);
          if (clRes.ok) classDocs = clRes.docs;

          markOk('banners', bnRes.ok);
          if (bnRes.ok) bannerDocs = bnRes.docs;

          markOk('publicServices', svRes.ok);
          if (svRes.ok) srvDocs = svRes.docs;

          markOk('settings', stRes.ok);
          if (stRes.ok) {
            const rawSyncMeta = stRes.docs.find((d) => d.id === 'sync_meta');
            if (rawSyncMeta) syncMetaDoc = rawSyncMeta as unknown as SyncMetaDoc;
            const mainSettings =
              stRes.docs.find((d) => d.id === 'default') ||
              stRes.docs.find((d) => d.id !== 'sync_meta');
            settingsDocs = mainSettings ? [mainSettings as unknown as PortalSettings] : [];
          }

          markOk('comments', cmRes.ok);
          if (cmRes.ok) commentDocs = cmRes.docs;
        }

        // Merge tombstones and seeded slice markers from Firestore sync_meta + localStorage
        const mergedTombstones: Record<string, string[]> = { ...localTombstones };
        if (syncMetaDoc?.deletedBySlice) {
          for (const [sliceKey, ids] of Object.entries(syncMetaDoc.deletedBySlice)) {
            if (!Array.isArray(ids)) continue;
            mergedTombstones[sliceKey] = Array.from(
              new Set([...(mergedTombstones[sliceKey] || []), ...ids])
            );
          }
          writeDeletedTombstonesMap(mergedTombstones);
        }

        const mergedSeeded = new Set<string>(localSeeded);
        if (Array.isArray(syncMetaDoc?.seededSlices)) {
          syncMetaDoc.seededSlices.forEach((s) => mergedSeeded.add(s));
        }

        const hasFirestoreContent =
          normalizedNewsDocs.length > 0 ||
          catDocs.length > 0 ||
          settingsDocs.length > 0 ||
          Boolean(syncMetaDoc);
        setFirestoreSeeded(hasFirestoreContent);

        if (mergedSeeded.size > 0) {
          addSeededSlices(Array.from(mergedSeeded));
        }

        const isManagedSlice = (k: keyof PortalState): boolean =>
          mergedSeeded.has(String(k)) ||
          (hasFirestoreContent && DIRECT_FIRESTORE_EMPTY_ALLOWED_SLICES.has(k));

        const resolvedRadio =
          !pendingKeys.has('radioSettings') && radioSetDocs[0]
            ? radioSetDocs[0]
            : readLocalOverride('radioSettings') || radioSetDocs[0] || DEFAULT_RADIO_SETTINGS;
        setRadioContextSettings(resolvedRadio);

        const localNewsOverride = readLocalOverride('news');

        // Also merge tombstones from server/Vercel Blob sync snapshot
        if (serverTombstonesRef.current.news?.length) {
          mergedTombstones.news = Array.from(
            new Set([...(mergedTombstones.news || []), ...serverTombstonesRef.current.news])
          );
        }

        const combinePermanentNews = (
          firestoreList: NewsArticle[],
          localList?: NewsArticle[]
        ): NewsArticle[] => {
          const blobClean = filterOutTombstones(
            serverSyncedNewsRef.current.map((n) =>
              normalizeNewsArticle(n as unknown as Record<string, unknown>)
            ),
            'news',
            mergedTombstones
          );
          let combined = mergeNewsLists(firestoreList, blobClean);
          if (localList && localList.length > 0) {
            combined = mergeNewsLists(localList, combined);
          }
          if (hasCustomRealNews(combined)) {
            combined = combined.filter((n) => !n.id || !DEFAULT_SEED_NEWS_IDS.has(n.id));
          }
          return sortNewsNewestFirst(combined);
        };

        const cacheUpdate: Partial<PortalState> = {};
        if (newsRes.ok) {
          const cleanNews = filterOutTombstones(normalizedNewsDocs, 'news', mergedTombstones);
          const mergedCacheNews = combinePermanentNews(cleanNews);
          if (mergedCacheNews.length > 0 || isManagedSlice('news')) {
            cacheUpdate.news = mergedCacheNews;
          }
        }

        const resolveLiveSlice = <T extends { id?: string }>(
          key: keyof PortalState,
          docs: T[],
          current: T[],
          post?: (arr: T[]) => T[]
        ): T[] => {
          if (pendingKeys.has(String(key))) {
            const localOv = readLocalOverride(key);
            if (Array.isArray(localOv)) {
              const filteredOv = filterOutTombstones(localOv as unknown as T[], key, mergedTombstones);
              return post ? post(filteredOv) : filteredOv;
            }
            return current;
          }
          const wasReadOk = catalogFresh || Boolean(sliceReadOk[key]);
          if (!wasReadOk) return current;

          const serverSliceRaw = serverSyncedSlicesRef.current[String(key)];
          const serverSliceTombstones = serverTombstonesRef.current[String(key)] || [];
          const combinedSliceTombstones: Record<string, string[]> = {
            ...mergedTombstones,
            ...(serverSliceTombstones.length
              ? {
                  [String(key)]: Array.from(
                    new Set([...(mergedTombstones[String(key)] || []), ...serverSliceTombstones])
                  ),
                }
              : {}),
          };
          const filtered = filterOutTombstones(docs, key, combinedSliceTombstones);
          const serverList = Array.isArray(serverSliceRaw)
            ? filterOutTombstones(
                serverSliceRaw as unknown as T[],
                key,
                combinedSliceTombstones
              )
            : [];
          const mergedList =
            serverList.length > 0
              ? (mergeRecordListsByUpdatedAt(
                  filtered as Array<{ id?: string; updatedAt?: string; createdAt?: string }>,
                  serverList as Array<{ id?: string; updatedAt?: string; createdAt?: string }>
                ) as unknown as T[])
              : filtered;
          if (mergedList.length > 0 || isManagedSlice(key)) {
            const finalArr = post ? post(mergedList) : mergedList;
            cacheUpdate[key] = finalArr as never;
            return finalArr;
          }
          return current;
        };

        setState((prev) => {
          let nextNews = prev.news;
          const cleanedRemote = newsRes.ok
            ? filterOutTombstones(normalizedNewsDocs, 'news', mergedTombstones)
            : [];
          if (pendingKeys.has('news') && Array.isArray(localNewsOverride)) {
            const cleanedLocal = filterOutTombstones(
              localNewsOverride.map((n) => normalizeNewsArticle(n as unknown as Record<string, unknown>)),
              'news',
              mergedTombstones
            );
            nextNews = combinePermanentNews(cleanedRemote, cleanedLocal);
          } else if (newsRes.ok) {
            const mergedPermanent = combinePermanentNews(cleanedRemote);
            if (mergedPermanent.length > 0 || isManagedSlice('news')) {
              nextNews = mergedPermanent;
            }
          }

          const nextState: PortalState = {
            ...prev,
            news: nextNews,
            categories: resolveLiveSlice('categories', catDocs, prev.categories),
            videos: resolveLiveSlice('videos', vidDocs, prev.videos),
            radioSettings: resolvedRadio,
            radioPrograms: resolveLiveSlice('radioPrograms', radioProgDocs, prev.radioPrograms),
            socialLinks: resolveLiveSlice('socialLinks', socialDocs, prev.socialLinks),
            companies: resolveLiveSlice('companies', compDocs, prev.companies, hydrateCompanyDefaults),
            advertisements: resolveLiveSlice('advertisements', adDocs, prev.advertisements),
            plans: resolveLiveSlice('plans', planDocs, prev.plans, (arr) =>
              resolvePortalPlans(arr, isManagedSlice('plans'))
            ),
            jobs: resolveLiveSlice('jobs', jobDocs, prev.jobs),
            tourism: resolveLiveSlice('tourism', tourDocs, prev.tourism),
            restaurants: resolveLiveSlice('restaurants', restDocs, prev.restaurants),
            menus: resolveLiveSlice('menus', menuDocs, prev.menus),
            classifieds: resolveLiveSlice('classifieds', classDocs, prev.classifieds),
            banners: resolveLiveSlice('banners', bannerDocs, prev.banners),
            publicServices: resolveLiveSlice('publicServices', srvDocs, prev.publicServices),
            settings:
              !pendingKeys.has('settings') && settingsDocs[0]
                ? normalizeSettingsDoc(settingsDocs[0])
                : prev.settings,
            comments: (() => {
              const localCommentsOv = readLocalOverride('comments');
              const cleanedLocalComments = Array.isArray(localCommentsOv)
                ? filterOutTombstones(localCommentsOv as CommentItem[], 'comments', mergedTombstones)
                : [];
              const cleanedRemoteComments = sliceReadOk.comments || catalogFresh
                ? filterOutTombstones(commentDocs, 'comments', mergedTombstones)
                : [];
              if (cleanedLocalComments.length > 0 && cleanedRemoteComments.length > 0) {
                return mergeCommentLists(cleanedLocalComments, cleanedRemoteComments);
              }
              if (cleanedRemoteComments.length > 0 || isManagedSlice('comments')) {
                if (sliceReadOk.comments) {
                  cacheUpdate.comments = mergeCommentLists(cleanedRemoteComments, []) as never;
                }
                return mergeCommentLists(cleanedRemoteComments, []);
              }
              return cleanedLocalComments.length > 0
                ? mergeCommentLists(cleanedLocalComments, [])
                : prev.comments;
            })(),
          };

          if (radioSetDocs[0] && !pendingKeys.has('radioSettings')) {
            cacheUpdate.radioSettings = radioSetDocs[0];
          }
          if (settingsDocs[0] && !pendingKeys.has('settings')) {
            cacheUpdate.settings = nextState.settings;
          }

          if (Object.keys(cacheUpdate).length > 0 || newsRes.ok || catalogReadOk) {
            writeFirestoreCacheSlices(cacheUpdate, {
              ...(newsRes.ok ? { newsFetchedAt: now } : {}),
              ...(catalogReadOk ? { catalogFetchedAt: now } : {}),
            });
          }

          return nextState;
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
      if (
        !force &&
        typeof cache.adminFetchedAt === 'number' &&
        now - cache.adminFetchedAt < ADMIN_CACHE_TTL_MS
      ) {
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
          allCommentsRes,
          allCompaniesRes,
          allBannersRes,
          allAdsRes,
          allJobsRes,
          allClassifiedsRes,
          allPlansRes,
          allCatsRes,
          allVideosRes,
          allRadioProgRes,
          allSocialRes,
          allTourismRes,
          allRestRes,
          allMenusRes,
          allPublicServRes,
        ] = await Promise.all([
          fetchCollectionSafe<Record<string, unknown>>('news', [limit(350)]),
          fetchCollectionSafe<MediaAsset>('media', [limit(60)]),
          fetchCollectionSafe<Subscription>('subscriptions', [limit(40)]),
          fetchCollectionSafe<Payment>('payments', [limit(40)]),
          fetchCollectionSafe<CommercialLead>('commercial_leads', [limit(50)]),
          fetchCollectionSafe<ContactMessage>('contacts', [limit(40)]),
          fetchCollectionSafe<Resume>('resumes', [limit(40)]),
          fetchCollectionSafe<UserProfile>('users', [limit(40)]),
          fetchCollectionSafe<AuditLog>('audit_logs', [limit(30)]),
          fetchCollectionSafe<CommentItem>('comments', [limit(300)]),
          fetchCollectionSafe<Company>('companies', [limit(80)]),
          fetchCollectionSafe<Banner>('banners', [limit(30)]),
          fetchCollectionSafe<Advertisement>('advertisements', [limit(40)]),
          fetchCollectionSafe<JobVacancy>('job_vacancies', [limit(50)]),
          fetchCollectionSafe<ClassifiedAd>('classifieds', [limit(60)]),
          fetchCollectionSafe<Plan>('plans', [limit(25)]),
          fetchCollectionSafe<Category>('categories', [limit(40)]),
          fetchCollectionSafe<VideoItem>('videos', [limit(30)]),
          fetchCollectionSafe<RadioProgram>('radio_programs', [limit(25)]),
          fetchCollectionSafe<SocialLink>('social_links', [limit(20)]),
          fetchCollectionSafe<TourismSpot>('tourism', [limit(30)]),
          fetchCollectionSafe<Restaurant>('restaurants', [limit(30)]),
          fetchCollectionSafe<MenuItem>('menus', [limit(100)]),
          fetchCollectionSafe<PublicService>('public_services', [limit(40)]),
        ]);

        const pendingKeys = readPendingSyncKeys();
        const tombstones = readDeletedTombstones();
        const seeded = readSeededSlices();

        const adminCombinedTombstones: Record<string, string[]> = { ...tombstones };
        if (serverTombstonesRef.current.news?.length) {
          adminCombinedTombstones.news = Array.from(
            new Set([...(adminCombinedTombstones.news || []), ...serverTombstonesRef.current.news])
          );
        }
        const blobAdminNews = filterOutTombstones(
          serverSyncedNewsRef.current.map((n) =>
            normalizeNewsArticle(n as unknown as Record<string, unknown>)
          ),
          'news',
          adminCombinedTombstones
        );
        const normalizedAdminNews = filterOutTombstones(
          allNewsRes.docs.map((n) => normalizeNewsArticle(n as unknown as Record<string, unknown>)),
          'news',
          adminCombinedTombstones
        );
        const mergedAdminNewsAll = (() => {
          let merged = mergeNewsLists(normalizedAdminNews, blobAdminNews);
          if (hasCustomRealNews(merged)) {
            merged = merged.filter((n) => !n.id || !DEFAULT_SEED_NEWS_IDS.has(n.id));
          }
          return sortNewsNewestFirst(merged);
        })();

        if (allNewsRes.ok) {
          firestoreLiveLoadedRef.current.add('news');
          writeFirestoreCacheSlices(
            { news: mergedAdminNewsAll },
            { adminFetchedAt: now }
          );
        } else {
          writeFirestoreCacheSlices({}, { adminFetchedAt: now });
        }

        const pickAdminSlice = <T extends { id?: string }>(
          key: keyof PortalState,
          res: { docs: T[]; ok: boolean },
          prevVal: T[],
          post?: (arr: T[]) => T[]
        ): T[] => {
          if (pendingKeys.has(String(key))) {
            const ov = readLocalOverride(key);
            if (Array.isArray(ov)) {
              const cleaned = filterOutTombstones(ov as unknown as T[], key, tombstones);
              return post ? post(cleaned) : cleaned;
            }
            return prevVal;
          }
          if (!res.ok) return prevVal;
          firestoreLiveLoadedRef.current.add(key);
          const cleaned = filterOutTombstones(res.docs, key, tombstones);
          if (cleaned.length > 0 || seeded.has(String(key)) || DIRECT_FIRESTORE_EMPTY_ALLOWED_SLICES.has(key)) {
            return post ? post(cleaned) : cleaned;
          }
          return prevVal;
        };

        setState((prev) => {
          let nextAdminNews = prev.news;
          if (pendingKeys.has('news')) {
            const ov = readLocalOverride('news');
            const cleanedLocal = Array.isArray(ov)
              ? filterOutTombstones(
                  ov.map((n) => normalizeNewsArticle(n as unknown as Record<string, unknown>)),
                  'news',
                  adminCombinedTombstones
                )
              : prev.news;
            nextAdminNews = sortNewsNewestFirst(mergeNewsLists(cleanedLocal, mergedAdminNewsAll));
          } else if (allNewsRes.ok) {
            if (
              mergedAdminNewsAll.length > 0 ||
              seeded.has('news') ||
              DIRECT_FIRESTORE_EMPTY_ALLOWED_SLICES.has('news')
            ) {
              nextAdminNews = mergedAdminNewsAll;
            }
          }
          return {
            ...prev,
            news: nextAdminNews,
          media: pickAdminSlice('media', allMediaRes, prev.media),
          subscriptions: pickAdminSlice('subscriptions', allSubsRes, prev.subscriptions),
          payments: pickAdminSlice('payments', allPayRes, prev.payments),
          commercialLeads: pickAdminSlice('commercialLeads', allLeadsRes, prev.commercialLeads),
          contacts: pickAdminSlice('contacts', allContactsRes, prev.contacts),
          resumes: pickAdminSlice('resumes', allResumesRes, prev.resumes),
          users: pickAdminSlice('users', allUsersRes, prev.users),
          auditLogs: allLogsRes.ok ? allLogsRes.docs : prev.auditLogs,
          analyticsEvents:
            prev.analyticsEvents.length > 0 ? prev.analyticsEvents : readLocalAnalyticsEvents(),
          comments: pickAdminSlice('comments', allCommentsRes, prev.comments),
          companies: pickAdminSlice('companies', allCompaniesRes, prev.companies, hydrateCompanyDefaults),
          banners: pickAdminSlice('banners', allBannersRes, prev.banners),
          advertisements: pickAdminSlice('advertisements', allAdsRes, prev.advertisements),
          jobs: pickAdminSlice('jobs', allJobsRes, prev.jobs),
          classifieds: pickAdminSlice('classifieds', allClassifiedsRes, prev.classifieds),
          plans: pickAdminSlice('plans', allPlansRes, prev.plans, (arr) =>
            resolvePortalPlans(arr, seeded.has('plans') || DIRECT_FIRESTORE_EMPTY_ALLOWED_SLICES.has('plans'))
          ),
          categories: pickAdminSlice('categories', allCatsRes, prev.categories),
          videos: pickAdminSlice('videos', allVideosRes, prev.videos),
          radioPrograms: pickAdminSlice('radioPrograms', allRadioProgRes, prev.radioPrograms),
          socialLinks: pickAdminSlice('socialLinks', allSocialRes, prev.socialLinks),
          tourism: pickAdminSlice('tourism', allTourismRes, prev.tourism),
          restaurants: pickAdminSlice('restaurants', allRestRes, prev.restaurants),
          menus: pickAdminSlice('menus', allMenusRes, prev.menus),
          publicServices: pickAdminSlice('publicServices', allPublicServRes, prev.publicServices),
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

    // Pull fresh server/Vercel-Blob sync snapshot; immediately use ?fresh=1 for 2 min after any write
    const syncUrl = shouldForceFreshSync()
      ? `/api/portal-sync?fresh=1&_=${Date.now()}`
      : `/api/portal-sync?_=${Date.now()}`;
    fetch(syncUrl, { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.slices || typeof data.slices !== 'object') return;
        const rawSlices = data.slices as Record<string, unknown>;
        serverSyncedSlicesRef.current = { ...rawSlices };
        const serverTombstones =
          rawSlices.__tombstones && typeof rawSlices.__tombstones === 'object'
            ? (rawSlices.__tombstones as Record<string, string[]>)
            : {};
        const localTombstones = readDeletedTombstones();
        const combinedTombstones: Record<string, string[]> = { ...localTombstones };
        for (const [k, ids] of Object.entries(serverTombstones)) {
          if (Array.isArray(ids)) {
            combinedTombstones[k] = Array.from(new Set([...(combinedTombstones[k] || []), ...ids]));
          }
        }
        serverTombstonesRef.current = combinedTombstones;
        const pendingKeys = readPendingSyncKeys();

        if (Array.isArray(rawSlices.news)) {
          serverSyncedNewsRef.current = filterOutTombstones(
            (rawSlices.news as Array<Record<string, unknown>>).map((n) => normalizeNewsArticle(n)),
            'news',
            combinedTombstones
          );
        }

        setState((prev) => {
          const nextUpdates: Partial<PortalState> = {};
          for (const [rawKey, val] of Object.entries(rawSlices)) {
            if (rawKey.startsWith('__')) continue;
            const key = rawKey as keyof PortalState;
            // Always merge 'news' and 'comments' so both Firestore and server-synced items appear newest-first
            if (
              key !== 'news' &&
              key !== 'comments' &&
              firestoreLiveLoadedRef.current.has(key) &&
              !pendingKeys.has(rawKey)
            ) {
              continue;
            }
            if (Array.isArray(val)) {
              let cleaned = filterOutTombstones(val as Array<{ id?: string }>, key, combinedTombstones);
              if (key === 'news') {
                let normalized = cleaned.map((n) =>
                  normalizeNewsArticle(n as unknown as Record<string, unknown>)
                );
                let mergedNews =
                  prev.news.length > 0
                    ? mergeNewsLists(normalized, prev.news)
                    : sortNewsNewestFirst(normalized);
                if (hasCustomRealNews(mergedNews)) {
                  mergedNews = mergedNews.filter(
                    (n) => !n.id || !DEFAULT_SEED_NEWS_IDS.has(n.id)
                  );
                }
                if (mergedNews.length > 0) {
                  nextUpdates.news = mergedNews;
                  writeFirestoreCacheSlices({ news: mergedNews });
                }
              } else if (key === 'comments') {
                const incomingComments = cleaned as CommentItem[];
                if (incomingComments.length > 0) {
                  nextUpdates.comments = mergeCommentLists(incomingComments, prev.comments);
                }
              } else if (key === 'companies') {
                const prevCompanies = Array.isArray(prev.companies) ? prev.companies : [];
                const mergedCompanies = mergeRecordListsByUpdatedAt(
                  prevCompanies as Array<{ id?: string; updatedAt?: string; createdAt?: string }>,
                  cleaned as Array<{ id?: string; updatedAt?: string; createdAt?: string }>
                );
                nextUpdates.companies = hydrateCompanyDefaults(mergedCompanies as Company[]);
              } else {
                const prevArr = Array.isArray(prev[key])
                  ? (prev[key] as Array<{ id?: string; updatedAt?: string; createdAt?: string }>)
                  : [];
                const mergedArr =
                  prevArr.length > 0
                    ? mergeRecordListsByUpdatedAt(
                        prevArr,
                        cleaned as Array<{ id?: string; updatedAt?: string; createdAt?: string }>
                      )
                    : cleaned;
                nextUpdates[key] = mergedArr as never;
              }
            } else if (val && typeof val === 'object') {
              if (key === 'settings') {
                const prevTs = parseNewsDateMs(prev.settings?.updatedAt);
                const nextTs = parseNewsDateMs((val as Partial<PortalSettings>)?.updatedAt);
                if (nextTs >= prevTs) {
                  nextUpdates.settings = normalizeSettingsDoc(val as Partial<PortalSettings>);
                }
              } else if (key === 'radioSettings') {
                const prevTs = parseNewsDateMs(prev.radioSettings?.updatedAt);
                const nextTs = parseNewsDateMs((val as RadioSettings)?.updatedAt);
                if (nextTs >= prevTs) {
                  nextUpdates.radioSettings = val as RadioSettings;
                }
              }
            }
          }
          if (Object.keys(nextUpdates).length === 0) return prev;
          return { ...prev, ...nextUpdates };
        });

        if (
          rawSlices.radioSettings &&
          (!firestoreLiveLoadedRef.current.has('radioSettings') || pendingKeys.has('radioSettings'))
        ) {
          setRadioContextSettings(rawSlices.radioSettings as RadioSettings);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [setRadioContextSettings]);

  // Single lightweight real-time Firestore listener for published news (auto-stops on 429 quota exceeded)
  useEffect(() => {
    if (quotaExceededRef.current) return;
    let unsub: (() => void) | null = null;
    try {
      const q = query(
        collection(db, 'news'),
        where('status', '==', 'published'),
        limit(100)
      );
      unsub = onSnapshot(
        q,
        (snapshot) => {
          const liveDocs = snapshot.docs.map((d) =>
            normalizeNewsArticle({ id: d.id, ...(d.data() as Record<string, unknown>) })
          );
          if (liveDocs.length === 0) return;
          const localTombstones = readDeletedTombstones();
          const mergedTombstones: Record<string, string[]> = { ...localTombstones };
          if (serverTombstonesRef.current.news?.length) {
            mergedTombstones.news = Array.from(
              new Set([...(mergedTombstones.news || []), ...serverTombstonesRef.current.news])
            );
          }
          const cleanLive = filterOutTombstones(liveDocs, 'news', mergedTombstones);
          const cleanBlob = filterOutTombstones(
            serverSyncedNewsRef.current.map((n) =>
              normalizeNewsArticle(n as unknown as Record<string, unknown>)
            ),
            'news',
            mergedTombstones
          );
          let combined = mergeNewsLists(cleanLive, cleanBlob);
          if (hasCustomRealNews(combined)) {
            combined = combined.filter((n) => !n.id || !DEFAULT_SEED_NEWS_IDS.has(n.id));
          }
          const sorted = sortNewsNewestFirst(combined);
          if (sorted.length > 0) {
            firestoreLiveLoadedRef.current.add('news');
            setState((prev) => ({ ...prev, news: sorted }));
            writeFirestoreCacheSlices({ news: sorted }, { newsFetchedAt: Date.now() });
          }
        },
        (err) => {
          if (isQuotaExceededError(err)) {
            quotaExceededRef.current = true;
            setFirestoreQuotaExceeded(true);
            setLastFirestoreError(
              'Cota diária gratuita do Firestore atingida no Google Cloud. Notícias carregadas via Vercel Blob.'
            );
            if (unsub) {
              unsub();
              unsub = null;
            }
          }
        }
      );
    } catch {
      // ignore listener initialization error
    }
    return () => {
      if (unsub) unsub();
    };
  }, []);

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
              : msg.key === 'settings' && msg.value
              ? normalizeSettingsDoc(msg.value as Partial<PortalSettings>)
              : msg.value;
          setState((prev) => ({ ...prev, [msg.key!]: nextValue }));
          if (msg.key === 'radioSettings' && msg.value) {
            setRadioContextSettings(msg.value as RadioSettings);
          }
        }
      };
    }

    const onStorage = (evt: StorageEvent) => {
      if (evt.key === LOCAL_PENDING_SYNC_KEY || evt.key === LOCAL_PENDING_DELETES_KEY) {
        refreshPendingCounter();
        return;
      }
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
          ...(parsed.settings ? { settings: normalizeSettingsDoc(parsed.settings) } : {}),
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
  }, [refreshPendingCounter, setRadioContextSettings]);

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
          const flushed = await flushPendingOverridesToFirestore();
          if (flushed.synced > 0) {
            await refreshPublicData(true);
          }
        } catch {
          // ignore token fetch error
        }
        if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
          void refreshAdminData(true);
        }
      }
    });
    void refreshPublicData();

    let lastVisibilityRefreshAt = Date.now();
    const handleVisibilityRefresh = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (quotaExceededRef.current) return;
      const now = Date.now();
      if (now - lastVisibilityRefreshAt < NEWS_CACHE_TTL_MS) return;
      lastVisibilityRefreshAt = now;
      void refreshPublicData();
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityRefresh);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleVisibilityRefresh);
    }

    return () => {
      unsub();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityRefresh);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleVisibilityRefresh);
      }
    };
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
        source:
          typeof document !== 'undefined' && document.referrer
            ? document.referrer.slice(0, 120)
            : 'direto',
        sessionId: getSessionId(),
        createdAt: new Date().toISOString(),
      };

      // Store analytics events locally (zero Firestore daily write units consumed per visit/click!)
      setState((prev) => {
        const nextEvents = [event, ...prev.analyticsEvents].slice(0, 200);
        writeLocalAnalyticsEvents(nextEvents);
        return {
          ...prev,
          analyticsEvents: nextEvents,
        };
      });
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
        action: action.slice(0, 100),
        module: module.slice(0, 60),
        details: details.slice(0, 400),
        severity,
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        auditLogs: [entry, ...prev.auditLogs].slice(0, 120),
      }));

      // Deduplicate rapid repeated audit entries & skip when quota is exhausted
      const dedupKey = `${entry.action}:${entry.module}:${entry.details}`;
      const now = Date.now();
      if (lastAuditKeyRef.current.key === dedupKey && now - lastAuditKeyRef.current.at < 15000) {
        return;
      }
      lastAuditKeyRef.current = { key: dedupKey, at: now };

      if (auth.currentUser && !firestoreQuotaExceeded) {
        try {
          const payload = sanitizeFirestorePayload(entry as unknown as Record<string, unknown>);
          await setDoc(doc(db, 'audit_logs', id), payload);
        } catch (err) {
          console.warn('Audit log Firestore skip:', err);
        }
      }
    },
    [adminSession?.email, firebaseUser?.email, firebaseUser?.uid, firestoreQuotaExceeded]
  );

  const applySliceToLocalAndCache = useCallback(
    <T,>(stateKey: keyof PortalState, nextList: T[], persistLocalOverride: boolean) => {
      const now = Date.now();
      if (persistLocalOverride) {
        writeLocalOverride(stateKey, nextList as unknown as PortalState[typeof stateKey]);
      } else {
        removeLocalOverrideKey(stateKey);
      }
      writeFirestoreCacheSlices(
        { [stateKey]: nextList } as Partial<PortalState>,
        stateKey === 'news'
          ? { newsFetchedAt: now, adminFetchedAt: now }
          : { catalogFetchedAt: now, adminFetchedAt: now }
      );
      broadcastSliceUpdate(stateKey, nextList);
      if (stateKey === 'plans') {
        try {
          localStorage.setItem('fstv_plans_local', JSON.stringify(nextList));
        } catch {
          // ignore
        }
      }
      if (stateKey === 'companies') {
        try {
          localStorage.setItem('fstv_companies_local', JSON.stringify(nextList));
        } catch {
          // ignore
        }
      }
    },
    []
  );

  const saveItem = useCallback(
    async <T extends { id?: string }>(
      collectionName: string,
      stateKey: keyof PortalState,
      item: T,
      auditAction?: string
    ): Promise<T> => {
      const id =
        item.id || `${collectionName}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const prevState = stateRef.current;
      const prevSlice = prevState[stateKey];
      const list = Array.isArray(prevSlice) ? prevSlice : [];
      const existingItem = list.find((x: any) => x.id === id);

      const candidateWithId = { ...item, id };
      // No-op write guard: skip Firestore & Vercel Blob writes when record did not change
      if (
        existingItem &&
        stableComparablePayload(existingItem) === stableComparablePayload(candidateWithId)
      ) {
        return existingItem as unknown as T;
      }

      // Always stamp updatedAt so edits deterministically beat older cached copies across devices/Lambdas
      const withId = {
        ...item,
        id,
        updatedAt: new Date().toISOString(),
      } as T;

      const exists = Boolean(existingItem);
      const rawUpdated = exists
        ? list.map((x: any) => (x.id === id ? withId : x))
        : [withId, ...list];
      const updated = (
        stateKey === 'news'
          ? sortNewsNewestFirst(
              rawUpdated.map((n) => normalizeNewsArticle(n as unknown as Record<string, unknown>))
            )
          : rawUpdated
      ) as PortalState[typeof stateKey];

      // If this ID was previously deleted/pending-delete, clear the tombstone
      const nextTombstones = removeDeletedTombstone(stateKey, id);
      removePendingDelete(collectionName, id);
      const nextSeeded = addSeededSlices([stateKey]);

      const prevServerNews =
        stateKey === 'news' ? [...serverSyncedNewsRef.current] : [];
      const prevServerNewsTombstones =
        stateKey === 'news' ? [...(serverTombstonesRef.current.news || [])] : [];

      if (stateKey === 'news') {
        const normalizedSaved = normalizeNewsArticle(withId as unknown as Record<string, unknown>);
        serverSyncedNewsRef.current = mergeNewsLists([normalizedSaved], serverSyncedNewsRef.current);
        if (serverTombstonesRef.current.news) {
          serverTombstonesRef.current.news = serverTombstonesRef.current.news.filter((t) => t !== id);
        }
      }

      setState((prev) => ({ ...prev, [stateKey]: updated }));
      applySliceToLocalAndCache(stateKey, updated as unknown[], !auth.currentUser);

      let persistedToFirestore = false;
      if (auth.currentUser) {
        try {
          await ensureSliceMaterializedInFirestore(stateKey, updated as unknown as Array<{ id?: string }>);
          const payload = sanitizeFirestorePayload(withId as unknown as Record<string, unknown>);
          await setDoc(doc(db, collectionName, id), payload, { merge: true });
          await persistSyncMetaToFirestore(nextSeeded, nextTombstones);
          removePendingSyncKey(stateKey);
          firestoreLiveLoadedRef.current.add(stateKey);
          setFirestoreSeeded(true);
          setFirestoreQuotaExceeded(false);
          setLastFirestoreError(null);
          setLastPersistTarget('firestore');
          persistedToFirestore = true;
          refreshPendingCounter();
        } catch (err) {
          if (isQuotaExceededError(err)) {
            writeLocalOverride(stateKey, updated);
            markPendingSyncKey(stateKey);
            setFirestoreQuotaExceeded(true);
            setLastFirestoreError(
              'Cota diária gratuita do Firestore atingida; alteração salva localmente para sincronização automática.'
            );
            setLastPersistTarget('local');
            refreshPendingCounter();
          } else {
            // Rollback optimistic UI state when Firestore rejects a write (e.g. validation or permissions)
            setState((prev) => ({ ...prev, [stateKey]: prevSlice }));
            applySliceToLocalAndCache<unknown>(
              stateKey,
              Array.isArray(prevSlice) ? (prevSlice as unknown[]) : [],
              false
            );
            setLastFirestoreError(err instanceof Error ? err.message : String(err));
            refreshPendingCounter();
            handleFirestoreError(err, OperationType.WRITE, `${collectionName}/${id}`);
          }
        }
      } else {
        markPendingSyncKey(stateKey);
        setLastPersistTarget('local');
        refreshPendingCounter();
      }

      let finalSavedItem: T = withId;
      let persistedToBlob = false;
      let syncErrorMsg: string | undefined;
      if (adminSession?.email || adminTokenRef.current || auth.currentUser) {
        const syncRes = await pushServerSyncMutation({
          action: 'upsert',
          stateKey,
          item: withId,
        });
        persistedToBlob = syncRes.persistedToBlob;
        syncErrorMsg = syncRes.blobError;
        if (syncRes.persistedToBlob) {
          if (syncRes.item && typeof syncRes.item === 'object') {
            finalSavedItem = syncRes.item as T;
            const optimizedList = (
              Array.isArray(updated)
                ? (updated as Array<{ id?: string }>).map((x) =>
                    x?.id === id ? (finalSavedItem as unknown as { id?: string }) : x
                  )
                : updated
            ) as PortalState[typeof stateKey];
            if (stateKey === 'news') {
              const normOpt = normalizeNewsArticle(
                finalSavedItem as unknown as Record<string, unknown>
              );
              serverSyncedNewsRef.current = mergeNewsLists([normOpt], serverSyncedNewsRef.current);
            }
            setState((prev) => ({ ...prev, [stateKey]: optimizedList }));
            applySliceToLocalAndCache(stateKey, optimizedList as unknown[], false);
          }
          removePendingSyncKey(stateKey);
          removeLocalOverrideKey(stateKey);
          markPortalJustWrote();
          if (!persistedToFirestore) {
            setLastPersistTarget('blob');
          }
          refreshPendingCounter();
        } else if (!persistedToFirestore && syncRes.blobError) {
          setLastFirestoreError(syncRes.blobError);
          setLastPersistTarget('local');
        }
      }

      // CRITICAL: Never silently claim a news article is published when BOTH cloud backends failed!
      if (stateKey === 'news' && !persistedToFirestore && !persistedToBlob) {
        serverSyncedNewsRef.current = prevServerNews;
        serverTombstonesRef.current = {
          ...serverTombstonesRef.current,
          news: prevServerNewsTombstones,
        };
        setState((prev) => ({ ...prev, news: prevSlice as NewsArticle[] }));
        applySliceToLocalAndCache<unknown>(
          stateKey,
          Array.isArray(prevSlice) ? (prevSlice as unknown[]) : [],
          false
        );
        const detail =
          syncErrorMsg ||
          'Nenhuma gravação confirmada no Firestore nem no Vercel Blob. Verifique sua sessão administrativa e tente novamente.';
        throw new Error(detail);
      }

      if (auditAction) {
        void logAudit(auditAction, collectionName, `Registro ${id} salvo.`);
      }
      return finalSavedItem;
    },
    [
      adminSession?.email,
      applySliceToLocalAndCache,
      ensureSliceMaterializedInFirestore,
      logAudit,
      persistSyncMetaToFirestore,
      pushServerSyncMutation,
      refreshPendingCounter,
    ]
  );

  // Public community submission (A Voz do Povo + article comments) writes directly to Firestore
  // even when the visitor is not authenticated, plus mirrors Voz do Povo to /api/voz-do-povo.
  const submitPublicComment = useCallback(
    async (
      comment: Omit<CommentItem, 'id'>
    ): Promise<{
      item: CommentItem;
      persistedToFirestore: boolean;
      persistedToServer: boolean;
      quotaExceeded: boolean;
      errorMessage?: string;
    }> => {
      const isVoz = comment.newsId === 'voz-do-povo';
      const id = `${isVoz ? 'voz' : 'cmt'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const cleanAuthor = (comment.authorName || 'Morador(a) de Iracema').trim().slice(0, 100);
      const safeAuthor = cleanAuthor.length >= 2 ? cleanAuthor : 'Morador(a) de Iracema';
      const cleanContent = (comment.content || '').trim().slice(0, 1000);
      const createdAt = comment.createdAt || new Date().toISOString();

      const item: CommentItem = {
        id,
        newsId: comment.newsId || 'voz-do-povo',
        authorName: safeAuthor,
        content: cleanContent,
        ...(comment.messageType ? { messageType: comment.messageType } : {}),
        ...(comment.mediaName ? { mediaName: comment.mediaName.slice(0, 180) } : {}),
        ...(comment.mediaUrl && comment.mediaUrl.length <= 50000
          ? { mediaUrl: comment.mediaUrl }
          : {}),
        status: 'pending',
        createdAt,
      };

      const prevComments = stateRef.current.comments;
      const mergedNext = mergeCommentLists([item], prevComments);
      setState((prev) => ({ ...prev, comments: mergedNext }));
      applySliceToLocalAndCache('comments', mergedNext, true);

      let persistedToFirestore = false;
      let persistedToServer = false;
      let quotaExceeded = false;
      let errorMessage: string | undefined;

      try {
        const payload = sanitizeFirestorePayload(item as unknown as Record<string, unknown>);
        await setDoc(doc(db, 'comments', id), payload);
        persistedToFirestore = true;
        setFirestoreQuotaExceeded(false);
        setLastFirestoreError(null);
      } catch (err) {
        if (isQuotaExceededError(err)) {
          quotaExceeded = true;
          setFirestoreQuotaExceeded(true);
          setLastFirestoreError(
            'Cota diária gratuita de leituras/gravações do Firestore atingida temporariamente.'
          );
        }
        errorMessage = err instanceof Error ? err.message : String(err);
      }

      if (isVoz) {
        try {
          const res = await fetch('/api/voz-do-povo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(item),
          });
          if (res.ok) {
            const data = (await res.json()) as { ok?: boolean; persistedToBlob?: boolean };
            persistedToServer = Boolean(data.ok && data.persistedToBlob);
          }
        } catch {
          // ignore network errors on secondary mirror
        }
      }

      if (persistedToFirestore) {
        removeLocalOverrideKey('comments');
        removePendingSyncKey('comments');
        setLastPersistTarget('firestore');
      } else {
        markPendingSyncKey('comments');
        setLastPersistTarget(persistedToServer ? 'blob' : 'local');
      }
      refreshPendingCounter();

      return { item, persistedToFirestore, persistedToServer, quotaExceeded, errorMessage };
    },
    [applySliceToLocalAndCache, refreshPendingCounter]
  );

  const deleteItem = useCallback(
    async (
      collectionName: string,
      stateKey: keyof PortalState,
      id: string,
      auditAction?: string
    ) => {
      const prevState = stateRef.current;
      const prevSlice = prevState[stateKey];
      const list = Array.isArray(prevSlice) ? prevSlice : [];
      const updated = list.filter((x: any) => x.id !== id) as PortalState[typeof stateKey];

      const nextTombstones = addDeletedTombstone(stateKey, id);
      const nextSeeded = addSeededSlices([stateKey]);

      const prevServerNews =
        stateKey === 'news' ? [...serverSyncedNewsRef.current] : [];
      const prevServerNewsTombstones =
        stateKey === 'news' ? [...(serverTombstonesRef.current.news || [])] : [];

      if (stateKey === 'news') {
        serverSyncedNewsRef.current = serverSyncedNewsRef.current.filter((n) => n.id !== id);
        serverTombstonesRef.current = {
          ...serverTombstonesRef.current,
          news: Array.from(new Set([...(serverTombstonesRef.current.news || []), id])),
        };
      }

      setState((prev) => ({ ...prev, [stateKey]: updated }));
      applySliceToLocalAndCache(stateKey, updated as unknown[], !auth.currentUser);

      let persistedToFirestore = false;
      if (auth.currentUser) {
        try {
          await ensureSliceMaterializedInFirestore(stateKey, updated as unknown as Array<{ id?: string }>);
          await deleteDoc(doc(db, collectionName, id));
          await persistSyncMetaToFirestore(nextSeeded, nextTombstones);
          removePendingDelete(collectionName, id);
          firestoreLiveLoadedRef.current.add(stateKey);
          setFirestoreSeeded(true);
          setFirestoreQuotaExceeded(false);
          setLastFirestoreError(null);
          persistedToFirestore = true;
          refreshPendingCounter();
        } catch (err) {
          if (isQuotaExceededError(err)) {
            writeLocalOverride(stateKey, updated);
            addPendingDelete({ collectionName, stateKey, id });
            setFirestoreQuotaExceeded(true);
            refreshPendingCounter();
          } else {
            if (stateKey === 'news') {
              serverSyncedNewsRef.current = prevServerNews;
              serverTombstonesRef.current = {
                ...serverTombstonesRef.current,
                news: prevServerNewsTombstones,
              };
            }
            setState((prev) => ({ ...prev, [stateKey]: prevSlice }));
            removeDeletedTombstone(stateKey, id);
            applySliceToLocalAndCache<unknown>(
              stateKey,
              Array.isArray(prevSlice) ? (prevSlice as unknown[]) : [],
              false
            );
            setLastFirestoreError(err instanceof Error ? err.message : String(err));
            refreshPendingCounter();
            handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${id}`);
          }
        }
      } else {
        writeLocalOverride(stateKey, updated);
        addPendingDelete({ collectionName, stateKey, id });
        refreshPendingCounter();
      }

      let persistedToBlob = false;
      let syncErrorMsg: string | undefined;
      if (adminSession?.email || adminTokenRef.current || auth.currentUser) {
        const syncRes = await pushServerSyncMutation({
          action: 'delete',
          stateKey,
          id,
        });
        persistedToBlob = syncRes.persistedToBlob;
        syncErrorMsg = syncRes.blobError;
        if (syncRes.persistedToBlob) {
          removePendingDelete(collectionName, id);
          removeLocalOverrideKey(stateKey);
          markPortalJustWrote();
          if (!persistedToFirestore) {
            setLastPersistTarget('blob');
          }
          refreshPendingCounter();
        } else if (!persistedToFirestore && syncRes.blobError) {
          setLastFirestoreError(syncRes.blobError);
          setLastPersistTarget('local');
        }
      }

      if (stateKey === 'news' && !persistedToFirestore && !persistedToBlob) {
        serverSyncedNewsRef.current = prevServerNews;
        serverTombstonesRef.current = {
          ...serverTombstonesRef.current,
          news: prevServerNewsTombstones,
        };
        removePendingDelete(collectionName, id);
        removeDeletedTombstone(stateKey, id);
        setState((prev) => ({ ...prev, news: prevSlice as NewsArticle[] }));
        applySliceToLocalAndCache<unknown>(
          stateKey,
          Array.isArray(prevSlice) ? (prevSlice as unknown[]) : [],
          false
        );
        const detail =
          syncErrorMsg ||
          'Nenhuma exclusão confirmada no Firestore nem no Vercel Blob. Verifique sua sessão administrativa e tente novamente.';
        throw new Error(detail);
      }

      if (auditAction) {
        void logAudit(auditAction, collectionName, `Registro ${id} removido.`, 'warning');
      }
    },
    [
      adminSession?.email,
      applySliceToLocalAndCache,
      ensureSliceMaterializedInFirestore,
      logAudit,
      persistSyncMetaToFirestore,
      pushServerSyncMutation,
      refreshPendingCounter,
    ]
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

      normalized.forEach((n) => {
        if (n.id) {
          removeDeletedTombstone('news', n.id);
          removePendingDelete('news', n.id);
        }
      });
      const nextSeeded = addSeededSlices(['news']);

      const prevNews = stateRef.current.news;
      const mergedForSync = mergeNewsLists(normalized, prevNews);

      setState((prev) => ({ ...prev, news: mergedForSync }));
      applySliceToLocalAndCache('news', mergedForSync, !auth.currentUser);

      let persistedToFirestore = false;
      if (auth.currentUser) {
        try {
          for (let i = 0; i < normalized.length; i += 400) {
            const chunk = normalized.slice(i, i + 400);
            const batch = writeBatch(db);
            for (const item of chunk) {
              const clean = sanitizeFirestorePayload(item as unknown as Record<string, unknown>);
              batch.set(doc(db, 'news', item.id!), clean, { merge: true });
            }
            await batch.commit();
          }
          await persistSyncMetaToFirestore(nextSeeded, readDeletedTombstones());
          removePendingSyncKey('news');
          firestoreLiveLoadedRef.current.add('news');
          setFirestoreSeeded(true);
          persistedToFirestore = true;
          refreshPendingCounter();
        } catch (err) {
          if (isQuotaExceededError(err)) {
            writeLocalOverride('news', mergedForSync);
            markPendingSyncKey('news');
            setFirestoreQuotaExceeded(true);
            refreshPendingCounter();
          } else {
            console.warn('Importação em lote Firestore:', err);
          }
        }
      } else {
        markPendingSyncKey('news');
        refreshPendingCounter();
      }

      let persistedToBlob = false;
      let syncErrorMsg: string | undefined;
      if (adminSession?.email || adminTokenRef.current || auth.currentUser) {
        const syncRes = await pushServerSyncSlice('news', mergedForSync);
        persistedToBlob = syncRes.persistedToBlob;
        syncErrorMsg = syncRes.blobError;
        if (syncRes.persistedToBlob) {
          removePendingSyncKey('news');
          removeLocalOverrideKey('news');
          markPortalJustWrote();
          if (!persistedToFirestore) setLastPersistTarget('blob');
          refreshPendingCounter();
        }
      }

      if (!persistedToFirestore && !persistedToBlob) {
        setState((prev) => ({ ...prev, news: prevNews }));
        applySliceToLocalAndCache('news', prevNews, false);
        throw new Error(
          syncErrorMsg ||
            'Nenhuma gravação em lote confirmada no Vercel Blob nem no Firestore.'
        );
      }

      void logAudit(
        'Importar notícias (JSON)',
        'news',
        `${normalized.length} notícia(s) importadas para o portal.`
      );
      return { imported: normalized.length };
    },
    [
      adminSession?.email,
      applySliceToLocalAndCache,
      logAudit,
      persistSyncMetaToFirestore,
      pushServerSyncSlice,
      refreshPendingCounter,
    ]
  );

  const saveSettings = useCallback(
    async (next: PortalSettings) => {
      const updated = normalizeSettingsDoc({
        ...next,
        id: 'default',
        updatedAt: new Date().toISOString(),
      });
      const now = Date.now();
      const prevSettings = stateRef.current.settings;

      setState((prev) => ({ ...prev, settings: updated }));
      writeFirestoreCacheSlices({ settings: updated }, { catalogFetchedAt: now, adminFetchedAt: now });
      broadcastSliceUpdate('settings', updated);

      let persistedToFirestore = false;
      if (auth.currentUser) {
        try {
          const payload = sanitizeFirestorePayload(updated as unknown as Record<string, unknown>);
          await setDoc(doc(db, 'settings', 'default'), payload, { merge: true });
          removeLocalOverrideKey('settings');
          removePendingSyncKey('settings');
          firestoreLiveLoadedRef.current.add('settings');
          setFirestoreSeeded(true);
          setFirestoreQuotaExceeded(false);
          setLastFirestoreError(null);
          persistedToFirestore = true;
          refreshPendingCounter();
        } catch (err) {
          if (isQuotaExceededError(err)) {
            writeLocalOverride('settings', updated);
            markPendingSyncKey('settings');
            setFirestoreQuotaExceeded(true);
            refreshPendingCounter();
          } else {
            setState((prev) => ({ ...prev, settings: prevSettings }));
            setLastFirestoreError(err instanceof Error ? err.message : String(err));
            handleFirestoreError(err, OperationType.WRITE, 'settings/default');
          }
        }
      } else {
        writeLocalOverride('settings', updated);
        markPendingSyncKey('settings');
        refreshPendingCounter();
      }

      let persistedToBlob = false;
      let syncErrorMsg: string | undefined;
      if (adminSession?.email || adminTokenRef.current || auth.currentUser) {
        const syncRes = await pushServerSyncSlice('settings', updated);
        persistedToBlob = syncRes.persistedToBlob;
        syncErrorMsg = syncRes.blobError;
        if (syncRes.persistedToBlob) {
          removeLocalOverrideKey('settings');
          removePendingSyncKey('settings');
          markPortalJustWrote();
          if (!persistedToFirestore) setLastPersistTarget('blob');
          refreshPendingCounter();
        }
      }
      if (!persistedToFirestore && !persistedToBlob) {
        setState((prev) => ({ ...prev, settings: prevSettings }));
        throw new Error(
          syncErrorMsg ||
            'Não foi possível salvar as configurações no Vercel Blob nem no Firestore.'
        );
      }
      void logAudit('Atualizar configurações gerais', 'settings', 'Configurações do portal atualizadas.');
    },
    [adminSession?.email, logAudit, pushServerSyncSlice, refreshPendingCounter]
  );

  const saveRadioSettings = useCallback(
    async (next: RadioSettings) => {
      const updated = { ...next, id: 'default', updatedAt: new Date().toISOString() };
      const now = Date.now();
      const prevRadio = stateRef.current.radioSettings;

      setState((prev) => ({ ...prev, radioSettings: updated }));
      setRadioContextSettings(updated);
      writeFirestoreCacheSlices(
        { radioSettings: updated },
        { catalogFetchedAt: now, adminFetchedAt: now }
      );
      broadcastSliceUpdate('radioSettings', updated);

      let persistedToFirestore = false;
      if (auth.currentUser) {
        try {
          const payload = sanitizeFirestorePayload(updated as unknown as Record<string, unknown>);
          await setDoc(doc(db, 'radio_settings', 'default'), payload, { merge: true });
          removeLocalOverrideKey('radioSettings');
          removePendingSyncKey('radioSettings');
          firestoreLiveLoadedRef.current.add('radioSettings');
          setFirestoreSeeded(true);
          setFirestoreQuotaExceeded(false);
          setLastFirestoreError(null);
          persistedToFirestore = true;
          refreshPendingCounter();
        } catch (err) {
          if (isQuotaExceededError(err)) {
            writeLocalOverride('radioSettings', updated);
            markPendingSyncKey('radioSettings');
            setFirestoreQuotaExceeded(true);
            refreshPendingCounter();
          } else {
            setState((prev) => ({ ...prev, radioSettings: prevRadio }));
            setRadioContextSettings(prevRadio);
            setLastFirestoreError(err instanceof Error ? err.message : String(err));
            handleFirestoreError(err, OperationType.WRITE, 'radio_settings/default');
          }
        }
      } else {
        writeLocalOverride('radioSettings', updated);
        markPendingSyncKey('radioSettings');
        refreshPendingCounter();
      }

      let persistedToBlob = false;
      let syncErrorMsg: string | undefined;
      if (adminSession?.email || adminTokenRef.current || auth.currentUser) {
        const syncRes = await pushServerSyncSlice('radioSettings', updated);
        persistedToBlob = syncRes.persistedToBlob;
        syncErrorMsg = syncRes.blobError;
        if (syncRes.persistedToBlob) {
          removeLocalOverrideKey('radioSettings');
          removePendingSyncKey('radioSettings');
          markPortalJustWrote();
          if (!persistedToFirestore) setLastPersistTarget('blob');
          refreshPendingCounter();
        }
      }
      if (!persistedToFirestore && !persistedToBlob) {
        setState((prev) => ({ ...prev, radioSettings: prevRadio }));
        setRadioContextSettings(prevRadio);
        throw new Error(
          syncErrorMsg ||
            'Não foi possível salvar as configurações da Rádio no Vercel Blob nem no Firestore.'
        );
      }
      void logAudit('Atualizar Rádio Web', 'radio_settings', `Streaming: ${updated.streamUrl}`);
    },
    [adminSession?.email, logAudit, pushServerSyncSlice, refreshPendingCounter, setRadioContextSettings]
  );

  const syncPendingToCloudNow = useCallback(async () => {
    const res = await flushPendingOverridesToFirestore();
    if (res.synced > 0) {
      await refreshPublicData(true);
      await refreshAdminData(true);
    }
    return res;
  }, [flushPendingOverridesToFirestore, refreshAdminData, refreshPublicData]);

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
      const allSeeded = addSeededSlices(Object.keys(COLLECTION_FOR_SLICE));
      await persistSyncMetaToFirestore(allSeeded, readDeletedTombstones());
      setFirestoreSeeded(true);
      await refreshPublicData(true);
      return { ok: true, message: 'Estrutura inicial sincronizada com sucesso no Firebase Firestore!' };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
    }
  }, [persistSyncMetaToFirestore, refreshPublicData]);

  const signInWithGoogleAdmin = useCallback(async () => {
    const result = await signInWithPopup(auth, googleProvider);
    const u = result.user;
    const token = await u.getIdToken();
    setAdminSession({
      email: u.email || 'admin@folhaserranatv',
      role: 'SUPERADMINISTRADOR',
      token,
      mode: 'firebase',
    });
    if (
      u.email === 'admin@x.com' ||
      u.email === 'jonasthugsantos@gmail.com' ||
      u.email === 'jonasjessicalove@gmail.com' ||
      u.uid === 'HOtYNAoDj7M0ZfZh3B3ogzVA7FL2'
    ) {
      await setDoc(
        doc(db, 'admins', u.uid),
        {
          uid: u.uid,
          email: u.email || 'admin@x.com',
          role: 'SUPERADMINISTRADOR',
          active: true,
          createdAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    }
    const flushed = await flushPendingOverridesToFirestore();
    if (flushed.synced > 0) {
      await refreshPublicData(true);
    }
    void refreshAdminData(true);
    void logAudit('Login Google Firebase', 'security', `Acesso administrativo por ${u.email}`, 'security');
    return u;
  }, [flushPendingOverridesToFirestore, logAudit, refreshAdminData, refreshPublicData, setAdminSession]);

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
        lastPersistTarget,
        pendingSyncCount,
        setAdminSession,
        signInWithGoogleAdmin,
        logoutAll,
        refreshPublicData,
        refreshAdminData,
        syncPendingToCloudNow,
        submitPublicComment,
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
