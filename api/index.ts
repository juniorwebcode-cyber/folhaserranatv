import { GoogleGenAI, Type } from '@google/genai';
import { del, head, list, put } from '@vercel/blob';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

export const apiRouter = express.Router();
apiRouter.use(express.json({ limit: '16mb' }));

function resolveFirebaseConfig(): { projectId: string; firestoreDatabaseId: string } {
  let projectId = process.env.FIREBASE_PROJECT_ID?.trim() || '';
  let firestoreDatabaseId = process.env.FIRESTORE_DATABASE_ID?.trim() || '';
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      if (!projectId && parsed.projectId) projectId = parsed.projectId;
      if (!firestoreDatabaseId && parsed.firestoreDatabaseId) {
        firestoreDatabaseId = parsed.firestoreDatabaseId;
      }
    }
  } catch {
    // ignore config read failure on serverless
  }
  return {
    projectId: projectId || 'augmented-cedar-fbpf3',
    firestoreDatabaseId:
      firestoreDatabaseId || 'ai-studio-remixremixremixf-acd47389-8c5a-4c50-8bea-b2c3a3246347',
  };
}

const { projectId: FIREBASE_PROJECT_ID, firestoreDatabaseId: FIRESTORE_DATABASE_ID } =
  resolveFirebaseConfig();
const SECRET_FILE_PATH = '/tmp/fstv_session_secret.key';
const CLAIMED_ADMIN_FILE_PATH = '/tmp/fstv_claimed_admin.json';
const ADMIN_COOKIE_NAME = 'fstv_admin_token';
const PORTAL_SYNC_BLOB_PATH = 'folha-serrana/portal-sync.json';
const PORTAL_SYNC_GZ_BLOB_PATH = 'folha-serrana/portal-sync.json.gz';
const PORTAL_SYNC_SNAPSHOTS_PREFIX = 'folha-serrana/snapshots/sync-';
const PORTAL_SYNC_FILE_PATH = '/tmp/fstv_portal_sync.json';
const PORTAL_SYNC_GZ_FILE_PATH = '/tmp/fstv_portal_sync.json.gz';
const DEFAULT_PORTAL_OG_IMAGE = 'https://i.postimg.cc/VNvw9Fcn/IMG-20261217-WA0051.jpg';

function getSessionSecret(): string {
  if (process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.trim().length >= 16) {
    return process.env.ADMIN_SESSION_SECRET.trim();
  }
  // On Vercel serverless, derive a deployment-consistent key across all cold-start instances
  // without requiring manual .env configuration.
  if (process.env.VERCEL || process.env.VERCEL_URL || process.env.VERCEL_PROJECT_ID) {
    return crypto
      .createHash('sha256')
      .update(
        [
          'folha-serrana-tv',
          process.env.VERCEL_PROJECT_ID || FIREBASE_PROJECT_ID,
          process.env.VERCEL_ENV || 'production',
        ].join(':')
      )
      .digest('hex');
  }
  try {
    if (fs.existsSync(SECRET_FILE_PATH)) {
      const saved = fs.readFileSync(SECRET_FILE_PATH, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE_PATH, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = getSessionSecret();

interface ClaimedAdminStore {
  email: string;
  salt: string;
  hash: string;
  mustChangePassword: boolean;
  updatedAt: string;
}

interface PortalSyncPayload {
  updatedAt: string;
  slices: Record<string, unknown>;
}

let claimedAdminMemory: ClaimedAdminStore | null = null;
let portalSyncMemory: PortalSyncPayload | null = null;
let portalSyncLoadedAt = 0;
let lastPortalSyncHash = '';
let lastPortalSyncRawBytes = 0;
let lastPortalSyncGzBytes = 0;
let cachedPortalSyncJsonBuf: Buffer | null = null;
let cachedPortalSyncGzBuf: Buffer | null = null;
let cachedPortalSyncEtag = '';
let cachedPortalSyncCacheKey = '';
let lastResolvedPortalSyncBlobUrl = '';
let lastResolvedSnapshotPathname = '';
let lastBlobReadMode: 'snapshot-latest' | 'direct-cdn' | 'head' | 'list' | 'memory' | 'local' = 'memory';

function getDeterministicBlobBaseUrl(): string | null {
  const storeIdEnv = (process.env.BLOB_STORE_ID || '').trim().replace(/^store_/i, '');
  if (/^[a-zA-Z0-9]{10,40}$/.test(storeIdEnv)) {
    return `https://${storeIdEnv.toLowerCase()}.public.blob.vercel-storage.com`;
  }
  const token = (process.env.BLOB_READ_WRITE_TOKEN || '').trim();
  const match = token.match(/^vercel_blob_rw_([a-zA-Z0-9]{10,40})_/);
  if (match?.[1]) {
    return `https://${match[1].toLowerCase()}.public.blob.vercel-storage.com`;
  }
  return null;
}

const IMAGE_DATA_URI_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i;

async function offloadSingleInlineImage(
  value: string,
  folder: string
): Promise<{ url: string; uploaded: boolean; savedBytes: number }> {
  if (value.length < 8_000 || !value.startsWith('data:image/')) {
    return { url: value, uploaded: false, savedBytes: 0 };
  }
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return { url: value, uploaded: false, savedBytes: 0 };
  }
  const match = value.match(IMAGE_DATA_URI_RE);
  if (!match) {
    return { url: value, uploaded: false, savedBytes: 0 };
  }
  const rawSub = match[1].toLowerCase();
  const ext = rawSub === 'jpeg' ? 'jpg' : rawSub;
  const contentType = `image/${rawSub === 'jpg' ? 'jpeg' : rawSub}`;
  const cleanB64 = match[2].replace(/\s+/g, '');
  const buf = Buffer.from(cleanB64, 'base64');
  if (buf.length < 1_024 || buf.length > 6 * 1024 * 1024) {
    return { url: value, uploaded: false, savedBytes: 0 };
  }
  const hash16 = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
  const safeFolder = folder.replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'geral';
  const pathname = `folha-serrana/${safeFolder}/img-${hash16}.${ext}`;
  try {
    const uploaded = await put(pathname, buf, {
      token,
      access: 'public',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType,
      cacheControlMaxAge: 31536000,
    });
    if (uploaded?.url) {
      return {
        url: uploaded.url,
        uploaded: true,
        savedBytes: Math.max(0, value.length - uploaded.url.length),
      };
    }
  } catch {
    // Keep original inline image safely if Blob upload fails transiently
  }
  return { url: value, uploaded: false, savedBytes: 0 };
}

async function offloadInlineImagesInValue(
  input: unknown,
  folder: string
): Promise<{ value: unknown; offloadedCount: number; savedBytes: number }> {
  if (!process.env.BLOB_READ_WRITE_TOKEN || input == null) {
    return { value: input, offloadedCount: 0, savedBytes: 0 };
  }
  if (typeof input === 'string') {
    const res = await offloadSingleInlineImage(input, folder);
    return { value: res.url, offloadedCount: res.uploaded ? 1 : 0, savedBytes: res.savedBytes };
  }
  if (Array.isArray(input)) {
    let offloadedCount = 0;
    let savedBytes = 0;
    const out: unknown[] = [];
    for (const el of input) {
      const r = await offloadInlineImagesInValue(el, folder);
      offloadedCount += r.offloadedCount;
      savedBytes += r.savedBytes;
      out.push(r.value);
    }
    return { value: out, offloadedCount, savedBytes };
  }
  if (typeof input === 'object') {
    let offloadedCount = 0;
    let savedBytes = 0;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (typeof v === 'string' && v.startsWith('data:image/') && v.length >= 8_000) {
        const res = await offloadSingleInlineImage(v, folder);
        offloadedCount += res.uploaded ? 1 : 0;
        savedBytes += res.savedBytes;
        out[k] = res.url;
      } else if (Array.isArray(v) || (v && typeof v === 'object')) {
        const r = await offloadInlineImagesInValue(v, folder);
        offloadedCount += r.offloadedCount;
        savedBytes += r.savedBytes;
        out[k] = r.value;
      } else {
        out[k] = v;
      }
    }
    return { value: out, offloadedCount, savedBytes };
  }
  return { value: input, offloadedCount: 0, savedBytes: 0 };
}

function isGzipBuffer(buf: Buffer): boolean {
  return buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b;
}

function compactSlicesForSync(slices: Record<string, unknown>): Record<string, unknown> {
  const next: Record<string, unknown> = { ...slices };
  // Never duplicate large inline base64 images inside the media catalog snapshot
  if (Array.isArray(next.media)) {
    next.media = (next.media as Array<Record<string, unknown>>)
      .filter((m) => m && typeof m === 'object')
      .map((m) => {
        const url = typeof m.url === 'string' ? m.url : '';
        if (url.startsWith('data:')) {
          return null;
        }
        return m;
      })
      .filter(Boolean);
  }
  return next;
}

function refreshPortalSyncCaches(payload: PortalSyncPayload, precomputedRaw?: Buffer, precomputedGz?: Buffer): void {
  const rawBuf = precomputedRaw || Buffer.from(JSON.stringify(payload), 'utf8');
  const slicesBuf = Buffer.from(JSON.stringify(payload.slices || {}), 'utf8');
  const hash = crypto.createHash('sha256').update(slicesBuf).digest('hex');
  lastPortalSyncHash = hash;
  lastPortalSyncRawBytes = rawBuf.length;

  // Public cached payload exposes only approved comments; admins receive full queue on /portal-sync
  const publicSlices: Record<string, unknown> = { ...(payload.slices || {}) };
  if (Array.isArray(publicSlices.comments)) {
    publicSlices.comments = (publicSlices.comments as Array<Record<string, unknown>>).filter(
      (c) => c && c.status === 'approved'
    );
  }
  const responseBuf = Buffer.from(
    JSON.stringify({
      configured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      updatedAt: payload.updatedAt,
      slices: publicSlices,
    }),
    'utf8'
  );
  cachedPortalSyncJsonBuf = responseBuf;
  cachedPortalSyncGzBuf = responseBuf.length > 1024 ? zlib.gzipSync(responseBuf, { level: 6 }) : null;
  lastPortalSyncGzBytes = precomputedGz ? precomputedGz.length : zlib.gzipSync(rawBuf, { level: 9 }).length;
  cachedPortalSyncEtag = `"fstv-${hash.slice(0, 16)}"`;
  cachedPortalSyncCacheKey = `${Boolean(process.env.BLOB_READ_WRITE_TOKEN)}:${payload.updatedAt}`;
}

function parsePortalSyncBuffer(buf: Buffer): PortalSyncPayload | null {
  try {
    const jsonBuf = isGzipBuffer(buf) ? zlib.gunzipSync(buf) : buf;
    const parsed = JSON.parse(jsonBuf.toString('utf8')) as PortalSyncPayload;
    if (parsed && typeof parsed.slices === 'object') {
      portalSyncMemory = parsed;
      refreshPortalSyncCaches(parsed, jsonBuf, isGzipBuffer(buf) ? buf : undefined);
      return parsed;
    }
  } catch {
    // ignore corrupt snapshot
  }
  return null;
}

function readPortalSyncFile(): PortalSyncPayload | null {
  if (portalSyncMemory) return portalSyncMemory;
  try {
    if (fs.existsSync(PORTAL_SYNC_GZ_FILE_PATH)) {
      const parsed = parsePortalSyncBuffer(fs.readFileSync(PORTAL_SYNC_GZ_FILE_PATH));
      if (parsed) return parsed;
    }
    if (fs.existsSync(PORTAL_SYNC_FILE_PATH)) {
      const parsed = parsePortalSyncBuffer(fs.readFileSync(PORTAL_SYNC_FILE_PATH));
      if (parsed) return parsed;
    }
  } catch {
    // ignore read error on ephemeral fs
  }
  return null;
}

function writePortalSyncFile(payload: PortalSyncPayload, rawBuf?: Buffer, gzBuf?: Buffer): {
  rawBytes: number;
  compressedBytes: number;
  hash: string;
} {
  portalSyncMemory = payload;
  portalSyncLoadedAt = Date.now();
  const actualRaw = rawBuf || Buffer.from(JSON.stringify(payload), 'utf8');
  const actualGz = gzBuf || zlib.gzipSync(actualRaw, { level: 9 });
  const hash = crypto.createHash('sha256').update(actualRaw).digest('hex');
  refreshPortalSyncCaches(payload, actualRaw, actualGz);
  try {
    fs.writeFileSync(PORTAL_SYNC_GZ_FILE_PATH, actualGz, { mode: 0o600 });
    // Remove legacy uncompressed snapshot file to reclaim ephemeral /tmp space
    if (fs.existsSync(PORTAL_SYNC_FILE_PATH)) {
      fs.unlinkSync(PORTAL_SYNC_FILE_PATH);
    }
  } catch {
    // fallback safely to memory if fs is read-only
  }
  return { rawBytes: actualRaw.length, compressedBytes: actualGz.length, hash };
}

function readClaimedAdmin(): ClaimedAdminStore | null {
  if (claimedAdminMemory) return claimedAdminMemory;
  try {
    if (fs.existsSync(CLAIMED_ADMIN_FILE_PATH)) {
      const raw = fs.readFileSync(CLAIMED_ADMIN_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as ClaimedAdminStore;
      if (parsed && parsed.email && parsed.hash && parsed.salt) {
        claimedAdminMemory = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore read error on ephemeral fs
  }
  return null;
}

function writeClaimedAdmin(record: ClaimedAdminStore): void {
  claimedAdminMemory = record;
  try {
    fs.writeFileSync(CLAIMED_ADMIN_FILE_PATH, JSON.stringify(record), { mode: 0o600 });
  } catch {
    // fallback safely to memory if fs is read-only
  }
}

// In-memory rate limiting for admin login attempts
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

// Real-time server cache for weather, YouTube RSS, and Google x509 certs
let weatherCache: { data: unknown; expiresAt: number } | null = null;
let youtubeCache: { data: unknown; expiresAt: number } | null = null;
let googleCertsCache: { certs: Record<string, string>; expiresAt: number } | null = null;

function getAuthorizedAdminEmails(): Set<string> {
  const list = new Set<string>([
    'jonasthugsantos@gmail.com',
    'jonasjessicalove@gmail.com',
    'admin@x.com',
  ]);
  if (process.env.ADMIN_EMAIL) {
    list.add(process.env.ADMIN_EMAIL.trim().toLowerCase());
  }
  const claimed = readClaimedAdmin();
  if (claimed?.email) {
    list.add(claimed.email.trim().toLowerCase());
  }
  return list;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') return forwarded.split(',')[0].trim();
  return req.ip || 'unknown';
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return { salt: useSalt, hash: derived };
}

function verifyPasswordConstantTime(password: string, expectedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const bufA = Buffer.from(hash, 'hex');
  const bufB = Buffer.from(expectedHash, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyPlaintextConstantTime(input: string, expected: string): boolean {
  const digestA = crypto.createHash('sha256').update(input).digest();
  const digestB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signSessionToken(payload: { email: string; role: string; exp: number }): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifySessionToken(token: string): { email: string; role: string; exp: number } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookieHeader(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const cookies = cookieHeader.split(';');
  for (const part of cookies) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function isRequestHttps(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return req.secure || forwardedProto === 'https' || Boolean(process.env.VERCEL);
}

function setAdminSessionCookie(req: Request, res: Response, token: string): void {
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${12 * 60 * 60}`,
  ];
  if (isRequestHttps(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearAdminSessionCookie(req: Request, res: Response): void {
  const parts = [
    `${ADMIN_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isRequestHttps(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function isSameOriginMutation(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const reqHost = String(req.headers['x-forwarded-host'] || req.get('host') || '');
    return Boolean(reqHost && originHost === reqHost);
  } catch {
    return false;
  }
}

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (googleCertsCache && Date.now() < googleCertsCache.expiresAt) {
    return googleCertsCache.certs;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    { signal: AbortSignal.timeout(5000) }
  );
  if (!res.ok) {
    throw new Error('Falha ao obter chaves públicas do Firebase Auth.');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = (maxAgeMatch ? Number(maxAgeMatch[1]) : 3600) * 1000;
  googleCertsCache = { certs, expiresAt: Date.now() + ttlMs };
  return certs;
}

async function verifyFirebaseIdToken(token: string): Promise<{ email: string; role: string } | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));

    if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (typeof payload.sub !== 'string' || payload.sub.length === 0) return null;

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const valid = verifier.verify(cert, Buffer.from(sigB64, 'base64url'));
    if (!valid) return null;

    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    if (!email || !getAuthorizedAdminEmails().has(email)) return null;

    return { email, role: 'SUPERADMINISTRADOR' };
  } catch {
    return null;
  }
}

async function verifyAnyAdminBearer(token: string): Promise<{ email: string; role: string } | null> {
  const session = verifySessionToken(token);
  if (session) {
    return { email: session.email, role: session.role };
  }
  return verifyFirebaseIdToken(token);
}

interface AuthenticatedRequest extends Request {
  adminUser?: { email: string; role: string };
  adminToken?: string;
}

async function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const cookieToken = !bearerToken ? parseCookieHeader(req.headers.cookie, ADMIN_COOKIE_NAME) || '' : '';

  if (!bearerToken && cookieToken && !isSameOriginMutation(req)) {
    res.status(403).json({ error: 'Origem da requisição não autorizada.' });
    return;
  }

  const token = bearerToken || cookieToken;
  if (!token) {
    res.status(401).json({ error: 'Autenticação administrativa necessária.' });
    return;
  }

  const session = await verifyAnyAdminBearer(token);
  if (session) {
    req.adminUser = session;
    req.adminToken = token;
    next();
    return;
  }
  res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callPublicFreeAi(params: {
  systemInstruction: string;
  prompt: string;
  expectJson?: boolean;
}): Promise<{ text: string; provider: string }> {
  const systemSuffix = params.expectJson
    ? '\n\nIMPORTANTE: Responda EXCLUSIVAMENTE com um objeto JSON válido em Português do Brasil, sem comentários, sem markdown e sem texto fora do JSON.'
    : '';

  const response = await fetch('https://text.pollinations.ai/openai', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      model: 'openai',
      temperature: 0.4,
      messages: [
        { role: 'system', content: `${params.systemInstruction}${systemSuffix}` },
        { role: 'user', content: params.prompt },
      ],
    }),
    signal: AbortSignal.timeout(18000),
  });

  if (!response.ok) {
    throw new Error(`Serviço público de IA retornou status ${response.status}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data?.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('Resposta vazia do serviço público de IA.');
  }
  return { text: content, provider: 'pollinations-public-free' };
}

async function generateAiWithFailover(params: {
  systemInstruction: string;
  prompt: string;
  responseSchema?: {
    type: Type;
    properties: Record<string, { type: Type; description?: string }>;
  };
}): Promise<{ text: string; provider: string }> {
  const ai = getGeminiClient();
  const expectJson = Boolean(params.responseSchema);

  if (ai) {
    const models = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
    for (const model of models) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: params.prompt,
            config: {
              systemInstruction: params.systemInstruction,
              ...(params.responseSchema
                ? {
                    responseMimeType: 'application/json',
                    responseSchema: params.responseSchema,
                  }
                : {}),
            },
          });
          const text = response.text?.trim();
          if (text) {
            return { text, provider: model };
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          const transient = msg.includes('503') || msg.includes('429') || msg.includes('UNAVAILABLE');
          if (transient && attempt === 0) {
            await new Promise((r) => setTimeout(r, 600));
            continue;
          }
          break;
        }
      }
    }
  }

  return callPublicFreeAi({
    systemInstruction: params.systemInstruction,
    prompt: params.prompt,
    expectJson,
  });
}

apiRouter.get('/health', (_req: Request, res: Response) => {
  const hasBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  res.json({
    ok: true,
    portal: 'Folha Serrana TV',
    storageEngine: hasBlob ? 'vercel-blob-primary-with-firestore-mirror' : 'firestore-only',
    blobReadMode: lastBlobReadMode,
    snapshotActive: Boolean(lastResolvedSnapshotPathname),
    aiMode: getGeminiClient() ? 'gemini_with_public_free_failover' : 'public_free_ai_zero_key',
    youtubeMode: process.env.YOUTUBE_API_KEY ? 'youtube_api_with_rss_fallback' : 'youtube_rss_zero_key',
    blobConfigured: hasBlob,
    timestamp: new Date().toISOString(),
  });
});

// ============================================================================
// ADMIN AUTHENTICATION ROUTES
// ============================================================================

apiRouter.get('/admin/auth/status', (_req: Request, res: Response) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
  const claimed = readClaimedAdmin();
  res.json({
    configured: envConfigured || Boolean(claimed),
    envManaged: envConfigured,
    adminEmail: process.env.ADMIN_EMAIL || claimed?.email || 'admin@x.com',
  });
});

apiRouter.post('/admin/auth/bootstrap', (req: Request, res: Response) => {
  if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0) {
    res.status(403).json({ error: 'Credenciais administrativas gerenciadas por variável de ambiente.' });
    return;
  }
  if (readClaimedAdmin()) {
    res.status(409).json({ error: 'Administrador inicial já foi configurado. Use a tela de login.' });
    return;
  }
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || !email.includes('@') || email.length > 200) {
    res.status(400).json({ error: 'Informe um e-mail administrativo válido.' });
    return;
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'A senha inicial deve ter entre 6 e 128 caracteres.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!getAuthorizedAdminEmails().has(normalizedEmail)) {
    res.status(403).json({
      error: 'E-mail não autorizado para ativação administrativa. Utilize o e-mail oficial da equipe.',
    });
    return;
  }
  const { salt, hash } = hashPassword(password);
  writeClaimedAdmin({
    email: normalizedEmail,
    salt,
    hash,
    mustChangePassword: false,
    updatedAt: new Date().toISOString(),
  });

  const token = signSessionToken({
    email: normalizedEmail,
    role: 'SUPERADMINISTRADOR',
    exp: Date.now() + 12 * 60 * 60 * 1000,
  });
  setAdminSessionCookie(req, res, token);

  res.status(201).json({
    token,
    user: {
      email: normalizedEmail,
      role: 'SUPERADMINISTRADOR',
      mustChangePassword: false,
    },
  });
});

apiRouter.post('/admin/auth/login', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const now = Date.now();
  const tracker = loginAttempts.get(ip);
  if (tracker && now < tracker.resetAt && tracker.count >= 10) {
    res.status(429).json({
      error: 'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.',
    });
    return;
  }

  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'E-mail e senha são obrigatórios.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  const envEmail = (process.env.ADMIN_EMAIL || 'admin@x.com').trim().toLowerCase();
  const claimed = readClaimedAdmin();

  let authenticated = false;

  if (envPass) {
    if (normalizedEmail === envEmail && verifyPlaintextConstantTime(password, envPass)) {
      authenticated = true;
    }
  } else if (claimed) {
    if (
      normalizedEmail === claimed.email &&
      verifyPasswordConstantTime(password, claimed.hash, claimed.salt)
    ) {
      authenticated = true;
    }
  } else {
    res.status(409).json({
      code: 'NEEDS_BOOTSTRAP',
      error: 'Primeiro acesso detectado. Defina a senha inicial do painel administrativo.',
    });
    return;
  }

  if (!authenticated) {
    const current = tracker && now < tracker.resetAt ? tracker : { count: 0, resetAt: now + 15 * 60 * 1000 };
    current.count += 1;
    loginAttempts.set(ip, current);
    res.status(401).json({ error: 'E-mail ou senha inválidos.' });
    return;
  }

  loginAttempts.delete(ip);
  const token = signSessionToken({
    email: normalizedEmail,
    role: 'SUPERADMINISTRADOR',
    exp: now + 12 * 60 * 60 * 1000,
  });
  setAdminSessionCookie(req, res, token);

  res.json({
    token,
    user: {
      email: normalizedEmail,
      role: 'SUPERADMINISTRADOR',
      mustChangePassword: claimed?.mustChangePassword ?? false,
    },
  });
});

apiRouter.post('/admin/auth/logout', (req: Request, res: Response) => {
  clearAdminSessionCookie(req, res);
  res.json({ ok: true });
});

apiRouter.get('/admin/auth/me', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({
    user: req.adminUser,
    token: req.adminToken,
  });
});

apiRouter.post('/admin/auth/change-password', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0) {
    res.status(400).json({
      error: 'A senha está configurada pela variável de ambiente ADMIN_PASSWORD no servidor.',
    });
    return;
  }
  const { currentPassword, newPassword } = req.body || {};
  if (typeof newPassword !== 'string' || newPassword.length < 6 || newPassword.length > 128) {
    res.status(400).json({ error: 'A nova senha deve ter entre 6 e 128 caracteres.' });
    return;
  }
  const claimed = readClaimedAdmin();
  if (claimed && typeof currentPassword === 'string') {
    if (!verifyPasswordConstantTime(currentPassword, claimed.hash, claimed.salt)) {
      res.status(401).json({ error: 'Senha atual incorreta.' });
      return;
    }
  }
  const { salt, hash } = hashPassword(newPassword);
  writeClaimedAdmin({
    email: req.adminUser?.email || 'admin@x.com',
    salt,
    hash,
    mustChangePassword: false,
    updatedAt: new Date().toISOString(),
  });
  res.json({ ok: true, message: 'Senha administrativa atualizada com segurança.' });
});

// ============================================================================
// SERVER PORTAL SYNC (WORKS WITH VERCEL BLOB WHEN CONFIGURED + MEMORY CACHE)
// ============================================================================

async function fetchAndParsePortalSyncUrl(
  baseUrl: string,
  mode: 'snapshot-latest' | 'direct-cdn' | 'head' | 'list',
  uploadedStamp = 0,
  pathname = ''
): Promise<PortalSyncPayload | null> {
  const bustUrl = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}u=${uploadedStamp}&t=${Date.now()}`;
  const blobRes = await fetch(bustUrl, {
    cache: 'no-store',
    headers: { 'Cache-Control': 'no-cache' },
    signal: AbortSignal.timeout(8000),
  });
  if (!blobRes.ok) return null;
  const buf = Buffer.from(await blobRes.arrayBuffer());
  const parsed = parsePortalSyncBuffer(buf);
  if (!parsed) return null;
  portalSyncLoadedAt = Date.now();
  lastResolvedPortalSyncBlobUrl = baseUrl;
  if (pathname) lastResolvedSnapshotPathname = pathname;
  lastBlobReadMode = mode;
  try {
    fs.writeFileSync(
      PORTAL_SYNC_GZ_FILE_PATH,
      isGzipBuffer(buf) ? buf : zlib.gzipSync(buf, { level: 9 }),
      { mode: 0o600 }
    );
  } catch {
    // ignore /tmp write failure
  }
  return parsed;
}

async function fetchLatestImmutableSnapshot(token: string): Promise<PortalSyncPayload | null> {
  const listing = await list({
    prefix: PORTAL_SYNC_SNAPSHOTS_PREFIX,
    limit: 50,
    token,
  });
  if (!listing.blobs.length) return null;
  const sorted = [...listing.blobs].sort((a, b) => {
    const byName = b.pathname.localeCompare(a.pathname);
    if (byName !== 0) return byName;
    const ta = a.uploadedAt ? new Date(a.uploadedAt).getTime() : 0;
    const tb = b.uploadedAt ? new Date(b.uploadedAt).getTime() : 0;
    return tb - ta;
  });
  const latest = sorted[0];
  if (!latest?.url) return null;
  const uploadedStamp = latest.uploadedAt ? new Date(latest.uploadedAt).getTime() : 0;
  return fetchAndParsePortalSyncUrl(latest.url, 'snapshot-latest', uploadedStamp, latest.pathname);
}

async function pruneOldSnapshots(token: string, keepCount = 3): Promise<void> {
  try {
    const listing = await list({
      prefix: PORTAL_SYNC_SNAPSHOTS_PREFIX,
      limit: 50,
      token,
    });
    if (listing.blobs.length <= keepCount) return;
    const sorted = [...listing.blobs].sort((a, b) => b.pathname.localeCompare(a.pathname));
    const toDelete = sorted.slice(keepCount).map((b) => b.url);
    if (toDelete.length > 0) {
      await del(toDelete, { token });
    }
  } catch {
    // non-fatal cleanup error
  }
}

async function getPortalSyncSnapshot(options?: {
  forceFresh?: boolean;
  maxAgeMs?: number;
}): Promise<PortalSyncPayload | null> {
  const forceFresh = Boolean(options?.forceFresh);
  const maxAgeMs = options?.maxAgeMs ?? 15_000;
  const hasBlobToken = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

  if (
    !forceFresh &&
    portalSyncMemory &&
    (!hasBlobToken || Date.now() - portalSyncLoadedAt < maxAgeMs)
  ) {
    lastBlobReadMode = 'memory';
    return portalSyncMemory;
  }

  if (hasBlobToken) {
    const token = process.env.BLOB_READ_WRITE_TOKEN!;
    try {
      // 0) On writes or explicit ?fresh=1, ALWAYS read the newest immutable snapshot (zero CDN lag!)
      if (forceFresh) {
        const snapParsed = await fetchLatestImmutableSnapshot(token);
        if (snapParsed) {
          return snapParsed;
        }
      }

      // 1) Zero-list direct CDN fetch (avoids consuming Vercel Blob Advanced list() ops!)
      const directCandidate =
        lastResolvedPortalSyncBlobUrl ||
        (getDeterministicBlobBaseUrl()
          ? `${getDeterministicBlobBaseUrl()}/${PORTAL_SYNC_GZ_BLOB_PATH}`
          : '');
      if (directCandidate) {
        const directParsed = await fetchAndParsePortalSyncUrl(directCandidate, 'direct-cdn');
        if (directParsed) {
          return directParsed;
        }
      }

      // 2) Simple Op fallback: head() instead of expensive list()
      try {
        const info = await head(PORTAL_SYNC_GZ_BLOB_PATH, { token });
        if (info?.url) {
          const uploadedStamp = info.uploadedAt ? new Date(info.uploadedAt).getTime() : 0;
          const headParsed = await fetchAndParsePortalSyncUrl(info.url, 'head', uploadedStamp);
          if (headParsed) {
            return headParsed;
          }
        }
      } catch {
        // Blob might not exist yet or lives under legacy uncompressed key
      }

      // 3) Final fallback: list() immutable snapshots, then portal-sync.json.gz, then legacy JSON
      const snapFallback = await fetchLatestImmutableSnapshot(token);
      if (snapFallback) {
        return snapFallback;
      }

      const gzListing = await list({
        prefix: PORTAL_SYNC_GZ_BLOB_PATH,
        limit: 5,
        token,
      });
      const gzBlob =
        gzListing.blobs.find((b) => b.pathname === PORTAL_SYNC_GZ_BLOB_PATH) || gzListing.blobs[0];
      if (gzBlob?.url) {
        const uploadedStamp = gzBlob.uploadedAt ? new Date(gzBlob.uploadedAt).getTime() : 0;
        const listParsed = await fetchAndParsePortalSyncUrl(gzBlob.url, 'list', uploadedStamp);
        if (listParsed) {
          return listParsed;
        }
      }

      const legacyListing = await list({
        prefix: PORTAL_SYNC_BLOB_PATH,
        limit: 5,
        token,
      });
      const legacyBlob =
        legacyListing.blobs.find((b) => b.pathname === PORTAL_SYNC_BLOB_PATH) || legacyListing.blobs[0];
      if (legacyBlob?.url) {
        const uploadedStamp = legacyBlob.uploadedAt ? new Date(legacyBlob.uploadedAt).getTime() : 0;
        const legacyParsed = await fetchAndParsePortalSyncUrl(legacyBlob.url, 'list', uploadedStamp);
        if (legacyParsed) {
          return legacyParsed;
        }
      }
    } catch {
      // fall through to memory/local fallback only on transient network failure
    }
  }

  lastBlobReadMode = 'local';
  return readPortalSyncFile();
}

async function savePortalSyncSnapshot(slices: Record<string, unknown>): Promise<{
  persistedToBlob: boolean;
  blobError?: string;
  updatedAt: string;
  rawBytes: number;
  compressedBytes: number;
  ratioPct: number;
  skippedUnchanged: boolean;
}> {
  const compacted = compactSlicesForSync(slices);
  const contentOnlyBuf = Buffer.from(JSON.stringify(compacted), 'utf8');
  const contentHash = crypto.createHash('sha256').update(contentOnlyBuf).digest('hex');

  // Skip redundant writes when content did not change (saves Vercel Blob Class A writes!)
  if (portalSyncMemory && lastPortalSyncHash && contentHash === lastPortalSyncHash) {
    const ratioPct =
      lastPortalSyncRawBytes > 0
        ? Math.max(0, Math.round((1 - lastPortalSyncGzBytes / lastPortalSyncRawBytes) * 100))
        : 0;
    return {
      persistedToBlob: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      updatedAt: portalSyncMemory.updatedAt,
      rawBytes: lastPortalSyncRawBytes,
      compressedBytes: lastPortalSyncGzBytes,
      ratioPct,
      skippedUnchanged: true,
    };
  }

  const nextPayload: PortalSyncPayload = {
    updatedAt: new Date().toISOString(),
    slices: compacted,
  };
  const rawBuf = Buffer.from(JSON.stringify(nextPayload), 'utf8');
  const gzBuf = zlib.gzipSync(rawBuf, { level: 9 });
  writePortalSyncFile(nextPayload, rawBuf, gzBuf);
  lastPortalSyncHash = contentHash;

  let persistedToBlob = false;
  let blobError: string | undefined;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    const versionKey = `${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const versionPath = `${PORTAL_SYNC_SNAPSHOTS_PREFIX}${versionKey}.json.gz`;
    try {
      // 1) Write brand-new immutable snapshot URL (instant global visibility, zero 60s edge lag!)
      const versioned = await put(versionPath, gzBuf, {
        token,
        access: 'public',
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: 'application/gzip',
        cacheControlMaxAge: 0,
      });
      if (versioned?.url) {
        lastResolvedPortalSyncBlobUrl = versioned.url;
        lastResolvedSnapshotPathname = versionPath;
      }
      // 2) Also mirror to stable portal-sync.json.gz for direct-cdn reads & compatibility
      await put(PORTAL_SYNC_GZ_BLOB_PATH, gzBuf, {
        token,
        access: 'public',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: 'application/gzip',
        cacheControlMaxAge: 0,
      });
      persistedToBlob = true;
      portalSyncLoadedAt = Date.now();
      lastBlobReadMode = 'snapshot-latest';
      // 3) Clean up older snapshots in background keeping the 3 newest
      void pruneOldSnapshots(token, 3);
    } catch (err) {
      persistedToBlob = false;
      blobError = err instanceof Error ? err.message : 'Falha ao gravar no Vercel Blob.';
    }
  } else {
    blobError = 'BLOB_READ_WRITE_TOKEN não está configurado neste ambiente.';
  }
  const ratioPct =
    rawBuf.length > 0 ? Math.max(0, Math.round((1 - gzBuf.length / rawBuf.length) * 100)) : 0;
  return {
    persistedToBlob,
    ...(blobError ? { blobError } : {}),
    updatedAt: nextPayload.updatedAt,
    rawBytes: rawBuf.length,
    compressedBytes: gzBuf.length,
    ratioPct,
    skippedUnchanged: false,
  };
}

apiRouter.get('/portal-sync', async (req: Request, res: Response) => {
  const forceFresh = req.query.fresh === '1';
  const snapshot = await getPortalSyncSnapshot({ forceFresh, maxAgeMs: 15_000 });
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  if (!snapshot) {
    res.json({
      configured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      updatedAt: null,
      slices: {},
    });
    return;
  }

  // Authenticated admins receive the complete moderation queue (pending/approved/rejected)
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const cookieToken = !bearerToken
    ? parseCookieHeader(req.headers.cookie, ADMIN_COOKIE_NAME) || ''
    : '';
  const token = bearerToken || cookieToken;
  const isAdminSession = token ? Boolean(await verifyAnyAdminBearer(token)) : false;

  if (isAdminSession) {
    res.setHeader('Vary', 'Authorization, Cookie');
    res.json({
      configured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      ...snapshot,
    });
    return;
  }

  const expectedKey = `${Boolean(process.env.BLOB_READ_WRITE_TOKEN)}:${snapshot.updatedAt}`;
  if (!cachedPortalSyncJsonBuf || cachedPortalSyncCacheKey !== expectedKey) {
    refreshPortalSyncCaches(snapshot);
  }

  res.setHeader('Vary', 'Accept-Encoding, Authorization, Cookie');
  if (!forceFresh && cachedPortalSyncEtag) {
    res.setHeader('ETag', cachedPortalSyncEtag);
    if (req.headers['if-none-match'] === cachedPortalSyncEtag) {
      res.status(304).end();
      return;
    }
  }

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (cachedPortalSyncGzBuf && acceptEncoding.includes('gzip')) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', String(cachedPortalSyncGzBuf.length));
    res.status(200).send(cachedPortalSyncGzBuf);
    return;
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', String(cachedPortalSyncJsonBuf!.length));
  res.status(200).send(cachedPortalSyncJsonBuf);
});

apiRouter.post('/portal-sync', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { slices } = req.body || {};
  if (!slices || typeof slices !== 'object' || Array.isArray(slices)) {
    res.status(400).json({ error: 'Formato inválido para sincronização.' });
    return;
  }

  const existing = await getPortalSyncSnapshot({ forceFresh: true });
  const incomingSlices = slices as Record<string, unknown>;
  const optimizedIncoming: Record<string, unknown> = {};
  let offloadedCount = 0;
  let savedBytes = 0;
  for (const [key, val] of Object.entries(incomingSlices)) {
    if (key.startsWith('__')) {
      optimizedIncoming[key] = val;
      continue;
    }
    const resOpt = await offloadInlineImagesInValue(val, key);
    optimizedIncoming[key] = resOpt.value;
    offloadedCount += resOpt.offloadedCount;
    savedBytes += resOpt.savedBytes;
  }
  const mergedSlices = {
    ...(existing?.slices || {}),
    ...optimizedIncoming,
  };
  const { persistedToBlob, blobError, updatedAt, rawBytes, compressedBytes, ratioPct } =
    await savePortalSyncSnapshot(mergedSlices);
  if ('news' in incomingSlices) {
    articleShareCache.clear();
    sitemapSlugsCache = null;
  }
  res.json({
    ok: true,
    persistedToBlob,
    ...(blobError ? { blobError } : {}),
    updatedAt,
    offloadedCount,
    savedBytes,
    rawBytes,
    compressedBytes,
    ratioPct,
  });
});

// Safe admin-only optimizer that converts existing inline base64 images inside portal-sync.json.gz
// into permanent Vercel Blob URLs without altering any text, ID, slug, date, or pixel.
apiRouter.post(
  '/admin/storage/optimize-inline',
  requireAdminAuth,
  async (_req: AuthenticatedRequest, res: Response) => {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      res.status(503).json({ ok: false, error: 'BLOB_READ_WRITE_TOKEN não configurado.' });
      return;
    }
    const existing = await getPortalSyncSnapshot({ forceFresh: true });
    if (!existing?.slices) {
      res.json({ ok: true, offloadedCount: 0, savedBytes: 0, message: 'Nenhum snapshot encontrado.' });
      return;
    }
    let offloadedCount = 0;
    let savedBytes = 0;
    const nextSlices: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(existing.slices)) {
      if (key.startsWith('__')) {
        nextSlices[key] = val;
        continue;
      }
      const r = await offloadInlineImagesInValue(val, key);
      nextSlices[key] = r.value;
      offloadedCount += r.offloadedCount;
      savedBytes += r.savedBytes;
    }
    const saved = await savePortalSyncSnapshot(nextSlices);
    articleShareCache.clear();
    sitemapSlugsCache = null;
    res.json({
      ok: true,
      offloadedCount,
      savedBytes,
      ...saved,
    });
  }
);

apiRouter.post(
  '/portal-sync/item',
  requireAdminAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const { action, stateKey, item, id, tombstones, seededSlices } = req.body || {};
    if (typeof stateKey !== 'string' || !stateKey.trim()) {
      res.status(400).json({ error: 'Chave de coleção inválida.' });
      return;
    }
    if (action !== 'upsert' && action !== 'delete') {
      res.status(400).json({ error: 'Ação de sincronização inválida.' });
      return;
    }

    // ALWAYS read the latest authoritative snapshot directly from Vercel Blob before merging
    const existing = await getPortalSyncSnapshot({ forceFresh: true });
    const existingSlices = { ...(existing?.slices || {}) };
    const currentList = Array.isArray(existingSlices[stateKey])
      ? ([...(existingSlices[stateKey] as Array<Record<string, unknown>>)])
      : [];

    const targetId =
      action === 'upsert'
        ? String((item as Record<string, unknown> | undefined)?.id || '')
        : String(id || '');
    if (!targetId) {
      res.status(400).json({ error: 'ID do registro ausente.' });
      return;
    }

    let optimizedItem: Record<string, unknown> | undefined;
    let offloadedCount = 0;
    let nextList: Array<Record<string, unknown>>;
    if (action === 'upsert' && item && typeof item === 'object') {
      const optRes = await offloadInlineImagesInValue(item, stateKey);
      optimizedItem = optRes.value as Record<string, unknown>;
      offloadedCount = optRes.offloadedCount;
      const idx = currentList.findIndex((entry) => String(entry?.id || '') === targetId);
      if (idx >= 0) {
        nextList = currentList.map((entry, i) => (i === idx ? optimizedItem! : entry));
      } else {
        nextList = [optimizedItem, ...currentList];
      }
    } else {
      nextList = currentList.filter((entry) => String(entry?.id || '') !== targetId);
    }

    existingSlices[stateKey] = nextList;

    // Maintain durable merged tombstones across all devices and Vercel Lambdas
    const prevTombstones =
      existingSlices.__tombstones && typeof existingSlices.__tombstones === 'object'
        ? ({ ...(existingSlices.__tombstones as Record<string, string[]>) })
        : {};
    if (tombstones && typeof tombstones === 'object') {
      for (const [k, ids] of Object.entries(tombstones as Record<string, unknown>)) {
        if (Array.isArray(ids)) {
          prevTombstones[k] = Array.from(new Set([...(prevTombstones[k] || []), ...ids.map(String)]));
        }
      }
    }
    if (action === 'upsert' && Array.isArray(prevTombstones[stateKey])) {
      prevTombstones[stateKey] = prevTombstones[stateKey].filter((t) => t !== targetId);
    } else if (action === 'delete') {
      prevTombstones[stateKey] = Array.from(new Set([...(prevTombstones[stateKey] || []), targetId]));
    }
    existingSlices.__tombstones = prevTombstones;

    if (Array.isArray(seededSlices)) {
      const prevSeeded = Array.isArray(existingSlices.__seededSlices)
        ? (existingSlices.__seededSlices as string[])
        : [];
      existingSlices.__seededSlices = Array.from(new Set([...prevSeeded, ...seededSlices.map(String)]));
    }

    const { persistedToBlob, blobError, updatedAt } = await savePortalSyncSnapshot(existingSlices);
    if (stateKey === 'news') {
      articleShareCache.clear();
      sitemapSlugsCache = null;
    }
    res.json({
      ok: true,
      persistedToBlob,
      ...(blobError ? { blobError } : {}),
      updatedAt,
      ...(offloadedCount > 0 && optimizedItem ? { item: optimizedItem, offloadedCount } : {}),
    });
  }
);

// Public authoritative news API (merges Vercel Blob portal-sync + Firestore fallback, newest-first)
function normalizeApiNewsRecord(raw: Record<string, unknown>): Record<string, unknown> {
  const createdAt =
    typeof raw.createdAt === 'string' && raw.createdAt.trim()
      ? raw.createdAt.trim()
      : new Date().toISOString();
  const publishedAt =
    typeof raw.publishedAt === 'string' && raw.publishedAt.trim()
      ? raw.publishedAt.trim()
      : createdAt;
  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
      ? raw.updatedAt.trim()
      : publishedAt;
  const rawStatus = String(raw.status || 'published').trim().toLowerCase();
  const status =
    rawStatus === 'draft' || rawStatus === 'scheduled' || rawStatus === 'archived'
      ? rawStatus
      : 'published';
  return {
    ...raw,
    id: String(raw.id || raw.slug || ''),
    slug: String(raw.slug || raw.id || '').trim(),
    status,
    createdAt,
    publishedAt,
    updatedAt,
  };
}

apiRouter.get('/news', async (req: Request, res: Response) => {
  const forceFresh = req.query.fresh === '1';
  const categoryFilter = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
  const limitParam = Math.min(250, Math.max(1, Number(req.query.limit) || 100));
  const offsetParam = Math.max(0, Number(req.query.offset) || 0);

  const snapshot = await getPortalSyncSnapshot({ forceFresh, maxAgeMs: 10_000 });
  const rawTombstones =
    (snapshot?.slices?.__tombstones as Record<string, string[]> | undefined)?.news || [];
  const deletedSet = new Set(Array.isArray(rawTombstones) ? rawTombstones : []);
  const blobNews = Array.isArray(snapshot?.slices?.news)
    ? (snapshot!.slices.news as Array<Record<string, unknown>>)
    : [];

  let published = blobNews
    .map(normalizeApiNewsRecord)
    .filter((n) => n.status === 'published' && !deletedSet.has(String(n.id || '')));

  if (categoryFilter && categoryFilter !== 'todas' && categoryFilter !== 'noticias') {
    published = published.filter(
      (n) => String(n.category || '').trim().toLowerCase() === categoryFilter
    );
  }

  published.sort((a, b) => {
    const tb = Date.parse(String(b.publishedAt || b.createdAt || '')) || 0;
    const ta = Date.parse(String(a.publishedAt || a.createdAt || '')) || 0;
    return tb - ta;
  });

  const total = published.length;
  const items = published.slice(offsetParam, offsetParam + limitParam);

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.json({
    ok: true,
    total,
    offset: offsetParam,
    limit: limitParam,
    updatedAt: snapshot?.updatedAt || null,
    items,
  });
});

apiRouter.get('/news/:slug', async (req: Request, res: Response) => {
  const cleanSlug = decodeURIComponent(String(req.params.slug || '')).trim();
  if (!cleanSlug) {
    res.status(400).json({ error: 'Slug inválido.' });
    return;
  }

  const snapshot = await getPortalSyncSnapshot({ maxAgeMs: 10_000 });
  const rawTombstones =
    (snapshot?.slices?.__tombstones as Record<string, string[]> | undefined)?.news || [];
  const deletedSet = new Set(Array.isArray(rawTombstones) ? rawTombstones : []);
  const blobNews = Array.isArray(snapshot?.slices?.news)
    ? (snapshot!.slices.news as Array<Record<string, unknown>>)
    : [];

  const foundInBlob = blobNews
    .map(normalizeApiNewsRecord)
    .find(
      (n) =>
        (String(n.slug || '') === cleanSlug || String(n.id || '') === cleanSlug) &&
        n.status === 'published' &&
        !deletedSet.has(String(n.id || ''))
    );

  if (foundInBlob) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
    res.json({ ok: true, article: foundInBlob, source: 'blob' });
    return;
  }

  // Fallback to Firestore REST lookup when article wasn't in Blob yet
  try {
    const queryUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents:runQuery`;
    const resp = await fetch(queryUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'news' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'slug' },
              op: 'EQUAL',
              value: { stringValue: cleanSlug },
            },
          },
          limit: 5,
        },
      }),
      signal: AbortSignal.timeout(6000),
    });
    if (resp.ok) {
      const rows = (await resp.json()) as Array<{
        document?: { name?: string; fields?: Record<string, Record<string, unknown>> };
      }>;
      const docRow = rows.find((r) => r.document?.fields);
      if (docRow?.document?.fields) {
        const f = docRow.document.fields;
        const readStr = (k: string) =>
          typeof f[k]?.stringValue === 'string' ? (f[k].stringValue as string) : '';
        const readBool = (k: string) => Boolean(f[k]?.booleanValue);
        const readNum = (k: string) =>
          typeof f[k]?.integerValue === 'string'
            ? Number(f[k].integerValue)
            : typeof f[k]?.doubleValue === 'number'
            ? (f[k].doubleValue as number)
            : 0;
        const id = docRow.document.name?.split('/').pop() || cleanSlug;
        const status = readStr('status') || 'published';
        if (status === 'published' && !deletedSet.has(id)) {
          const article = {
            id,
            title: readStr('title'),
            slug: readStr('slug') || cleanSlug,
            summary: readStr('summary'),
            content: readStr('content'),
            category: readStr('category') || 'Iracema',
            author: readStr('author') || 'Folha Serrana TV',
            authorId: readStr('authorId') || 'system',
            coverImageUrl: readStr('coverImageUrl'),
            coverCaption: readStr('coverCaption'),
            coverCredit: readStr('coverCredit'),
            youtubeUrl: readStr('youtubeUrl'),
            status: 'published',
            featured: readBool('featured'),
            breaking: readBool('breaking'),
            seoTitle: readStr('seoTitle'),
            seoDescription: readStr('seoDescription'),
            views: readNum('views'),
            publishedAt: readStr('publishedAt') || readStr('createdAt'),
            createdAt: readStr('createdAt'),
            updatedAt: readStr('updatedAt'),
          };
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
          res.json({ ok: true, article, source: 'firestore' });
          return;
        }
      }
    }
  } catch {
    // ignore transient Firestore lookup error
  }

  res.status(404).json({ ok: false, error: 'Reportagem não encontrada.' });
});

// Public rate-limited Voz do Povo backup mirror (stores pending messages in portal-sync / Vercel Blob)
const vozSubmitHits = new Map<string, { count: number; resetAt: number }>();

apiRouter.post('/voz-do-povo', async (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const now = Date.now();
  const hit = vozSubmitHits.get(ip);
  if (hit && now < hit.resetAt && hit.count >= 20) {
    res.status(429).json({ error: 'Muitas mensagens enviadas em sequência. Aguarde alguns minutos.' });
    return;
  }
  if (!hit || now >= hit.resetAt) {
    vozSubmitHits.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
  } else {
    hit.count += 1;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const rawId = typeof body.id === 'string' ? body.id.trim() : '';
  const safeId = /^[a-zA-Z0-9_-]{1,128}$/.test(rawId)
    ? rawId
    : `voz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const authorName = String(body.authorName || 'Morador(a) de Iracema').trim().slice(0, 100);
  const content = String(body.content || '').trim().slice(0, 1000);
  const allowedTypes = new Set(['Comentário', 'Elogio', 'Denúncia', 'Sugestão', 'Flagrante', 'Relato']);
  const messageType = allowedTypes.has(String(body.messageType || ''))
    ? String(body.messageType)
    : 'Relato';
  const mediaName =
    typeof body.mediaName === 'string' && body.mediaName.trim()
      ? body.mediaName.trim().slice(0, 180)
      : undefined;
  const mediaUrl =
    typeof body.mediaUrl === 'string' &&
    body.mediaUrl.length > 0 &&
    body.mediaUrl.length <= 50000 &&
    (/^(https?:\/\/|data:image\/)/i.test(body.mediaUrl.trim()))
      ? body.mediaUrl.trim()
      : undefined;

  if (authorName.length < 2 || content.length < 2) {
    res.status(400).json({ error: 'Escreva uma mensagem válida (mínimo 2 caracteres).' });
    return;
  }

  const createdAt =
    typeof body.createdAt === 'string' && body.createdAt.length >= 4 && body.createdAt.length <= 40
      ? body.createdAt
      : new Date().toISOString();

  const entry: Record<string, unknown> = {
    id: safeId,
    newsId: 'voz-do-povo',
    authorName,
    messageType,
    content,
    ...(mediaName ? { mediaName } : {}),
    ...(mediaUrl ? { mediaUrl } : {}),
    status: 'pending',
    createdAt,
  };

  const existing = await getPortalSyncSnapshot({ forceFresh: true });
  const existingSlices = { ...(existing?.slices || {}) };
  const currentComments = Array.isArray(existingSlices.comments)
    ? ([...(existingSlices.comments as Array<Record<string, unknown>>)])
    : [];
  const filtered = currentComments.filter((c) => String(c?.id || '') !== safeId);
  existingSlices.comments = [entry, ...filtered].slice(0, 500);

  const { persistedToBlob, blobError, updatedAt } = await savePortalSyncSnapshot(existingSlices);
  res.json({ ok: true, item: entry, persistedToBlob, ...(blobError ? { blobError } : {}), updatedAt });
});

// Public rate-limited Vercel Blob client upload for A Voz do Povo (photos, videos, audio, PDFs)
const VOZ_UPLOAD_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'audio/mpeg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
  'audio/aac',
  'application/pdf',
];

const VOZ_BLOCKED_EXTENSIONS = new Set([
  'html',
  'htm',
  'svg',
  'js',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'php',
  'py',
  'sh',
  'exe',
  'bat',
  'cmd',
  'ps1',
  'msi',
  'jar',
]);

const vozUploadHits = new Map<string, { count: number; resetAt: number }>();

apiRouter.post('/voz-do-povo/upload', async (req: Request, res: Response) => {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    res.status(503).json({
      code: 'BLOB_TOKEN_MISSING',
      error: 'Armazenamento de anexos em nuvem não configurado no servidor.',
    });
    return;
  }

  const ip = getClientIp(req);
  const now = Date.now();
  const hit = vozUploadHits.get(ip);
  if (hit && now < hit.resetAt && hit.count >= 25) {
    res.status(429).json({
      error: 'Muitos anexos enviados em sequência. Aguarde alguns minutos e tente novamente.',
    });
    return;
  }
  if (!hit || now >= hit.resetAt) {
    vozUploadHits.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    hit.count += 1;
  }

  const body = req.body as HandleUploadBody;

  try {
    const jsonResponse = await handleUpload({
      token: process.env.BLOB_READ_WRITE_TOKEN,
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        const safePath = pathname.replace(/[^a-zA-Z0-9._\-/]/g, '-');
        if (!safePath.startsWith('folha-serrana/voz-do-povo/')) {
          throw new Error('Pasta de envio inválida para A Voz do Povo.');
        }
        const dotIdx = safePath.lastIndexOf('.');
        const ext = dotIdx >= 0 ? safePath.slice(dotIdx + 1).toLowerCase() : '';
        if (ext && VOZ_BLOCKED_EXTENSIONS.has(ext)) {
          throw new Error('Tipo de arquivo não permitido por segurança.');
        }

        return {
          allowedContentTypes: VOZ_UPLOAD_MIME_TYPES,
          maximumSizeInBytes: 25 * 1024 * 1024,
          addRandomSuffix: true,
          cacheControlMaxAge: 31536000,
          tokenPayload: JSON.stringify({
            source: 'voz-do-povo',
            uploadedAt: new Date().toISOString(),
          }),
        };
      },
      onUploadCompleted: async () => {
        // Record metadata is submitted to /api/voz-do-povo and Firestore with status: 'pending'
      },
    });

    res.json(jsonResponse);
  } catch (error) {
    res.status(400).json({
      error: error instanceof Error ? error.message : 'Falha ao autorizar o envio do anexo.',
    });
  }
});

// ============================================================================
// PUBLIC ZERO-KEY AI & GEMINI EDITORIAL / RESUME ASSISTANT
// ============================================================================

apiRouter.post('/ai/editorial', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { task, input, context } = req.body || {};
  if (typeof input !== 'string' || input.trim().length < 5 || input.length > 15000) {
    res.status(400).json({ error: 'Forneça o texto ou notas da apuração (mínimo 5 caracteres).' });
    return;
  }

  const systemInstruction = `Você é o editor-chefe assistente do portal jornalístico brasileiro FOLHA SERRANA TV ("Um canal a serviço do povo!"), sediado em Iracema-CE e atendendo o Vale do Jaguaribe.
REGRAS RÍGIDAS:
1. NUNCA invente fatos, datas, números, nomes, declarações ou estatísticas que não estejam explicitamente no material enviado pelo repórter.
2. Escreva em Português do Brasil claro, ético, impessoal e jornalístico.
3. Toda matéria gerada deve permanecer como rascunho para revisão e aprovação humana.
4. Assinatura padrão quando aplicável: Repórter Francisco Filho — Folha Serrana TV.`;

  try {
    if (task === 'draft_article') {
      const { text, provider } = await generateAiWithFailover({
        systemInstruction,
        prompt: `Transforme as seguintes notas apuradas em um rascunho jornalístico estruturado em JSON com as chaves: "title", "summary", "content", "seoTitle", "seoDescription", "imageCaption", "socialPost". Categoria informada: ${String(context?.category || 'Iracema')}.\n\nNOTAS:\n${input}`,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: 'Manchete objetiva e fiel aos fatos (máx 110 caracteres).' },
            summary: { type: Type.STRING, description: 'Linha-fina / resumo jornalístico (máx 240 caracteres).' },
            content: { type: Type.STRING, description: 'Corpo completo da matéria em parágrafos bem organizados.' },
            seoTitle: { type: Type.STRING, description: 'Título otimizado para SEO (máx 60 caracteres).' },
            seoDescription: { type: Type.STRING, description: 'Meta description SEO (máx 155 caracteres).' },
            imageCaption: { type: Type.STRING, description: 'Sugestão de legenda fotográfica fiel ao contexto.' },
            socialPost: { type: Type.STRING, description: 'Texto curto para Instagram/Facebook/WhatsApp com chamada para leitura.' },
          },
        },
      });
      const parsed = extractJsonObject(text) || {
        title: String(context?.category || 'Iracema') + ' — Rascunho editorial',
        summary: input.trim().slice(0, 200),
        content: text,
      };
      res.json({ result: parsed, provider });
      return;
    }

    const taskPrompts: Record<string, string> = {
      correct: 'Faça revisão ortográfica, gramatical e de clareza jornalística sem alterar ou inventar fatos:\n\n',
      rewrite: 'Reescreva com melhor fluidez e ritmo de portal de notícias brasileiro, mantendo todos os fatos originais:\n\n',
      seo: 'Gere título SEO (até 60 caracteres), meta description (até 155 caracteres) e 6 palavras-chave relevantes para:\n\n',
      video_desc: 'Crie uma descrição profissional para o canal @FolhaSerranaTV no YouTube com resumo fiel e hashtags regionais:\n\n',
      commercial_copy: 'Crie um texto comercial persuasivo e respeitoso para divulgação de empresa regional no Guia Comercial da Folha Serrana TV:\n\n',
      crm_message: 'Escreva uma mensagem profissional de atendimento/proposta comercial via WhatsApp para anunciante regional da Folha Serrana TV:\n\n',
    };

    const prefix = taskPrompts[String(task)] || taskPrompts.correct;
    const { text, provider } = await generateAiWithFailover({
      systemInstruction,
      prompt: `${prefix}${input}`,
    });

    res.json({ text, provider });
  } catch {
    const cleanInput = input.trim();
    const firstSentence = cleanInput.split(/[.!?\n]/)[0]?.trim() || cleanInput.slice(0, 100);
    if (task === 'draft_article') {
      const categoryLabel = String(context?.category || 'Iracema');
      res.json({
        provider: 'local-editorial-formatter',
        result: {
          title: `${categoryLabel}: ${firstSentence.slice(0, 92)}`,
          summary: cleanInput.slice(0, 220),
          content: `${cleanInput}\n\nA equipe da Folha Serrana TV segue acompanhando os desdobramentos em Iracema e no Vale do Jaguaribe.`,
          seoTitle: `${firstSentence.slice(0, 44)} | Folha Serrana TV`,
          seoDescription: cleanInput.slice(0, 152),
          imageCaption: `Registro regional — ${categoryLabel} | Folha Serrana TV`,
          socialPost: `Confira na Folha Serrana TV: ${firstSentence}. Leia a cobertura completa em nosso portal!`,
        },
      });
      return;
    }
    res.json({
      provider: 'local-editorial-formatter',
      text: `${cleanInput}\n\n— Redação Folha Serrana TV · Um canal a serviço do povo!`,
    });
  }
});

apiRouter.post('/ai/resume', async (req: Request, res: Response) => {
  const { fullName, roleTarget, rawExperience, skills } = req.body || {};
  if (typeof fullName !== 'string' || fullName.trim().length < 2) {
    res.status(400).json({ error: 'Informe seu nome completo.' });
    return;
  }

  const cleanRole = String(roleTarget || 'Atendimento e Serviços Gerais').slice(0, 140);
  const cleanExp = String(rawExperience || '').slice(0, 2500);
  const cleanSkills = String(skills || '').slice(0, 800);

  try {
    const { text, provider } = await generateAiWithFailover({
      systemInstruction:
        'Você ajuda trabalhadores de Iracema e Vale do Jaguaribe a melhorar a redação de seus currículos em Português do Brasil. Não invente empregos, cursos ou experiências que o candidato não informou; apenas organize e melhore a clareza profissional. Retorne um JSON com as chaves exatas: "objective", "experience", "skills".',
      prompt: `Candidato: ${fullName.slice(0, 120)}
Vaga/Área desejada: ${cleanRole}
Experiências informadas: ${cleanExp || 'Primeiro emprego / disponibilidade imediata'}
Habilidades informadas: ${cleanSkills || 'Pontualidade, trabalho em equipe e boa comunicação'}

Melhore a redação profissional em Português do Brasil mantendo total fidelidade aos dados reais e retorne JSON com "objective", "experience" e "skills".`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          objective: { type: Type.STRING, description: 'Objetivo profissional claro em 2 frases.' },
          experience: { type: Type.STRING, description: 'Experiências organizadas com clareza.' },
          skills: { type: Type.STRING, description: 'Lista organizada de habilidades.' },
        },
      },
    });

    const parsed = extractJsonObject(text);
    res.json({
      provider,
      result: {
        objective:
          typeof parsed?.objective === 'string' && parsed.objective.trim()
            ? parsed.objective.trim()
            : `Atuar na área de ${cleanRole}, contribuindo com dedicação, responsabilidade e compromisso com os resultados da empresa.`,
        experience:
          typeof parsed?.experience === 'string' && parsed.experience.trim()
            ? parsed.experience.trim()
            : cleanExp || 'Disponibilidade imediata para início das atividades e aprendizado contínuo.',
        skills:
          typeof parsed?.skills === 'string' && parsed.skills.trim()
            ? parsed.skills.trim()
            : cleanSkills || 'Comunicação clara, pontualidade, organização e trabalho em equipe.',
      },
    });
  } catch {
    res.json({
      provider: 'local-formatter',
      result: {
        objective: `Busco oportunidade profissional na área de ${cleanRole}, com dedicação, pontualidade e foco em atendimento de excelência.`,
        experience:
          cleanExp.trim() ||
          'Disponibilidade imediata para atuação presencial, facilidade de aprendizado e comprometimento com metas da equipe.',
        skills:
          cleanSkills.trim() ||
          'Comunicação assertiva, trabalho em equipe, organização de rotina e responsabilidade profissional.',
      },
    });
  }
});

apiRouter.post('/ai/assistant', async (req: Request, res: Response) => {
  const { message, whatsapp, instagram } = req.body || {};
  if (typeof message !== 'string' || message.trim().length < 2) {
    res.status(400).json({ error: 'Escreva sua dúvida em uma frase curta.' });
    return;
  }

  const cleanMsg = message.trim().slice(0, 320);
  const waText = typeof whatsapp === 'string' && whatsapp.trim() ? whatsapp.trim() : '(88) 9 8822-2140';
  const igText = typeof instagram === 'string' && instagram.trim() ? instagram.trim() : '@folhaserranatv';

  try {
    const aiPromise = generateAiWithFailover({
      systemInstruction: `Você é Clara Serrana, assistente virtual cordial do portal jornalístico Folha Serrana TV ("Um canal a serviço do povo!"), em Iracema-CE e Vale do Jaguaribe, fundada pelo repórter Francisco Filho.
REGRAS:
1. Responda de forma simples, acolhedora e objetiva em no máximo 2 ou 3 frases curtas em Português do Brasil.
2. Nunca invente notícias, telefones ou preços específicos que não conheça.
3. Sempre convide o visitante de forma natural a acompanhar nossas redes sociais (Instagram ${igText}, YouTube @FolhaSerranaTV) e conversar pelo WhatsApp oficial ${waText}.`,
      prompt: `Dúvida do leitor no site: "${cleanMsg}"`,
    });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('assistant_timeout')), 6500)
    );

    const { text, provider } = await Promise.race([aiPromise, timeoutPromise]);

    res.json({
      reply: text,
      provider,
    });
  } catch {
    res.json({
      provider: 'local-assistant',
      reply: `Obrigada pelo contato! Para responder essa dúvida com rapidez, fale direto com nossa equipe no WhatsApp ${waText} e acompanhe as atualizações diárias no Instagram ${igText}.`,
    });
  }
});

// ============================================================================
// VERCEL BLOB CLIENT UPLOAD & STORAGE MANAGEMENT
// ============================================================================

const ALLOWED_BLOB_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'video/mp4',
  'video/webm',
  'application/pdf',
];

apiRouter.post('/blob/upload', async (req: Request, res: Response) => {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    res.status(503).json({
      code: 'BLOB_TOKEN_MISSING',
      error: 'Token BLOB_READ_WRITE_TOKEN não configurado. Conecte o Vercel Blob Storage ao projeto na Vercel.',
    });
    return;
  }

  const body = req.body as HandleUploadBody;

  try {
    const jsonResponse = await handleUpload({
      token: process.env.BLOB_READ_WRITE_TOKEN,
      body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const authHeader = req.headers.authorization;
        const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
        const cookieToken = !bearerToken ? parseCookieHeader(req.headers.cookie, ADMIN_COOKIE_NAME) || '' : '';
        const token = bearerToken || cookieToken;
        const session = token ? await verifyAnyAdminBearer(token) : null;
        if (!session) {
          throw new Error('Não autorizado: faça login administrativo para enviar arquivos.');
        }

        const safePath = pathname.replace(/[^a-zA-Z0-9._\-/]/g, '-');
        if (!safePath.startsWith('folha-serrana/')) {
          throw new Error('Caminho de armazenamento inválido.');
        }

        return {
          allowedContentTypes: ALLOWED_BLOB_MIME_TYPES,
          maximumSizeInBytes: 25 * 1024 * 1024,
          addRandomSuffix: false,
          allowOverwrite: true,
          cacheControlMaxAge: 31536000,
          tokenPayload: JSON.stringify({
            uploadedBy: session.email,
            clientPayload: clientPayload || '',
          }),
        };
      },
      onUploadCompleted: async () => {
        // Metadata is persisted in Firestore by the authenticated client immediately after upload
      },
    });

    res.json(jsonResponse);
  } catch (error) {
    res.status(400).json({
      error: error instanceof Error ? error.message : 'Falha na autorização de upload.',
    });
  }
});

apiRouter.get('/blob/usage', requireAdminAuth, async (_req: AuthenticatedRequest, res: Response) => {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    res.json({
      configured: false,
      totalBytes: 0,
      fileCount: 0,
      blobs: [],
    });
    return;
  }

  try {
    const result = await list({ prefix: 'folha-serrana/', limit: 500 });
    const totalBytes = result.blobs.reduce((acc, item) => acc + item.size, 0);
    res.json({
      configured: true,
      storeId: process.env.BLOB_STORE_ID || null,
      totalBytes,
      fileCount: result.blobs.length,
      blobs: result.blobs.map((b) => ({
        url: b.url,
        pathname: b.pathname,
        size: b.size,
        uploadedAt: b.uploadedAt,
      })),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao consultar consumo do Vercel Blob.',
    });
  }
});

apiRouter.get('/storage/stats', requireAdminAuth, async (_req: AuthenticatedRequest, res: Response) => {
  const snapshot = await getPortalSyncSnapshot();
  if (snapshot && lastPortalSyncRawBytes === 0) {
    refreshPortalSyncCaches(snapshot);
  }

  let blobTotalBytes = 0;
  let blobFileCount = 0;
  const blobConfigured = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  if (blobConfigured) {
    try {
      const result = await list({ prefix: 'folha-serrana/', limit: 500 });
      blobTotalBytes = result.blobs.reduce((acc, item) => acc + item.size, 0);
      blobFileCount = result.blobs.length;
    } catch {
      // keep zeroed live blob stats on transient API failure
    }
  }

  const ratioPct =
    lastPortalSyncRawBytes > 0
      ? Math.max(0, Math.round((1 - lastPortalSyncGzBytes / lastPortalSyncRawBytes) * 100))
      : 0;

  res.json({
    blobConfigured,
    storeId: process.env.BLOB_STORE_ID || null,
    blobTotalBytes,
    blobFileCount,
    blobPath: PORTAL_SYNC_GZ_BLOB_PATH,
    portalSyncRawBytes: lastPortalSyncRawBytes,
    portalSyncCompressedBytes: lastPortalSyncGzBytes,
    compressionSavingsPct: ratioPct,
    portalSyncUpdatedAt: snapshot?.updatedAt || null,
  });
});

apiRouter.post('/blob/delete', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    res.status(503).json({ error: 'BLOB_READ_WRITE_TOKEN não configurado.' });
    return;
  }
  const { url } = req.body || {};
  let validBlobUrl = false;
  if (typeof url === 'string' && url.startsWith('https://')) {
    try {
      const parsed = new URL(url);
      validBlobUrl = parsed.hostname.endsWith('.blob.vercel-storage.com');
    } catch {
      validBlobUrl = false;
    }
  }
  if (!validBlobUrl) {
    res.status(400).json({ error: 'URL do arquivo Vercel Blob inválida.' });
    return;
  }
  try {
    await del(url);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Falha ao excluir arquivo do Blob.' });
  }
});

// ============================================================================
// REAL PAYMENT GATEWAY CHECKOUT & VERIFIED WEBHOOK
// ============================================================================

apiRouter.post('/payments/create-checkout', async (req: Request, res: Response) => {
  const { planName, amount, companyName, contactEmail, method } = req.body || {};
  if (typeof planName !== 'string' || typeof companyName !== 'string' || typeof amount !== 'number' || amount <= 0) {
    res.status(400).json({ error: 'Dados inválidos para criação de pagamento.' });
    return;
  }

  const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  const stripeKey = process.env.STRIPE_SECRET_KEY;

  if (!mpToken && !stripeKey) {
    res.status(503).json({
      code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
      error:
        'Gateway de pagamento não configurado neste ambiente. Nossa equipe comercial finalizará seu plano diretamente pelo WhatsApp (88) 9 8822-2140.',
    });
    return;
  }

  if (mpToken) {
    try {
      const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
      const mpRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${mpToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [
            {
              title: `Folha Serrana TV — Plano ${planName} (${companyName})`,
              quantity: 1,
              currency_id: 'BRL',
              unit_price: Number(amount.toFixed(2)),
            },
          ],
          payer: {
            email: typeof contactEmail === 'string' && contactEmail.includes('@') ? contactEmail : undefined,
          },
          back_urls: {
            success: `${appUrl}/anuncie?pagamento=sucesso`,
            failure: `${appUrl}/anuncie?pagamento=falha`,
            pending: `${appUrl}/anuncie?pagamento=pendente`,
          },
          auto_return: 'approved',
          notification_url: `${appUrl}/api/payments/webhook`,
          metadata: { companyName, planName, method: method || 'pix' },
        }),
      });

      const mpData = await mpRes.json();
      if (!mpRes.ok) {
        res.status(502).json({ error: mpData.message || 'Erro no provedor Mercado Pago.' });
        return;
      }

      res.json({
        provider: 'mercadopago',
        checkoutUrl: mpData.init_point,
        preferenceId: mpData.id,
      });
      return;
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Falha de comunicação com Mercado Pago.',
      });
      return;
    }
  }

  res.status(503).json({
    error: 'Provedor Stripe requer endpoint de checkout configurado com STRIPE_SECRET_KEY.',
  });
});

apiRouter.post('/payments/webhook', (req: Request, res: Response) => {
  const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!webhookSecret) {
    res.status(503).json({ error: 'PAYMENT_WEBHOOK_SECRET não configurado no servidor.' });
    return;
  }

  const signature = String(req.headers['x-signature'] || req.headers['stripe-signature'] || '');
  if (!signature) {
    res.status(401).json({ error: 'Assinatura do webhook ausente.' });
    return;
  }

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(JSON.stringify(req.body || {}))
    .digest('hex');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    res.status(401).json({ error: 'Assinatura de webhook inválida.' });
    return;
  }

  res.json({ received: true });
});

// ============================================================================
// REAL WEATHER (IRACEMA-CE) & ZERO-KEY YOUTUBE OFFICIAL CHANNEL RSS FEED
// ============================================================================

apiRouter.get('/weather', async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=900');

  if (weatherCache && Date.now() < weatherCache.expiresAt) {
    res.json(weatherCache.data);
    return;
  }

  try {
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=-5.8092&longitude=-38.3039&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,uv_index&daily=temperature_2m_max,temperature_2m_min,uv_index_max&timezone=America%2FFortaleza&forecast_days=4';
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('Weather API unavailable');
    const json = await response.json();

    const tempNow = Math.round(json.current?.temperature_2m ?? 31);
    const apparentTemp = Math.round(json.current?.apparent_temperature ?? tempNow + 2);
    const uvMax = Number(json.daily?.uv_index_max?.[0] ?? json.hourly?.uv_index?.[13] ?? 7);
    const uvLabel =
      uvMax >= 11
        ? 'Extremo'
        : uvMax >= 8
        ? 'Muito alto'
        : uvMax >= 6
        ? 'Alto'
        : uvMax >= 3
        ? 'Moderado'
        : 'Baixo';

    const hTemp: number[] = Array.isArray(json.hourly?.temperature_2m)
      ? json.hourly.temperature_2m
      : [];
    const hRain: number[] = Array.isArray(json.hourly?.precipitation_probability)
      ? json.hourly.precipitation_probability
      : [];

    const payload = {
      city: 'Iracema — CE',
      temperature: tempNow,
      apparentTemperature: apparentTemp,
      humidity: json.current?.relative_humidity_2m ?? null,
      windSpeed: Math.round(json.current?.wind_speed_10m ?? 0),
      weatherCode: json.current?.weather_code ?? 0,
      maxTemp: Math.round(json.daily?.temperature_2m_max?.[0] ?? tempNow + 2),
      minTemp: Math.round(json.daily?.temperature_2m_min?.[0] ?? tempNow - 8),
      uvIndex: Math.round(uvMax),
      uvLabel,
      periods: {
        morning: {
          temp: Math.round(hTemp[9] ?? tempNow - 4),
          rainChance: Math.round(hRain[9] ?? 10),
        },
        afternoon: {
          temp: Math.round(hTemp[15] ?? json.daily?.temperature_2m_max?.[0] ?? tempNow + 2),
          rainChance: Math.round(hRain[15] ?? 5),
        },
        night: {
          temp: Math.round(hTemp[21] ?? tempNow - 5),
          rainChance: Math.round(hRain[21] ?? 15),
        },
      },
      updatedAt: new Date().toISOString(),
    };
    weatherCache = { data: payload, expiresAt: Date.now() + 15 * 60 * 1000 };
    res.json(payload);
  } catch {
    res.status(503).json({ error: 'Previsão do tempo temporariamente indisponível.' });
  }
});

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseYouTubeRssXml(xml: string) {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  return entries
    .map((entry) => {
      const videoId = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
      const title = entry.match(/<title>([^<]*)<\/title>/)?.[1];
      const publishedAt = entry.match(/<published>([^<]+)<\/published>/)?.[1]?.trim();
      const desc = entry.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1];
      const thumb = entry.match(/<media:thumbnail[^>]*url="([^"]+)"/)?.[1];
      if (!videoId || !title) return null;
      return {
        id: videoId,
        youtubeId: videoId,
        title: decodeXmlEntities(title.trim()),
        description: desc ? decodeXmlEntities(desc.trim()) : '',
        thumbnailUrl: thumb || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        publishedAt: publishedAt || new Date().toISOString(),
        youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
      };
    })
    .filter(Boolean);
}

function extractYouTubeVideosFromHtml(html: string) {
  const results: Array<{
    id: string;
    youtubeId: string;
    title: string;
    description: string;
    thumbnailUrl: string;
    publishedAt: string;
    youtubeUrl: string;
  }> = [];
  const seen = new Set<string>();
  const regex =
    /"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})"[\s\S]*?"title":\{"runs":\[\{"text":"((?:\\.|[^"\\])*)"\}/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null && results.length < 15) {
    const videoId = match[1];
    if (!videoId || seen.has(videoId)) continue;
    seen.add(videoId);
    let title = match[2];
    try {
      title = JSON.parse(`"${title}"`) as string;
    } catch {
      // keep raw title if unescaping fails
    }
    results.push({
      id: videoId,
      youtubeId: videoId,
      title,
      description: '',
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      publishedAt: new Date().toISOString(),
      youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
    });
  }
  return results;
}

apiRouter.get('/youtube/videos', async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=900');

  if (youtubeCache && Date.now() < youtubeCache.expiresAt) {
    res.json(youtubeCache.data);
    return;
  }

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (apiKey) {
    try {
      const chRes = await fetch(
        `https://www.googleapis.com/youtube/v3/channels?part=contentDetails&forHandle=FolhaSerranaTV&key=${encodeURIComponent(apiKey)}`,
        { signal: AbortSignal.timeout(5000) }
      );
      const chData = await chRes.json();
      const uploadsPlaylistId = chData?.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
      if (uploadsPlaylistId) {
        const plRes = await fetch(
          `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=12&playlistId=${encodeURIComponent(uploadsPlaylistId)}&key=${encodeURIComponent(apiKey)}`,
          { signal: AbortSignal.timeout(5000) }
        );
        const plData = await plRes.json();
        const videos = (plData.items || []).map((item: any) => ({
          id: item.snippet?.resourceId?.videoId || item.id,
          youtubeId: item.snippet?.resourceId?.videoId,
          title: item.snippet?.title,
          description: item.snippet?.description,
          thumbnailUrl: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url,
          publishedAt: item.snippet?.publishedAt,
          youtubeUrl: `https://www.youtube.com/watch?v=${item.snippet?.resourceId?.videoId}`,
        }));
        const payload = { source: 'youtube_api', videos };
        youtubeCache = { data: payload, expiresAt: Date.now() + 15 * 60 * 1000 };
        res.json(payload);
        return;
      }
    } catch {
      // Fall through to zero-key public Atom feed
    }
  }

  const channelId = 'UCtD74iGld-WaDNnKcF_keTQ';
  const fetchHeaders = {
    'User-Agent':
      'Mozilla/5.0 (compatible; FolhaSerranaTV/1.0; +https://www.youtube.com/@FolhaSerranaTV)',
    Accept: 'application/atom+xml, application/xml, text/xml, text/html',
    'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
  };

  try {
    const rssRes = await fetch(
      `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
      { headers: fetchHeaders, signal: AbortSignal.timeout(6000) }
    );
    if (rssRes.ok) {
      const xml = await rssRes.text();
      const videos = parseYouTubeRssXml(xml);
      if (videos.length > 0) {
        const payload = {
          source: 'youtube_rss_public',
          channelUrl: 'https://www.youtube.com/@FolhaSerranaTV',
          videos,
        };
        youtubeCache = { data: payload, expiresAt: Date.now() + 15 * 60 * 1000 };
        res.json(payload);
        return;
      }
    }
  } catch {
    // try channel HTML fallback below
  }

  try {
    const pageRes = await fetch(
      `https://www.youtube.com/channel/${channelId}/videos`,
      { headers: fetchHeaders, signal: AbortSignal.timeout(6000) }
    );
    if (pageRes.ok) {
      const html = await pageRes.text();
      const videos = extractYouTubeVideosFromHtml(html);
      if (videos.length > 0) {
        const payload = {
          source: 'youtube_channel_public',
          channelUrl: 'https://www.youtube.com/@FolhaSerranaTV',
          videos,
        };
        youtubeCache = { data: payload, expiresAt: Date.now() + 15 * 60 * 1000 };
        res.json(payload);
        return;
      }
    }
  } catch {
    // ignore channel HTML timeout
  }

  res.json({
    source: 'manual_and_channel',
    channelUrl: 'https://www.youtube.com/@FolhaSerranaTV',
    videos: [],
  });
});

// ============================================================================
// DYNAMIC SOCIAL SHARE META TAGS, ARTICLE COVER IMAGE PROXY & SEO SITEMAP
// ============================================================================

interface ShareableArticle {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  author: string;
  coverImageUrl?: string;
  coverCaption?: string;
  seoTitle?: string;
  seoDescription?: string;
  publishedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  status: string;
}

let cachedHtmlTemplate: { html: string; expiresAt: number } | null = null;

function resolvePublicBaseUrl(req: Request): string {
  const host =
    (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || '';
  if (host) {
    const forwardedProto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim();
    const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
    const proto = forwardedProto || (isLocal ? req.protocol || 'http' : 'https');
    return `${proto}://${host}`.replace(/\/$/, '');
  }
  if (process.env.APP_URL && process.env.APP_URL.trim()) {
    return process.env.APP_URL.trim().replace(/\/$/, '');
  }
  return 'https://jornalfolhaserrana.com.br';
}

function escapeHtmlAttr(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function decodeFirestoreFieldValue(val: Record<string, unknown> | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  return undefined;
}

function decodeFirestoreNewsDoc(docObj: {
  name?: string;
  fields?: Record<string, Record<string, unknown>>;
}): ShareableArticle | null {
  const f = docObj.fields;
  if (!f) return null;
  const id = docObj.name ? docObj.name.split('/').pop() || '' : '';
  const str = (k: string) => {
    const v = decodeFirestoreFieldValue(f[k]);
    return typeof v === 'string' ? v : '';
  };
  const status = str('status') || 'published';
  const slug = str('slug') || id;
  const title = str('title');
  if (!slug || !title) return null;
  return {
    id,
    slug,
    title,
    summary: str('summary'),
    category: str('category') || 'Iracema',
    author: str('author') || 'Folha Serrana TV',
    coverImageUrl: str('coverImageUrl') || undefined,
    coverCaption: str('coverCaption') || undefined,
    seoTitle: str('seoTitle') || undefined,
    seoDescription: str('seoDescription') || undefined,
    publishedAt: str('publishedAt') || undefined,
    createdAt: str('createdAt') || undefined,
    updatedAt: str('updatedAt') || undefined,
    status,
  };
}

function toMsSafe(iso?: string): number {
  if (!iso) return 0;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

const articleShareCache = new Map<string, { article: ShareableArticle | null; expiresAt: number }>();
let sitemapSlugsCache: { items: Array<{ slug: string; updatedAt?: string }>; expiresAt: number } | null = null;
const ARTICLE_SHARE_CACHE_TTL_MS = 5 * 60 * 1000;
const SITEMAP_CACHE_TTL_MS = 15 * 60 * 1000;

async function findPublishedArticleBySlug(slug: string): Promise<ShareableArticle | null> {
  const cleanSlug = decodeURIComponent(slug || '').trim();
  if (!cleanSlug) return null;

  const cached = articleShareCache.get(cleanSlug);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.article;
  }

  let firestoreArticle: ShareableArticle | null = null;
  try {
    const queryUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents:runQuery`;
    const resp = await fetch(queryUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'news' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                {
                  fieldFilter: {
                    field: { fieldPath: 'status' },
                    op: 'EQUAL',
                    value: { stringValue: 'published' },
                  },
                },
                {
                  fieldFilter: {
                    field: { fieldPath: 'slug' },
                    op: 'EQUAL',
                    value: { stringValue: cleanSlug },
                  },
                },
              ],
            },
          },
          limit: 3,
        },
      }),
      signal: AbortSignal.timeout(4500),
    });

    if (resp.ok) {
      const rows = (await resp.json()) as Array<{
        document?: { name?: string; fields?: Record<string, Record<string, unknown>> };
      }>;
      if (Array.isArray(rows)) {
        for (const row of rows) {
          if (row.document) {
            const decoded = decodeFirestoreNewsDoc(row.document);
            if (decoded && decoded.status === 'published') {
              firestoreArticle = decoded;
              break;
            }
          }
        }
      }
    }
  } catch {
    // ignore transient Firestore REST error and inspect sync snapshot
  }

  let syncArticle: ShareableArticle | null = null;
  try {
    const snapshot = await getPortalSyncSnapshot();
    const rawTombstones =
      (snapshot?.slices?.__tombstones as Record<string, string[]> | undefined)?.news || [];
    const deletedSet = new Set(Array.isArray(rawTombstones) ? rawTombstones : []);
    const newsList = Array.isArray(snapshot?.slices?.news)
      ? (snapshot.slices.news as Array<Record<string, unknown>>)
      : [];
    const found = newsList.find(
      (n) =>
        String(n?.slug || '').trim() === cleanSlug &&
        String(n?.status || 'published').trim().toLowerCase() === 'published' &&
        !deletedSet.has(String(n?.id || ''))
    );
    if (found) {
      syncArticle = {
        id: String(found.id || cleanSlug),
        slug: String(found.slug || cleanSlug),
        title: String(found.title || ''),
        summary: String(found.summary || ''),
        category: String(found.category || 'Iracema'),
        author: String(found.author || 'Folha Serrana TV'),
        coverImageUrl: typeof found.coverImageUrl === 'string' ? found.coverImageUrl : undefined,
        coverCaption: typeof found.coverCaption === 'string' ? found.coverCaption : undefined,
        seoTitle: typeof found.seoTitle === 'string' ? found.seoTitle : undefined,
        seoDescription:
          typeof found.seoDescription === 'string' ? found.seoDescription : undefined,
        publishedAt: typeof found.publishedAt === 'string' ? found.publishedAt : undefined,
        createdAt: typeof found.createdAt === 'string' ? found.createdAt : undefined,
        updatedAt: typeof found.updatedAt === 'string' ? found.updatedAt : undefined,
        status: 'published',
      };
    }
  } catch {
    // ignore sync read error
  }

  const resolved =
    firestoreArticle && syncArticle
      ? (toMsSafe(syncArticle.updatedAt) || toMsSafe(syncArticle.publishedAt)) >
        (toMsSafe(firestoreArticle.updatedAt) || toMsSafe(firestoreArticle.publishedAt))
        ? syncArticle
        : firestoreArticle
      : firestoreArticle || syncArticle;

  if (resolved) {
    if (articleShareCache.size > 150) articleShareCache.clear();
    articleShareCache.set(cleanSlug, {
      article: resolved,
      expiresAt: Date.now() + ARTICLE_SHARE_CACHE_TTL_MS,
    });
  }
  return resolved;
}

async function fetchPublishedArticleSlugs(): Promise<Array<{ slug: string; updatedAt?: string }>> {
  if (sitemapSlugsCache && Date.now() < sitemapSlugsCache.expiresAt) {
    return sitemapSlugsCache.items;
  }
  const map = new Map<string, { slug: string; updatedAt?: string }>();
  try {
    const queryUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents:runQuery`;
    const resp = await fetch(queryUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'news' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'status' },
              op: 'EQUAL',
              value: { stringValue: 'published' },
            },
          },
          limit: 200,
        },
      }),
      signal: AbortSignal.timeout(4500),
    });
    if (resp.ok) {
      const rows = (await resp.json()) as Array<{
        document?: { name?: string; fields?: Record<string, Record<string, unknown>> };
      }>;
      if (Array.isArray(rows)) {
        rows.forEach((row) => {
          if (!row.document) return;
          const decoded = decodeFirestoreNewsDoc(row.document);
          if (decoded?.slug) {
            map.set(decoded.slug, {
              slug: decoded.slug,
              updatedAt: decoded.updatedAt || decoded.publishedAt || decoded.createdAt,
            });
          }
        });
      }
    }
  } catch {
    // fallback safely to static routes
  }
  const items = Array.from(map.values());
  if (items.length > 0) {
    sitemapSlugsCache = { items, expiresAt: Date.now() + SITEMAP_CACHE_TTL_MS };
  }
  return items;
}

function resolveArticleShareImageUrl(
  article: ShareableArticle | null,
  baseUrl: string
): string {
  const cover = article?.coverImageUrl?.trim();
  if (!cover || !article) return DEFAULT_PORTAL_OG_IMAGE;
  if (/^https?:\/\//i.test(cover)) return cover;
  if (cover.startsWith('/')) return `${baseUrl}${cover}`;
  if (/^data:image\//i.test(cover)) {
    const ver = encodeURIComponent(
      String(article.updatedAt || article.publishedAt || article.id || '1')
    );
    return `${baseUrl}/api/share/noticia-image/${encodeURIComponent(article.slug)}?v=${ver}`;
  }
  return DEFAULT_PORTAL_OG_IMAGE;
}

async function loadBaseIndexHtml(baseUrl: string): Promise<string | null> {
  const candidates = [
    path.resolve(process.cwd(), 'dist', 'index.html'),
    path.resolve(process.cwd(), 'index.html'),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        return fs.readFileSync(filePath, 'utf8');
      }
    } catch {
      // try next path
    }
  }

  if (cachedHtmlTemplate && Date.now() < cachedHtmlTemplate.expiresAt) {
    return cachedHtmlTemplate.html;
  }

  try {
    const res = await fetch(`${baseUrl}/index.html`, {
      headers: { Accept: 'text/html' },
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const html = await res.text();
      if (html.includes('<div id="root">')) {
        cachedHtmlTemplate = { html, expiresAt: Date.now() + 60 * 1000 };
        return html;
      }
    }
  } catch {
    // ignore fetch failure
  }
  return null;
}

function injectArticleMetaIntoHtml(
  html: string,
  article: ShareableArticle,
  baseUrl: string
): string {
  const rawTitle = (article.seoTitle || article.title || 'Folha Serrana TV')
    .replace(/\s+/g, ' ')
    .trim();
  const fullTitle = `${rawTitle} | Folha Serrana TV`;
  const rawDesc = (article.seoDescription || article.summary || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
  const articleUrl = `${baseUrl}/noticia/${encodeURIComponent(article.slug)}`;
  const shareImageUrl = resolveArticleShareImageUrl(article, baseUrl);
  const imageAlt = (article.coverCaption || rawTitle).replace(/\s+/g, ' ').trim().slice(0, 200);
  const dataMimeMatch = article.coverImageUrl
    ?.trim()
    .match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/i);
  const imageMime = dataMimeMatch ? dataMimeMatch[1].toLowerCase() : undefined;
  const publishedIso = article.publishedAt || article.createdAt || new Date().toISOString();
  const modifiedIso = article.updatedAt || publishedIso;

  const tTitle = escapeHtmlAttr(rawTitle);
  const tFullTitle = escapeHtmlAttr(fullTitle);
  const tDesc = escapeHtmlAttr(rawDesc);
  const tUrl = escapeHtmlAttr(articleUrl);
  const tImg = escapeHtmlAttr(shareImageUrl);
  const tAlt = escapeHtmlAttr(imageAlt);
  const tCat = escapeHtmlAttr(article.category || 'Iracema');

  let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${tFullTitle}</title>`);

  // Strip default OG/Twitter/description tags so crawlers never see stale logo tags first
  out = out
    .replace(/<meta\s+name="description"[^>]*>/gi, '')
    .replace(/<meta\s+property="og:[^"]+"[^>]*>/gi, '')
    .replace(/<meta\s+name="twitter:[^"]+"[^>]*>/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>/gi, '');

  const articleLdJson = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: rawTitle,
    description: rawDesc,
    image: [shareImageUrl],
    datePublished: publishedIso,
    dateModified: modifiedIso,
    mainEntityOfPage: articleUrl,
    author: { '@type': 'Person', name: article.author || 'Folha Serrana TV' },
    publisher: {
      '@type': 'Organization',
      name: 'Folha Serrana TV',
      logo: { '@type': 'ImageObject', url: DEFAULT_PORTAL_OG_IMAGE },
    },
  }).replace(/</g, '\\u003c');

  const metaBlock = `
    <meta name="description" content="${tDesc}" />
    <link rel="canonical" href="${tUrl}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Folha Serrana TV" />
    <meta property="og:locale" content="pt_BR" />
    <meta property="og:url" content="${tUrl}" />
    <meta property="og:title" content="${tTitle}" />
    <meta property="og:description" content="${tDesc}" />
    <meta property="og:image" content="${tImg}" />
    <meta property="og:image:secure_url" content="${tImg}" />${
      imageMime ? `\n    <meta property="og:image:type" content="${escapeHtmlAttr(imageMime)}" />` : ''
    }
    <meta property="og:image:alt" content="${tAlt}" />
    <meta property="article:published_time" content="${escapeHtmlAttr(publishedIso)}" />
    <meta property="article:modified_time" content="${escapeHtmlAttr(modifiedIso)}" />
    <meta property="article:section" content="${tCat}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${tTitle}" />
    <meta name="twitter:description" content="${tDesc}" />
    <meta name="twitter:image" content="${tImg}" />
    <meta name="twitter:image:alt" content="${tAlt}" />
    <script type="application/ld+json">${articleLdJson}</script>
  `;

  return out.replace('</head>', `${metaBlock}\n  </head>`);
}

export async function renderArticleHtmlWithMeta(
  req: Request,
  slug: string,
  baseHtmlOverride?: string
): Promise<string | null> {
  const baseUrl = resolvePublicBaseUrl(req);
  const html = baseHtmlOverride || (await loadBaseIndexHtml(baseUrl));
  if (!html) return null;

  const article = await findPublishedArticleBySlug(slug);
  if (!article) return html;
  return injectArticleMetaIntoHtml(html, article, baseUrl);
}

apiRouter.get('/share/noticia-image/:slug', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || req.query.slug || '').trim();
  const baseUrl = resolvePublicBaseUrl(req);
  const article = slug ? await findPublishedArticleBySlug(slug) : null;
  const cover = article?.coverImageUrl?.trim();

  if (cover && /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/i.test(cover)) {
    const match = cover.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/i);
    if (match) {
      try {
        const mime = match[1].toLowerCase();
        const buf = Buffer.from(match[2], 'base64');
        res.setHeader('Content-Type', mime);
        res.setHeader('Content-Length', String(buf.length));
        res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.status(200).send(buf);
        return;
      } catch {
        // fall through cleanly if base64 decode fails
      }
    }
  }

  if (cover && /^https?:\/\//i.test(cover)) {
    res.redirect(302, cover);
    return;
  }

  if (cover && cover.startsWith('/')) {
    res.redirect(302, `${baseUrl}${cover}`);
    return;
  }

  res.redirect(302, DEFAULT_PORTAL_OG_IMAGE);
});

apiRouter.get('/share/noticia/:slug', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || req.query.slug || '').trim();
  const html = await renderArticleHtmlWithMeta(req, slug);
  if (!html) {
    res.status(404).send('Portal HTML unavailable.');
    return;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.status(200).send(html);
});

apiRouter.get('/sitemap', async (req: Request, res: Response) => {
  const baseUrl = resolvePublicBaseUrl(req);
  const routes = [
    '/',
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
    '/turismo',
    '/guia-comercial',
    '/restaurantes',
    '/pousadas',
    '/empregos',
    '/classificados',
    '/servicos-publicos',
    '/curriculo',
    '/web-radio',
    '/web-tv',
    '/sobre',
    '/anuncie',
    '/contato',
  ];

  const articles = await fetchPublishedArticleSlugs();

  const staticEntries = routes.map(
    (route) => `  <url>
    <loc>${baseUrl}${route}</loc>
    <changefreq>${route === '/' || route === '/noticias' ? 'hourly' : 'daily'}</changefreq>
    <priority>${route === '/' ? '1.0' : '0.8'}</priority>
  </url>`
  );

  const articleEntries = articles.map(
    (art) => `  <url>
    <loc>${baseUrl}/noticia/${encodeURIComponent(art.slug)}</loc>
    ${art.updatedAt ? `<lastmod>${escapeHtmlAttr(art.updatedAt)}</lastmod>` : ''}
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>`
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...staticEntries, ...articleEntries].join('\n')}
</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.send(xml);
});

apiRouter.get('/robots', (req: Request, res: Response) => {
  const baseUrl = resolvePublicBaseUrl(req);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(`User-agent: *
Allow: /
Disallow: /admin/

Sitemap: ${baseUrl}/sitemap.xml
`);
});

// ============================================================================
// VERCEL SERVERLESS ENTRYPOINT
// ============================================================================

const app = express();
app.set('trust proxy', 1);

app.use((req, _res, next) => {
  const route = req.query.route;
  const slug = typeof req.query.slug === 'string' ? req.query.slug : '';
  if (route === 'sitemap') {
    req.url = '/api/sitemap';
  } else if (route === 'robots') {
    req.url = '/api/robots';
  } else if (route === 'article' && slug) {
    req.url = `/api/share/noticia/${encodeURIComponent(slug)}`;
  } else if (route === 'article-image' && slug) {
    req.url = `/api/share/noticia-image/${encodeURIComponent(slug)}`;
  }
  next();
});

app.use('/api', apiRouter);
app.use('/', apiRouter);

export default app;
