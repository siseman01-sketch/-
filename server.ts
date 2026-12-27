import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  PersistentIdempotencyStore,
  UploadMetadataStore,
  authorizeFileRead,
  authorizeUploadRequest,
  extractBearerToken,
  fetchCallerAccountProfile,
  verifyFirebaseIdToken,
  verifyWebhookSignature,
  type CallerAccountProfile,
} from './server/security';
import {
  enhanceMatchSummariesWithGemini,
  generateMarketingDraftWithGemini,
  getAutomationIntegrationStatuses,
  publishToSocialPlatform,
  verifyMetaWebhookSignature,
} from './server/automation';
import { generateMarketingDraftFallback, scoreWorkersAdvanced } from './src/lib/phase4Logic';
import type { PublicWorker } from './src/lib/types';


dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load public Firebase project/database IDs (never secrets)
const firebaseAppletConfig = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8'),
) as { projectId?: string; firestoreDatabaseId?: string };
const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || firebaseAppletConfig.projectId || '';
const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID || firebaseAppletConfig.firestoreDatabaseId || '(default)';

// Private upload directory (never served via express.static)
const UPLOAD_ROOT = path.resolve(__dirname, 'uploads', 'private');
fs.mkdirSync(UPLOAD_ROOT, { recursive: true });

// Restart-safe persistent stores outside static directories
const idempotencyStore = new PersistentIdempotencyStore(
  path.join(UPLOAD_ROOT, '.payment-idempotency.json'),
);
const uploadMetadataStore = new UploadMetadataStore(
  path.join(UPLOAD_ROOT, '.upload-metadata.json'),
);

interface AuthedRequest extends Request {
  authProfile?: CallerAccountProfile;
  rawBody?: Buffer;
}

async function requireAuthenticatedUser(
  req: AuthedRequest,
  res: Response,
  next: () => void,
): Promise<void> {
  const token = extractBearerToken(req.header('authorization'));
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in and retry.' });
    return;
  }
  try {
    const verified = await verifyFirebaseIdToken(token, FIREBASE_PROJECT_ID);
    const profile = await fetchCallerAccountProfile(
      token,
      verified,
      FIREBASE_PROJECT_ID,
      FIRESTORE_DATABASE_ID,
    );
    req.authProfile = profile;
    next();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid authentication token.';
    res.status(401).json({ error: message });
  }
}

const ALLOWED_MIME_TYPES = new Map<string, string>([
  ['application/pdf', '.pdf'],
  ['application/msword', '.doc'],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.docx'],
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

const CV_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const PHOTO_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_ROOT);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_TYPES.get(file.mimetype);
    if (!ext) {
      cb(new Error('Unsupported file type'), '');
      return;
    }
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const kind = String(req.query.kind || 'cv');
    const allowed =
      kind === 'photo'
        ? PHOTO_MIME_TYPES
        : kind === 'supporting'
          ? new Set([...CV_MIME_TYPES, ...PHOTO_MIME_TYPES])
          : CV_MIME_TYPES;
    if (!allowed.has(file.mimetype)) {
      cb(
        new Error(
          kind === 'photo'
            ? 'Photo must be JPEG, PNG, or WebP.'
            : kind === 'supporting'
              ? 'Supporting document must be PDF, DOC, DOCX, JPEG, PNG, or WebP.'
              : 'CV must be PDF, DOC, or DOCX.',
        ),
      );
      return;
    }
    cb(null, true);
  },
});

function hasValidMagicBytes(filePath: string, mimeType: string): boolean {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, buf, 0, 12, 0);
    fs.closeSync(fd);
    if (bytesRead < 4) return false;
    if (mimeType === 'application/pdf') {
      return buf.subarray(0, 4).toString('ascii') === '%PDF';
    }
    if (mimeType === 'image/jpeg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (mimeType === 'image/png') {
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (mimeType === 'image/webp') {
      return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
    }
    if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      return buf[0] === 0x50 && buf[1] === 0x4b; // ZIP/OOXML
    }
    if (mimeType === 'application/msword') {
      return buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0; // OLE2
    }
    return false;
  } catch {
    return false;
  }
}

// (Idempotency is now backed by PersistentIdempotencyStore for durability across server restarts.)

const paymentCalcSchema = z.object({
  grossAmountEtb: z.number().positive().max(50_000_000),
  paymentModel: z.enum(['maraki_collected', 'direct_worker']),
  feeType: z.enum(['percentage', 'fixed']),
  feeValue: z.number().min(0).max(1_000_000),
});

const paymentInitiateSchema = z.object({
  idempotencyKey: z.string().min(4).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  paymentModel: z.enum(['maraki_collected', 'direct_worker']),
  provider: z.enum(['telebirr', 'cbe_birr', 'bank_transfer', 'manual_cash', 'sandbox']),
  grossAmountEtb: z.number().positive().max(50_000_000),
  providerReference: z.string().max(120).optional(),
});

// Simple per-IP in-memory rate limit for public inquiry/upload routes
const rateBucket = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBucket.get(ip);
  if (!entry || entry.resetAt <= now) {
    rateBucket.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

const inquirySchema = z.object({
  inquiryType: z.enum(['hire', 'contact', 'service', 'training']),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(30).regex(/^[+0-9\s\-()]+$/),
  email: z.string().trim().email().max(200).optional().or(z.literal('')),
  serviceCategory: z.string().trim().max(100).optional().or(z.literal('')),
  employmentPreference: z.enum(['maraki_managed', 'independent', 'either']),
  location: z.string().trim().max(120).optional().or(z.literal('')),
  message: z.string().trim().min(10).max(1500),
  website: z.string().max(0).optional().or(z.literal('')), // Honeypot
});

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    express.json({
      limit: '256kb',
      verify: (req, _res, buf) => {
        (req as AuthedRequest).rawBody = Buffer.from(buf);
      },
    }),
  );

  // Baseline security headers (iframe-friendly for AI Studio preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'maraki-phase-4' });
  });

  // Honest payment provider availability (never exposes secrets, never fakes live status)
  app.get('/api/payments/providers', (_req, res) => {
    const telebirrMissing = ['TELEBIRR_APP_ID', 'TELEBIRR_APP_KEY', 'TELEBIRR_MERCHANT_CODE'].filter(
      (k) => !process.env[k],
    );
    const cbeMissing = ['CBE_BIRR_MERCHANT_ID', 'CBE_BIRR_API_KEY'].filter((k) => !process.env[k]);

    res.json({
      currency: 'ETB',
      providers: [
        {
          id: 'sandbox',
          label: 'Sandbox Simulation',
          configured: true,
          mode: 'sandbox',
          missingEnvVars: [],
          note: 'Clearly labelled test workflow. No real funds are charged or transferred.',
        },
        {
          id: 'bank_transfer',
          label: 'Bank Transfer (Manual Reference)',
          configured: true,
          mode: 'manual_only',
          missingEnvVars: [],
          note: 'Submit bank slip reference for administrator review and verification.',
        },
        {
          id: 'manual_cash',
          label: 'Cash / In-Office Receipt',
          configured: true,
          mode: 'manual_only',
          missingEnvVars: [],
          note: 'Recorded manually with receipt number; verified by an administrator.',
        },
        {
          id: 'telebirr',
          label: 'Telebirr Merchant API',
          configured: telebirrMissing.length === 0,
          mode: telebirrMissing.length === 0 ? 'live' : 'manual_only',
          missingEnvVars: telebirrMissing,
          note:
            telebirrMissing.length === 0
              ? 'Server merchant credentials detected.'
              : 'Merchant credentials not configured. Available only as manual reference capture.',
        },
        {
          id: 'cbe_birr',
          label: 'CBE Birr Merchant API',
          configured: cbeMissing.length === 0,
          mode: cbeMissing.length === 0 ? 'live' : 'manual_only',
          missingEnvVars: cbeMissing,
          note:
            cbeMissing.length === 0
              ? 'Server merchant credentials detected.'
              : 'Merchant credentials not configured. Available only as manual reference capture.',
        },
      ],
    });
  });

  // Server-side transparent ETB payment breakdown calculator
  app.post('/api/payments/calculate', (req, res) => {
    const parsed = paymentCalcSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid calculation parameters.' });
      return;
    }
    const { grossAmountEtb, paymentModel, feeType, feeValue } = parsed.data;
    const safeFee = feeType === 'percentage' ? Math.min(50, feeValue) : feeValue;
    const rawFee = feeType === 'percentage' ? (grossAmountEtb * safeFee) / 100 : safeFee;
    const feeEtb = Math.min(grossAmountEtb, Math.round((rawFee + Number.EPSILON) * 100) / 100);
    res.json({
      currency: 'ETB',
      paymentModel,
      grossAmountEtb,
      marakiFeeEtb: paymentModel === 'maraki_collected' ? feeEtb : 0,
      platformCommissionEtb: paymentModel === 'direct_worker' ? feeEtb : 0,
      workerPayableEtb:
        paymentModel === 'maraki_collected'
          ? Math.round((grossAmountEtb - feeEtb + Number.EPSILON) * 100) / 100
          : grossAmountEtb,
    });
  });

  // Authenticated, restart-safe idempotent payment initiation guard
  app.post('/api/payments/initiate', requireAuthenticatedUser, (req: AuthedRequest, res) => {
    const profile = req.authProfile!;
    if (profile.suspended && !profile.isAdmin) {
      res.status(403).json({ error: 'Suspended accounts cannot initiate payments.' });
      return;
    }
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`pay:${profile.uid}:${clientIp}`, 20, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many payment attempts. Please wait and retry.' });
      return;
    }
    const parsed = paymentInitiateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payment payload.' });
      return;
    }
    const { idempotencyKey, provider, paymentModel, grossAmountEtb } = parsed.data;
    const cached = idempotencyStore.get(idempotencyKey);
    if (cached) {
      // Never disclose another user's payment reference details
      if (cached.ownerUid !== profile.uid && !profile.isAdmin) {
        res.status(409).json({
          duplicate: true,
          error: 'Duplicate payment idempotency key blocked.',
        });
        return;
      }
      res.status(409).json({
        duplicate: true,
        error: 'Duplicate payment reference blocked.',
        referenceCode: cached.referenceCode,
        createdAt: cached.createdAt,
      });
      return;
    }

    const telebirrLive =
      Boolean(process.env.TELEBIRR_APP_ID) &&
      Boolean(process.env.TELEBIRR_APP_KEY) &&
      Boolean(process.env.TELEBIRR_MERCHANT_CODE);
    const cbeLive =
      Boolean(process.env.CBE_BIRR_MERCHANT_ID) && Boolean(process.env.CBE_BIRR_API_KEY);

    let mode: 'sandbox' | 'manual_evidence' | 'live' = 'manual_evidence';
    if (provider === 'sandbox') {
      mode = 'sandbox';
    } else if (provider === 'telebirr' && telebirrLive) {
      mode = 'live';
    } else if (provider === 'cbe_birr' && cbeLive) {
      mode = 'live';
    }

    const referenceCode = `MRK-TX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const createdAt = new Date().toISOString();
    idempotencyStore.set(idempotencyKey, {
      referenceCode,
      ownerUid: profile.uid,
      provider,
      paymentModel,
      grossAmountEtb,
      mode,
      createdAt,
    });
    res.status(201).json({ referenceCode, mode, liveChargeExecuted: false, createdAt });
  });

  // Raw-body HMAC-SHA256 signature-verified payment callback endpoint scaffold
  app.post('/api/payments/webhook/:provider', (req: AuthedRequest, res) => {
    const provider = String(req.params.provider || '').toLowerCase();
    if (provider !== 'telebirr' && provider !== 'cbe_birr') {
      res.status(400).json({ error: 'Unsupported payment webhook provider.' });
      return;
    }
    const secretEnv =
      provider === 'telebirr'
        ? process.env.TELEBIRR_WEBHOOK_SECRET
        : process.env.CBE_BIRR_WEBHOOK_SECRET;
    if (!secretEnv) {
      res.status(503).json({ error: 'Provider webhook secret is not configured on this server.' });
      return;
    }
    const signature = req.header('x-maraki-signature');
    if (!signature) {
      res.status(401).json({ error: 'Missing webhook signature header.' });
      return;
    }
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body || {}), 'utf8');
    if (!verifyWebhookSignature(rawBody, signature, secretEnv)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }
    res.json({ received: true, provider, verified: true });
  });

  // Honest external notification channel configuration status
  app.get('/api/notifications/providers', (_req, res) => {
    const emailMissing = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'].filter((k) => !process.env[k]);
    const smsMissing = process.env.SMS_API_KEY ? [] : ['SMS_API_KEY'];
    const pushMissing = process.env.PUSH_SERVER_KEY ? [] : ['PUSH_SERVER_KEY'];
    res.json({
      inApp: { configured: true, label: 'In-App Notification Center' },
      email: { configured: emailMissing.length === 0, label: 'Email (SMTP)', missingEnvVars: emailMissing },
      sms: { configured: smsMissing.length === 0, label: 'SMS Gateway', missingEnvVars: smsMissing },
      push: { configured: pushMissing.length === 0, label: 'Push Notifications', missingEnvVars: pushMissing },
    });
  });

  // Authenticated & role-authorized private file upload endpoint (Firebase ID token + magic bytes + ownership tracking)
  app.post('/api/uploads', requireAuthenticatedUser, (req: AuthedRequest, res) => {
    const profile = req.authProfile!;
    const kind = String(req.query.kind || 'cv');
    if (kind !== 'cv' && kind !== 'photo' && kind !== 'supporting') {
      res.status(400).json({ error: 'Invalid upload category.' });
      return;
    }

    const authz = authorizeUploadRequest(kind, profile);
    if (!authz.allowed) {
      res.status(authz.status).json({ error: authz.reason || 'Not authorized to upload this document type.' });
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`upload:${profile.uid}:${clientIp}`, 15, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many upload attempts. Please wait and try again.' });
      return;
    }

    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'File upload failed.';
        res.status(400).json({ error: message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Please select a file to upload.' });
        return;
      }

      const safePath = path.resolve(UPLOAD_ROOT, req.file.filename);
      const maxPhotoBytes = 3 * 1024 * 1024;
      if (
        !safePath.startsWith(UPLOAD_ROOT + path.sep) ||
        !hasValidMagicBytes(safePath, req.file.mimetype)
      ) {
        if (safePath.startsWith(UPLOAD_ROOT + path.sep) && fs.existsSync(safePath)) {
          fs.unlinkSync(safePath);
        }
        res.status(400).json({ error: 'File contents do not match the declared file type.' });
        return;
      }

      if (kind === 'photo' && req.file.size > maxPhotoBytes) {
        if (fs.existsSync(safePath)) fs.unlinkSync(safePath);
        res.status(400).json({ error: 'Profile photo must be 3 MB or smaller.' });
        return;
      }

      // Sanitize original filename strictly for display metadata
      const safeOriginalName = path
        .basename(req.file.originalname)
        .replace(/[^a-zA-Z0-9._\-\s]/g, '')
        .slice(0, 120);

      // Persist strict ownership metadata for authorized retrieval & auditability
      uploadMetadataStore.set({
        fileId: req.file.filename,
        ownerUid: profile.uid,
        ownerEmail: profile.email,
        role: profile.role,
        kind,
        fileName: safeOriginalName || req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size,
        uploadedAt: new Date().toISOString(),
      });

      res.status(201).json({
        fileId: req.file.filename,
        fileName: safeOriginalName || req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size,
        ownerUid: profile.uid,
      });
    });
  });

  // Private document retrieval: strictly authenticated owner or verified admin only
  app.get('/api/uploads/:fileId', requireAuthenticatedUser, (req: AuthedRequest, res) => {
    const fileId = String(req.params.fileId || '');
    if (!/^[a-f0-9\-]+\.(pdf|doc|docx|jpg|png|webp)$/.test(fileId)) {
      res.status(400).json({ error: 'Invalid file reference.' });
      return;
    }
    const profile = req.authProfile!;
    const meta = uploadMetadataStore.get(fileId);
    const authz = authorizeFileRead(meta, profile);
    if (!authz.allowed || !meta) {
      res.status(authz.status).json({ error: authz.reason || 'Access denied.' });
      return;
    }
    const safePath = path.resolve(UPLOAD_ROOT, fileId);
    if (!safePath.startsWith(UPLOAD_ROOT + path.sep) || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${meta.fileName.replace(/["\\]/g, '_')}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(safePath);
  });

  // Server-side validated inquiry intake (protects guest submissions without weakening Firestore rules)
  app.post('/api/inquiries', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`inquiry:${clientIp}`, 10, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many requests. Please try again in a few minutes.' });
      return;
    }

    const parsed = inquirySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Please check your form details and try again.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const referenceId = `MRK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    res.status(201).json({
      referenceId,
      receivedAt: new Date().toISOString(),
      validated: true,
    });
  });

  // ---------------------------------------------------------------------------
  // Phase 4 — Growth, AI & Business Automation APIs
  // ---------------------------------------------------------------------------
  app.get('/api/automation/integrations', requireAuthenticatedUser, (req: AuthedRequest, res) => {
    const profile = req.authProfile!;
    if (!profile.isAdmin) {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    res.json({ integrations: getAutomationIntegrationStatuses() });
  });

  const aiMatchBodySchema = z.object({
    criteria: z.object({
      category: z.string().max(100).optional(),
      serviceGroup: z.enum(['all', 'domestic', 'security']).optional(),
      requiredSkills: z.array(z.string().max(60)).max(15).optional(),
      requiredTraining: z.array(z.string().max(80)).max(10).optional(),
      city: z.string().max(80).optional(),
      subCity: z.string().max(80).optional(),
      availability: z.enum(['all', 'full_time', 'part_time', 'live_in', 'shift_based']).optional(),
      minExperience: z.number().min(0).max(50).optional(),
      employmentType: z.enum(['all', 'maraki_managed', 'independent']).optional(),
      maxSalaryEtb: z.number().min(0).max(5_000_000).optional(),
      verifiedOnly: z.boolean().optional(),
      employerRequirementsText: z.string().max(400).optional(),
    }),
    candidates: z.array(z.object({
      id: z.string().min(1).max(128),
      sourceProfileId: z.string().max(128).optional(),
      displayName: z.string().min(1).max(120),
      city: z.string().min(1).max(80),
      subCity: z.string().min(1).max(80),
      profession: z.string().min(1).max(80),
      serviceGroup: z.enum(['domestic', 'security']),
      skills: z.array(z.string().max(60)).max(15),
      experienceYears: z.number().min(0).max(60),
      languages: z.array(z.string().max(40)).max(10),
      availability: z.enum(['full_time', 'part_time', 'live_in', 'shift_based']),
      expectedSalary: z.string().max(80),
      expectedSalaryMin: z.number().min(0).max(5_000_000).optional(),
      bio: z.string().max(600),
      employmentType: z.enum(['maraki_managed', 'independent']),
      verificationStatus: z.enum(['unverified', 'pending_review', 'verified']),
    })).max(50),
    useGeminiSummary: z.boolean().optional(),
  });

  app.post('/api/ai/match', requireAuthenticatedUser, async (req: AuthedRequest, res) => {
    const profile = req.authProfile!;
    if (profile.suspended && !profile.isAdmin) {
      res.status(403).json({ error: 'Suspended accounts cannot run matching.' });
      return;
    }
    if (!checkRateLimit(`aimatch:${profile.uid}`, 20, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many matching requests. Please retry shortly.' });
      return;
    }
    const parsed = aiMatchBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid matching payload.' });
      return;
    }
    const sanitized: PublicWorker[] = parsed.data.candidates.map((c) => ({
      ...c,
      sourceProfileId: c.sourceProfileId || c.id,
      isDemo: false,
    }));
    const scored = scoreWorkersAdvanced(sanitized, parsed.data.criteria);
    let aiEngine: 'rule_based' | 'gemini_enhanced' = 'rule_based';
    let aiNote = 'Scored using transparent rule-based engine (10 job-relevant criteria, zero protected attributes).';

    if (parsed.data.useGeminiSummary && scored.length > 0) {
      try {
        const summaries = await enhanceMatchSummariesWithGemini({
          criteriaSummary: JSON.stringify(parsed.data.criteria),
          topCandidates: scored.slice(0, 5).map((r) => ({
            id: r.worker.id,
            displayName: r.worker.displayName,
            profession: r.worker.profession,
            score: r.score,
            strengths: r.strengthsEn.slice(0, 3),
            gaps: r.missingRequirementsEn.slice(0, 3),
          })),
        });
        for (const r of scored) {
          if (summaries[r.worker.id]) {
            r.explanationEn = summaries[r.worker.id].explanationEn;
            r.explanationAm = summaries[r.worker.id].explanationAm;
            r.engine = 'gemini_enhanced';
          }
        }
        aiEngine = 'gemini_enhanced';
        aiNote = 'Scores computed deterministically; bilingual summaries enhanced via server-side Gemini API.';
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI summary unavailable';
        aiNote =
          msg === 'GEMINI_API_KEY_MISSING'
            ? 'GEMINI_API_KEY is not configured — showing reliable rule-based explanations.'
            : `Gemini summary unavailable (${msg.slice(0, 80)}) — showing reliable rule-based explanations.`;
      }
    }

    res.json({ engine: aiEngine, note: aiNote, matches: scored });
  });

  const marketingGenSchema = z.object({
    platform: z.enum(['facebook', 'instagram', 'tiktok', 'telegram']),
    sourceType: z.enum(['service', 'job', 'announcement', 'campaign']),
    topic: z.string().trim().min(3).max(160),
    city: z.string().trim().max(80).optional(),
  });

  app.post('/api/marketing/generate', requireAuthenticatedUser, async (req: AuthedRequest, res) => {
    const profile = req.authProfile!;
    if (!profile.isAdmin) {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    if (!checkRateLimit(`mkt:${profile.uid}`, 20, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many draft generation requests.' });
      return;
    }
    const parsed = marketingGenSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid marketing draft request.' });
      return;
    }
    const city = parsed.data.city || 'Addis Ababa';
    try {
      const draft = await generateMarketingDraftWithGemini({
        platform: parsed.data.platform,
        sourceType: parsed.data.sourceType,
        topic: parsed.data.topic,
        city,
      });
      res.json({
        generatedBy: 'gemini_ai',
        autoPublished: false,
        draft: {
          ...draft,
          platform: parsed.data.platform,
          sourceType: parsed.data.sourceType,
          status: 'draft',
          generatedBy: 'gemini_ai',
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI unavailable';
      const fallback = generateMarketingDraftFallback({
        platform: parsed.data.platform,
        sourceType: parsed.data.sourceType,
        topic: parsed.data.topic,
        city,
      });
      res.json({
        generatedBy: 'template_fallback',
        autoPublished: false,
        note:
          msg === 'GEMINI_API_KEY_MISSING'
            ? 'GEMINI_API_KEY is not configured — generated using bilingual template fallback.'
            : `Gemini draft unavailable (${msg.slice(0, 80)}) — generated using bilingual template fallback.`,
        draft: fallback,
      });
    }
  });

  const marketingPublishSchema = z.object({
    platform: z.enum(['facebook', 'instagram', 'tiktok', 'telegram']),
    captionEn: z.string().min(5).max(2000),
    captionAm: z.string().min(2).max(2000),
    hashtags: z.array(z.string().max(50)).max(20),
    adminApproved: z.literal(true),
  });

  app.post('/api/marketing/publish', requireAuthenticatedUser, async (req: AuthedRequest, res) => {
    const profile = req.authProfile!;
    if (!profile.isAdmin) {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    const parsed = marketingPublishSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Post must be explicitly approved by an administrator before publishing.' });
      return;
    }
    const result = await publishToSocialPlatform(parsed.data);
    if (result.status === 'pending_configuration') {
      res.status(503).json({
        ...result,
        note: 'Platform API credentials are not configured on the server. Draft remains unpublished (Pending Configuration).',
      });
      return;
    }
    if (result.status === 'failed') {
      res.status(502).json(result);
      return;
    }
    res.json(result);
  });

  const waSendSchema = z.object({
    recipientPhone: z.string().trim().min(7).max(25).regex(/^\+?[0-9\s\-]+$/),
    contactName: z.string().trim().min(1).max(120),
    purpose: z.enum(['inquiry_ack', 'application_received', 'interview_reminder', 'hiring_update', 'support_reply']),
    body: z.string().trim().min(2).max(1500),
  });

  app.post('/api/whatsapp/send', requireAuthenticatedUser, async (req: AuthedRequest, res) => {
    const profile = req.authProfile!;
    if (!profile.isAdmin) {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    if (!checkRateLimit(`wa:${profile.uid}`, 30, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many WhatsApp requests.' });
      return;
    }
    const parsed = waSendSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid WhatsApp message payload.' });
      return;
    }
    const waToken = process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    if (!waToken || !phoneId) {
      res.status(200).json({
        delivered: false,
        mode: 'demo_not_sent',
        deliveryStatus: 'queued_demo',
        note: 'WhatsApp Business API credentials are not configured. Logged honestly in Demo Mode (no message sent).',
      });
      return;
    }
    try {
      const normalized = parsed.data.recipientPhone.replace(/[^\d]/g, '');
      const resp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${waToken}`,
        },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: normalized,
          type: 'text',
          text: { body: parsed.data.body },
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as { messages?: Array<{ id?: string }>; error?: { message?: string } };
      if (!resp.ok || !data.messages?.[0]?.id) {
        res.status(502).json({
          delivered: false,
          mode: 'live_meta_api',
          deliveryStatus: 'failed',
          error: data.error?.message || 'Meta WhatsApp API rejected the message.',
        });
        return;
      }
      res.json({
        delivered: true,
        mode: 'live_meta_api',
        deliveryStatus: 'sent',
        providerMessageId: data.messages[0].id,
      });
    } catch {
      res.status(502).json({
        delivered: false,
        mode: 'live_meta_api',
        deliveryStatus: 'failed',
        error: 'Network error communicating with Meta WhatsApp API.',
      });
    }
  });

  // Official WhatsApp Business Platform Webhook verification & raw-body HMAC handler
  app.get('/api/whatsapp/webhook', (req, res) => {
    const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
    if (!verifyToken) {
      res.status(503).json({ error: 'WhatsApp webhook verify token is not configured.' });
      return;
    }
    const mode = String(req.query['hub.mode'] || '');
    const token = String(req.query['hub.verify_token'] || '');
    const challenge = String(req.query['hub.challenge'] || '');
    if (mode === 'subscribe' && token === verifyToken && challenge) {
      res.status(200).send(challenge);
      return;
    }
    res.status(403).json({ error: 'Webhook verification failed.' });
  });

  app.post('/api/whatsapp/webhook', (req: AuthedRequest, res) => {
    const secret = process.env.WHATSAPP_WEBHOOK_SECRET;
    if (!secret) {
      res.status(503).json({ error: 'WhatsApp webhook secret is not configured.' });
      return;
    }
    const sig = req.header('x-hub-signature-256');
    if (!sig) {
      res.status(401).json({ error: 'Missing X-Hub-Signature-256 header.' });
      return;
    }
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body || {}), 'utf8');
    if (!verifyMetaWebhookSignature(rawBody, sig, secret)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }
    res.status(200).json({ received: true, verified: true });
  });

  // Static frontend or Vite dev middleware
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Maraki Phase 4 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Maraki server:', err);
  process.exit(1);
});
