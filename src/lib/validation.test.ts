import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAdminMetrics,
  filterPublicWorkers,
  getDisplayInitials,
  isValidSafeUrl,
  sanitizeSlug,
  splitCsvList,
  workerProfileSchema,
  inquiryFormSchema,
} from './validation';
import type { PublicWorker } from './types';

const SAMPLE_WORKERS: PublicWorker[] = [
  {
    id: 'demo-1',
    sourceProfileId: 'demo-1',
    displayName: 'Almaz T. (Demo)',
    city: 'Addis Ababa',
    subCity: 'Bole',
    profession: 'Housekeeper',
    serviceGroup: 'domestic',
    skills: ['Deep Cleaning', 'Laundry', 'Ethiopian Coffee Service'],
    experienceYears: 5,
    languages: ['Amharic', 'English'],
    availability: 'full_time',
    expectedSalary: 'By agreement',
    bio: 'Experienced household specialist.',
    employmentType: 'maraki_managed',
    verificationStatus: 'pending_review',
    isDemo: true,
  },
  {
    id: 'demo-2',
    sourceProfileId: 'demo-2',
    displayName: 'Dawit M. (Demo)',
    city: 'Addis Ababa',
    subCity: 'CMC',
    profession: 'Residential Guard',
    serviceGroup: 'security',
    skills: ['Gate Access', 'Night Patrol', 'Visitor Logs'],
    experienceYears: 7,
    languages: ['Amharic', 'Afan Oromo'],
    availability: 'shift_based',
    expectedSalary: 'By agreement',
    bio: 'Calm residential compound security professional.',
    employmentType: 'independent',
    verificationStatus: 'unverified',
    isDemo: true,
  },
];

test('filterPublicWorkers distinguishes managed vs independent workers', () => {
  const managed = filterPublicWorkers(SAMPLE_WORKERS, {
    search: '',
    serviceGroup: 'all',
    employmentType: 'maraki_managed',
    city: '',
    availability: 'all',
  });
  assert.equal(managed.length, 1);
  assert.equal(managed[0].id, 'demo-1');

  const security = filterPublicWorkers(SAMPLE_WORKERS, {
    search: 'patrol',
    serviceGroup: 'security',
    employmentType: 'all',
    city: 'Addis',
    availability: 'shift_based',
  });
  assert.equal(security.length, 1);
  assert.equal(security[0].id, 'demo-2');
});

test('isValidSafeUrl blocks javascript and data URLs', () => {
  assert.equal(isValidSafeUrl('javascript:alert(1)'), false);
  assert.equal(isValidSafeUrl('data:text/html,<script>'), false);
  assert.equal(isValidSafeUrl('http://insecure.example.com/a.jpg'), false);
  assert.equal(isValidSafeUrl('https://example.com/photo.jpg'), true);
  assert.equal(isValidSafeUrl('/src/assets/images/hero.jpg'), true);
  assert.equal(isValidSafeUrl(''), true);
});

test('splitCsvList trims, skips empties, and enforces max count', () => {
  assert.deepEqual(splitCsvList('Amharic,  English , , Tigrinya', 2), ['Amharic', 'English']);
});

test('workerProfileSchema validates required fields and rejects short bio', () => {
  const valid = workerProfileSchema.safeParse({
    fullName: 'Selam Bekele',
    photoUrl: '',
    phone: '+251 900 000 000',
    city: 'Addis Ababa',
    subCity: 'Yeka',
    profession: 'Nanny',
    serviceGroup: 'domestic',
    skills: ['Childcare', 'Meal prep'],
    experienceYears: 4,
    languages: ['Amharic'],
    availability: 'live_in',
    expectedSalary: 'Negotiable',
    bio: 'Reliable caregiver with four years of family experience.',
    employmentType: 'independent',
  });
  assert.equal(valid.success, true);

  const invalid = workerProfileSchema.safeParse({
    fullName: 'S',
    phone: '123',
    city: 'A',
    subCity: '',
    profession: 'N',
    serviceGroup: 'domestic',
    skills: [],
    experienceYears: -1,
    languages: [],
    availability: 'live_in',
    expectedSalary: '',
    bio: 'Short',
    employmentType: 'independent',
  });
  assert.equal(invalid.success, false);
});

test('inquiryFormSchema accepts valid inquiry and rejects short message', () => {
  assert.equal(
    inquiryFormSchema.safeParse({
      inquiryType: 'hire',
      fullName: 'Meron Hailu',
      phone: '+251911000000',
      email: 'meron@example.com',
      serviceCategory: 'Housekeepers',
      employmentPreference: 'maraki_managed',
      location: 'Bole',
      message: 'Looking for a full-time housekeeper starting next month.',
    }).success,
    true,
  );
  assert.equal(
    inquiryFormSchema.safeParse({
      inquiryType: 'contact',
      fullName: 'M',
      phone: '123',
      employmentPreference: 'either',
      message: 'Hi',
    }).success,
    false,
  );
});

test('computeAdminMetrics counts pending approvals and open inquiries accurately', () => {
  const metrics = computeAdminMetrics({
    userCount: 12,
    workerProfiles: [
      { approvalStatus: 'pending' },
      { approvalStatus: 'pending' },
      { approvalStatus: 'approved' },
      { approvalStatus: 'rejected' },
    ],
    applications: [{ status: 'pending' }, { status: 'hired' }],
    inquiries: [{ status: 'new' }, { status: 'in_progress' }, { status: 'resolved' }],
  });
  assert.equal(metrics.totalUsers, 12);
  assert.equal(metrics.pendingWorkerApprovals, 2);
  assert.equal(metrics.approvedWorkers, 1);
  assert.equal(metrics.pendingApplications, 1);
  assert.equal(metrics.openInquiries, 2);
});

test('getDisplayInitials and sanitizeSlug behave deterministically', () => {
  assert.equal(getDisplayInitials('Hanna Alemayehu'), 'HA');
  assert.equal(sanitizeSlug('Residential Guards & Gate Security!'), 'residential-guards-gate-security');
});
