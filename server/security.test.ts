import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  PersistentIdempotencyStore,
  UploadMetadataStore,
  authorizeFileRead,
  authorizeUploadRequest,
  backupAndVerifyDirectory,
  extractBearerToken,
  verifyFirebaseIdTokenWithCerts,
  verifyWebhookSignature,
  type CallerAccountProfile,
} from './security.ts';

function b64url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
const certs = { 'test-kid-1': publicPem };
const projectId = 'maraki-test-project';

function signJwt(
  payloadOverrides: Record<string, unknown> = {},
  headerOverrides: Record<string, unknown> = {},
): string {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', kid: 'test-kid-1', typ: 'JWT', ...headerOverrides };
  const payload = {
    aud: projectId,
    iss: `https://securetoken.google.com/${projectId}`,
    sub: 'uid-employer-01',
    email: 'employer@example.com',
    email_verified: true,
    iat: now - 10,
    auth_time: now - 10,
    exp: now + 3600,
    firebase: { sign_in_provider: 'google.com' },
    ...payloadOverrides,
  };
  const h = b64url(JSON.stringify(header));
  const p = b64url(JSON.stringify(payload));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${h}.${p}`);
  signer.end();
  const sig = b64url(signer.sign(privateKey));
  return `${h}.${p}.${sig}`;
}

test('extractBearerToken validates Bearer format strictly', () => {
  assert.equal(extractBearerToken(undefined), null);
  assert.equal(extractBearerToken('Basic abc123'), null);
  assert.equal(extractBearerToken('Bearer short'), null);
  const sample = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig1234567890';
  assert.equal(extractBearerToken(`Bearer ${sample}`), sample);
});

test('verifyFirebaseIdTokenWithCerts accepts valid RS256 token and rejects forged/invalid claims', () => {
  const valid = signJwt();
  const decoded = verifyFirebaseIdTokenWithCerts(valid, certs, projectId);
  assert.equal(decoded.uid, 'uid-employer-01');
  assert.equal(decoded.email, 'employer@example.com');
  assert.equal(decoded.emailVerified, true);

  // Tampered payload fails signature check
  const parts = valid.split('.');
  const forgedPayload = b64url(JSON.stringify({ sub: 'admin-uid', aud: projectId, iss: `https://securetoken.google.com/${projectId}`, email_verified: true, exp: 9999999999, iat: 1, auth_time: 1 }));
  assert.throws(() => verifyFirebaseIdTokenWithCerts(`${parts[0]}.${forgedPayload}.${parts[2]}`, certs, projectId), /signature/i);

  // Wrong audience, issuer, expired, unverified email, HS256 alg
  assert.throws(() => verifyFirebaseIdTokenWithCerts(signJwt({ aud: 'other-project' }), certs, projectId), /audience/i);
  assert.throws(() => verifyFirebaseIdTokenWithCerts(signJwt({ iss: 'https://evil.example.com' }), certs, projectId), /issuer/i);
  assert.throws(() => verifyFirebaseIdTokenWithCerts(signJwt({ exp: Math.floor(Date.now() / 1000) - 5 }), certs, projectId), /expired/i);
  assert.throws(() => verifyFirebaseIdTokenWithCerts(signJwt({ email_verified: false }), certs, projectId), /verified/i);
  assert.throws(() => verifyFirebaseIdTokenWithCerts(signJwt({}, { alg: 'HS256' }), certs, projectId), /algorithm/i);
  assert.throws(() => verifyFirebaseIdTokenWithCerts(signJwt({}, { kid: 'unknown-kid' }), certs, projectId), /not found/i);
});

test('authorizeUploadRequest and authorizeFileRead enforce roles, suspension, and ownership', () => {
  const employer: CallerAccountProfile = { uid: 'emp-1', email: 'e@x.com', role: 'employer', suspended: false, isAdmin: false, exists: true };
  const worker: CallerAccountProfile = { uid: 'wrk-1', email: 'w@x.com', role: 'worker', suspended: false, isAdmin: false, exists: true };
  const suspended: CallerAccountProfile = { uid: 'sus-1', email: 's@x.com', role: 'employer', suspended: true, isAdmin: false, exists: true };
  const admin: CallerAccountProfile = { uid: 'adm-1', email: 'a@x.com', role: 'admin', suspended: false, isAdmin: true, exists: true };

  // Upload authorization
  assert.equal(authorizeUploadRequest('supporting', employer).allowed, true);
  assert.equal(authorizeUploadRequest('supporting', admin).allowed, true);
  assert.equal(authorizeUploadRequest('supporting', worker).allowed, false);
  assert.equal(authorizeUploadRequest('supporting', suspended).allowed, false);
  assert.equal(authorizeUploadRequest('cv', worker).allowed, true);
  assert.equal(authorizeUploadRequest('photo', worker).allowed, true);
  assert.equal(authorizeUploadRequest('cv', suspended).allowed, false);

  // File ownership authorization
  const meta = {
    fileId: '11111111-1111-1111-1111-111111111111.pdf',
    ownerUid: 'wrk-1',
    ownerEmail: 'w@x.com',
    role: 'worker' as const,
    kind: 'cv' as const,
    fileName: 'cv.pdf',
    mimeType: 'application/pdf',
    size: 1024,
    uploadedAt: new Date().toISOString(),
  };
  assert.equal(authorizeFileRead(meta, worker).allowed, true);
  assert.equal(authorizeFileRead(meta, admin).allowed, true);
  assert.equal(authorizeFileRead(meta, employer).allowed, false);
  assert.equal(authorizeFileRead(undefined, admin).status, 404);
});

test('PersistentIdempotencyStore prevents duplicate keys across simulated server restarts', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'maraki-idem-'));
  try {
    const ledgerPath = path.join(tmpDir, 'idem.json');
    const store1 = new PersistentIdempotencyStore(ledgerPath);
    store1.set('key-123', {
      referenceCode: 'MRK-TX-AAA111',
      ownerUid: 'emp-1',
      provider: 'sandbox',
      paymentModel: 'maraki_collected',
      grossAmountEtb: 10000,
      mode: 'sandbox',
      createdAt: '2026-12-26T00:00:00.000Z',
    });

    // Simulate process restart by constructing a brand-new instance pointing at the same file
    const store2 = new PersistentIdempotencyStore(ledgerPath);
    const hit = store2.get('key-123');
    assert.ok(hit);
    assert.equal(hit.referenceCode, 'MRK-TX-AAA111');
    assert.equal(hit.ownerUid, 'emp-1');

    // Ownership metadata store also persists across restart
    const metaPath = path.join(tmpDir, 'meta.json');
    const m1 = new UploadMetadataStore(metaPath);
    m1.set({
      fileId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.pdf',
      ownerUid: 'wrk-1',
      ownerEmail: 'w@x.com',
      role: 'worker',
      kind: 'cv',
      fileName: 'resume.pdf',
      mimeType: 'application/pdf',
      size: 2048,
      uploadedAt: '2026-12-26T00:00:00.000Z',
    });
    const m2 = new UploadMetadataStore(metaPath);
    assert.equal(m2.get('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.pdf')?.ownerUid, 'wrk-1');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('verifyWebhookSignature checks exact raw bytes with constant-time HMAC-SHA256', () => {
  const secret = 'test-webhook-secret-xyz';
  const rawBody = Buffer.from('{"amount": 5000,   "ref": "ABC"}', 'utf8');
  const goodSig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  assert.equal(verifyWebhookSignature(rawBody, goodSig, secret), true);
  // Reformatted JSON must NOT validate against raw-byte signature
  const reformatted = Buffer.from(JSON.stringify(JSON.parse(rawBody.toString('utf8'))), 'utf8');
  assert.equal(verifyWebhookSignature(reformatted, goodSig, secret), false);
  assert.equal(verifyWebhookSignature(rawBody, 'bad-sig', secret), false);
  assert.equal(verifyWebhookSignature(rawBody, undefined, secret), false);
  assert.equal(verifyWebhookSignature(rawBody, goodSig, ''), false);
});

test('backupAndVerifyDirectory creates checksummed backup and verifies restoration without mutating source', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'maraki-backup-'));
  try {
    const src = path.join(tmpRoot, 'source');
    const dst = path.join(tmpRoot, 'backup');
    fs.mkdirSync(src, { recursive: true });
    fs.writeFileSync(path.join(src, '.payment-idempotency.json'), '{"tx1":{"referenceCode":"MRK-1"}}');
    fs.writeFileSync(path.join(src, '.upload-metadata.json'), '{"f1":{"ownerUid":"u1"}}');

    const result = backupAndVerifyDirectory(src, dst);
    assert.equal(result.ok, true);
    assert.equal(result.filesBackedUp, 2);
    assert.equal(result.verifiedFiles, 2);
    assert.equal(result.manifestSha256.length, 64);
    assert.equal(fs.existsSync(path.join(dst, 'backup-manifest.json')), true);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
