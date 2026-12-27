import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'siseman01@gmail.com';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  issuer: string;
  audience: string;
  issuedAt: number;
  expiresAt: number;
  authTime: number;
  signInProvider?: string;
}

export interface CallerAccountProfile {
  uid: string;
  email: string;
  role: 'employer' | 'worker' | 'admin' | 'unassigned';
  suspended: boolean;
  isAdmin: boolean;
  exists: boolean;
}

export interface UploadMetadataRecord {
  fileId: string;
  ownerUid: string;
  ownerEmail: string;
  role: CallerAccountProfile['role'];
  kind: 'cv' | 'photo' | 'supporting';
  fileName: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
}

export interface IdempotencyEntry {
  referenceCode: string;
  ownerUid: string;
  provider: string;
  paymentModel: string;
  grossAmountEtb: number;
  mode: string;
  createdAt: string;
}

function base64UrlDecode(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

export function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue || typeof headerValue !== 'string') return null;
  const parts = headerValue.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || parts[1].length < 20) {
    return null;
  }
  return parts[1];
}

/**
 * Cryptographically verifies a Firebase ID token (RS256) against a certificate map.
 * Pure function so it can be unit-tested offline with synthetic RSA keys.
 */
export function verifyFirebaseIdTokenWithCerts(
  token: string,
  certs: Record<string, string>,
  projectId: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): VerifiedFirebaseToken {
  if (!projectId) {
    throw new Error('Firebase project ID is not configured on the server.');
  }
  const segments = token.split('.');
  if (segments.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }
  const [rawHeader, rawPayload, rawSignature] = segments;

  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(base64UrlDecode(rawHeader).toString('utf8'));
    payload = JSON.parse(base64UrlDecode(rawPayload).toString('utf8'));
  } catch {
    throw new Error('Invalid token encoding.');
  }

  if (header.alg !== 'RS256') {
    throw new Error('Unsupported token signing algorithm.');
  }
  const kid = typeof header.kid === 'string' ? header.kid : '';
  const certPem = kid ? certs[kid] : undefined;
  if (!certPem) {
    throw new Error('Token signing key was not found.');
  }

  const signature = base64UrlDecode(rawSignature);
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${rawHeader}.${rawPayload}`);
  verifier.end();
  if (!verifier.verify(certPem, signature)) {
    throw new Error('Invalid token signature.');
  }

  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  const aud = String(payload.aud || '');
  const iss = String(payload.iss || '');
  const sub = String(payload.sub || '');
  const exp = Number(payload.exp);
  const iat = Number(payload.iat);
  const authTime = Number(payload.auth_time);
  const email = typeof payload.email === 'string' ? payload.email : '';
  const emailVerified = payload.email_verified === true;

  if (aud !== projectId) throw new Error('Token audience mismatch.');
  if (iss !== expectedIssuer) throw new Error('Token issuer mismatch.');
  if (!sub || sub.length > 128 || !/^[a-zA-Z0-9_\-:]+$/.test(sub)) {
    throw new Error('Token subject (UID) is invalid.');
  }
  if (!Number.isFinite(exp) || exp <= nowSec) {
    throw new Error('Firebase ID token has expired.');
  }
  if (!Number.isFinite(iat) || iat > nowSec + 60) {
    throw new Error('Token issued-at timestamp is invalid.');
  }
  if (!Number.isFinite(authTime) || authTime > nowSec + 60) {
    throw new Error('Token auth_time claim is invalid.');
  }
  if (!emailVerified) {
    throw new Error('Verified email address is required.');
  }

  const firebaseClaim = payload.firebase as Record<string, unknown> | undefined;
  const signInProvider =
    firebaseClaim && typeof firebaseClaim.sign_in_provider === 'string'
      ? firebaseClaim.sign_in_provider
      : undefined;

  return {
    uid: sub,
    email,
    emailVerified,
    issuer: iss,
    audience: aud,
    issuedAt: iat,
    expiresAt: exp,
    authTime,
    signInProvider,
  };
}

let certCache: { certs: Record<string, string>; expiresAtMs: number } | null = null;

async function fetchGoogleSecureTokenCerts(forceRefresh = false): Promise<Record<string, string>> {
  const nowMs = Date.now();
  if (!forceRefresh && certCache && certCache.expiresAtMs > nowMs) {
    return certCache.certs;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase public signing certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Math.min(3600, Math.max(60, Number(maxAgeMatch[1]))) : 300;
  certCache = { certs, expiresAtMs: nowMs + ttlSec * 1000 };
  return certs;
}

export async function verifyFirebaseIdToken(
  token: string,
  projectId: string,
): Promise<VerifiedFirebaseToken> {
  const certs = await fetchGoogleSecureTokenCerts(false);
  try {
    return verifyFirebaseIdTokenWithCerts(token, certs, projectId);
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('not found')) {
      const refreshed = await fetchGoogleSecureTokenCerts(true);
      return verifyFirebaseIdTokenWithCerts(token, refreshed, projectId);
    }
    throw err;
  }
}

/**
 * Fetches the caller's own Firestore profile using THEIR OWN Firebase ID token
 * (so firestore.rules enforces ownership and zero IAM service account keys are needed).
 */
export async function fetchCallerAccountProfile(
  idToken: string,
  verified: VerifiedFirebaseToken,
  projectId: string,
  databaseId: string,
): Promise<CallerAccountProfile> {
  const isBootstrappedAdmin = verified.emailVerified && verified.email === BOOTSTRAPPED_ADMIN_EMAIL;
  const encodedUid = encodeURIComponent(verified.uid);
  const userUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/users/${encodedUid}`;

  const resp = await fetch(userUrl, {
    headers: { Authorization: `Bearer ${idToken}` },
  });

  if (resp.status === 404) {
    // Also check if caller exists in /admins/{uid}
    const adminCheck = isBootstrappedAdmin
      ? true
      : await checkCallerAdminDoc(idToken, verified.uid, projectId, databaseId);
    return {
      uid: verified.uid,
      email: verified.email,
      role: adminCheck ? 'admin' : 'unassigned',
      suspended: false,
      isAdmin: adminCheck,
      exists: false,
    };
  }

  if (!resp.ok) {
    throw new Error(`Unable to verify caller account profile (status ${resp.status}).`);
  }

  const docJson = (await resp.json()) as {
    fields?: Record<string, { stringValue?: string; booleanValue?: boolean }>;
  };
  const fields = docJson.fields || {};
  const rawRole = fields.role?.stringValue || 'unassigned';
  const suspended = fields.suspended?.booleanValue === true;

  const isAdminDoc =
    isBootstrappedAdmin ||
    (await checkCallerAdminDoc(idToken, verified.uid, projectId, databaseId));

  const role: CallerAccountProfile['role'] = isAdminDoc
    ? 'admin'
    : rawRole === 'employer' || rawRole === 'worker' || rawRole === 'admin'
      ? rawRole === 'admin'
        ? 'unassigned' // Never trust users/{uid}.role == 'admin' without /admins/{uid} or bootstrapped email
        : rawRole
      : 'unassigned';

  return {
    uid: verified.uid,
    email: verified.email,
    role,
    suspended,
    isAdmin: isAdminDoc,
    exists: true,
  };
}

async function checkCallerAdminDoc(
  idToken: string,
  uid: string,
  projectId: string,
  databaseId: string,
): Promise<boolean> {
  try {
    const adminUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/admins/${encodeURIComponent(uid)}`;
    const resp = await fetch(adminUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    return resp.status === 200;
  } catch {
    return false;
  }
}

export function authorizeUploadRequest(
  kind: 'cv' | 'photo' | 'supporting',
  profile: CallerAccountProfile,
): { allowed: boolean; status: number; reason?: string } {
  if (profile.suspended && !profile.isAdmin) {
    return {
      allowed: false,
      status: 403,
      reason: 'Suspended accounts cannot upload files.',
    };
  }
  if (kind === 'supporting') {
    if (!profile.isAdmin && profile.role !== 'employer') {
      return {
        allowed: false,
        status: 403,
        reason: 'Only employers or administrators can upload replacement supporting documents.',
      };
    }
  }
  // cv and photo are allowed for any verified, non-suspended signed-in applicant/worker/employer/admin
  return { allowed: true, status: 200 };
}

export function authorizeFileRead(
  meta: UploadMetadataRecord | undefined,
  profile: CallerAccountProfile,
): { allowed: boolean; status: number; reason?: string } {
  if (!meta) {
    return { allowed: false, status: 404, reason: 'Document metadata not found.' };
  }
  if (profile.isAdmin || meta.ownerUid === profile.uid) {
    return { allowed: true, status: 200 };
  }
  return {
    allowed: false,
    status: 403,
    reason: 'You are not authorized to access this private document.',
  };
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed as T;
  } catch {
    return fallback;
  }
}

/**
 * Restart-safe persistent idempotency ledger backed by atomic JSON writes.
 */
export class PersistentIdempotencyStore {
  private readonly filePath: string;
  private entries: Map<string, IdempotencyEntry>;

  constructor(filePath: string) {
    this.filePath = path.resolve(filePath);
    const raw = readJsonSafe<Record<string, IdempotencyEntry>>(this.filePath, {});
    this.entries = new Map(Object.entries(raw));
  }

  get(key: string): IdempotencyEntry | undefined {
    return this.entries.get(key);
  }

  set(key: string, entry: IdempotencyEntry): void {
    this.entries.set(key, entry);
    writeJsonAtomic(this.filePath, Object.fromEntries(this.entries.entries()));
  }

  size(): number {
    return this.entries.size;
  }
}

/**
 * Tracks private uploaded file ownership for authorization checks.
 */
export class UploadMetadataStore {
  private readonly filePath: string;
  private entries: Map<string, UploadMetadataRecord>;

  constructor(filePath: string) {
    this.filePath = path.resolve(filePath);
    const raw = readJsonSafe<Record<string, UploadMetadataRecord>>(this.filePath, {});
    this.entries = new Map(Object.entries(raw));
  }

  get(fileId: string): UploadMetadataRecord | undefined {
    return this.entries.get(fileId);
  }

  set(record: UploadMetadataRecord): void {
    this.entries.set(record.fileId, record);
    writeJsonAtomic(this.filePath, Object.fromEntries(this.entries.entries()));
  }

  delete(fileId: string): void {
    if (this.entries.delete(fileId)) {
      writeJsonAtomic(this.filePath, Object.fromEntries(this.entries.entries()));
    }
  }
}

/**
 * Constant-time HMAC-SHA256 verification against exact raw request bytes.
 */
export function verifyWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!signatureHeader || !secret) return false;
  const normalized = signatureHeader.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(normalized)) return false;
  const computed = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(normalized, 'utf8');
  const b = Buffer.from(computed, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Creates a SHA-256 checksummed backup manifest of files inside sourceDir
 * and verifies restoration into a target directory without mutating production data.
 */
export function backupAndVerifyDirectory(
  sourceDir: string,
  backupDir: string,
): { filesBackedUp: number; manifestSha256: string; verifiedFiles: number; ok: boolean } {
  const src = path.resolve(sourceDir);
  const dst = path.resolve(backupDir);
  fs.mkdirSync(dst, { recursive: true });

  const checksums: Record<string, string> = {};
  if (fs.existsSync(src)) {
    const items = fs.readdirSync(src);
    for (const name of items) {
      const srcPath = path.resolve(src, name);
      if (!srcPath.startsWith(src + path.sep) || !fs.statSync(srcPath).isFile()) continue;
      const bytes = fs.readFileSync(srcPath);
      const hash = crypto.createHash('sha256').update(bytes).digest('hex');
      checksums[name] = hash;
      fs.writeFileSync(path.resolve(dst, name), bytes, { mode: 0o600 });
    }
  }

  const manifestJson = JSON.stringify({ createdAt: new Date().toISOString(), checksums }, null, 2);
  fs.writeFileSync(path.resolve(dst, 'backup-manifest.json'), manifestJson, { mode: 0o600 });
  const manifestSha256 = crypto.createHash('sha256').update(manifestJson).digest('hex');

  // Verify every backed-up file matches its SHA-256 checksum
  let verifiedFiles = 0;
  for (const [name, expected] of Object.entries(checksums)) {
    const dstPath = path.resolve(dst, name);
    if (!dstPath.startsWith(dst + path.sep) || !fs.existsSync(dstPath)) continue;
    const actual = crypto.createHash('sha256').update(fs.readFileSync(dstPath)).digest('hex');
    if (actual === expected) verifiedFiles += 1;
  }

  return {
    filesBackedUp: Object.keys(checksums).length,
    manifestSha256,
    verifiedFiles,
    ok: verifiedFiles === Object.keys(checksums).length,
  };
}
