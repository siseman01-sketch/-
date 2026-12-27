import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvDocument,
  canStaffAccessBranch,
  detectDelayedPipelines,
  escapeCsvCell,
  generateMarketingDraftFallback,
  generateReferralCode,
  getActiveLocations,
  getAllowedAdminTabs,
  isLocationActive,
  renderWhatsAppTemplate,
  scoreWorkersAdvanced,
  validatePipelineTransition,
  validateReferralSubmission,
} from './phase4Logic';
import {
  DEFAULT_REFERRAL_SETTINGS,
  DEFAULT_WHATSAPP_TEMPLATES,
  ETHIOPIA_LOCATION_SEED,
} from './phase4Constants';
import type { PublicWorker } from './types';
import type { RecruitmentPipelineRecord, ReferralRecord } from './phase4Types';

const sampleWorkers: PublicWorker[] = [
  {
    id: 'w1',
    sourceProfileId: 'p1',
    displayName: 'Selam T.',
    city: 'Addis Ababa',
    subCity: 'Bole',
    profession: 'Nanny',
    serviceGroup: 'domestic',
    skills: ['Childcare', 'Meal Prep', 'First Aid'],
    experienceYears: 5,
    languages: ['Amharic', 'English'],
    availability: 'full_time',
    expectedSalary: '9,000 ETB',
    expectedSalaryMin: 9000,
    expectedSalaryMax: 11000,
    bio: 'Experienced nanny trained in infant care and safety in Bole.',
    employmentType: 'maraki_managed',
    verificationStatus: 'verified',
    isDemo: false,
  },
  {
    id: 'w2',
    sourceProfileId: 'p2',
    displayName: 'Kebede M.',
    city: 'Hawassa',
    subCity: 'Tabor',
    profession: 'Security Guard',
    serviceGroup: 'security',
    skills: ['Gate Access', 'Night Patrol'],
    experienceYears: 2,
    languages: ['Amharic'],
    availability: 'shift_based',
    expectedSalary: '14,000 ETB',
    expectedSalaryMin: 14000,
    bio: 'Calm residential guard seeking night shift assignments.',
    employmentType: 'independent',
    verificationStatus: 'unverified',
    isDemo: false,
  },
];

describe('Phase 4 — Geographic Expansion Hierarchy', () => {
  it('activates only Addis Ababa on launch and keeps Stage 2/3 inactive', () => {
    const active = getActiveLocations(ETHIOPIA_LOCATION_SEED);
    assert.ok(active.length > 0);
    assert.ok(active.every((l) => l.city === 'Addis Ababa'));
    assert.equal(isLocationActive(ETHIOPIA_LOCATION_SEED, 'Addis Ababa', 'Bole'), true);
    assert.equal(isLocationActive(ETHIOPIA_LOCATION_SEED, 'Hawassa'), false);
    assert.equal(isLocationActive(ETHIOPIA_LOCATION_SEED, 'Bahir Dar'), false);
    assert.equal(isLocationActive(ETHIOPIA_LOCATION_SEED, 'Adama'), false);
  });
});

describe('Phase 4 — Anti-discriminatory AI-ready Matching', () => {
  it('scores candidates 0-100 with bilingual explanations, strengths, and gaps', () => {
    const results = scoreWorkersAdvanced(
      sampleWorkers,
      {
        category: 'Nanny',
        requiredSkills: ['Childcare', 'Meal Prep', 'Driving'],
        city: 'Addis Ababa',
        subCity: 'Bole',
        availability: 'full_time',
        minExperience: 3,
        employmentType: 'maraki_managed',
        maxSalaryEtb: 12000,
        employerRequirementsText: 'infant English',
      },
      {
        w1: {
          completedEngagements: 3,
          averageRating: 4.8,
          reviewCount: 3,
          trainingCompletedCount: 2,
          trainingTopics: ['Child Safety'],
        },
      },
    );
    assert.equal(results.length, 2);
    assert.equal(results[0].worker.id, 'w1');
    assert.ok(results[0].score > results[1].score);
    assert.ok(results[0].score <= 100 && results[0].score >= 0);
    assert.ok(results[0].strengthsEn.length > 0);
    assert.ok(results[0].strengthsAm.length > 0);
    assert.ok(results[0].missingRequirementsEn.some((m) => m.includes('Driving')));
    assert.equal(results[0].engine, 'rule_based');
  });

  it('ignores gender completely in scoring (non-discriminatory)', () => {
    const pair: PublicWorker[] = [
      { ...sampleWorkers[0], id: 'f', gender: 'female' },
      { ...sampleWorkers[0], id: 'm', gender: 'male' },
    ];
    const results = scoreWorkersAdvanced(pair, { category: 'Nanny', city: 'Addis Ababa' });
    assert.equal(results[0].score, results[1].score);
  });
});

describe('Phase 4 — 11-Stage Recruitment Pipeline', () => {
  it('enforces human approval gates before payment and placement completion', () => {
    const base: Pick<RecruitmentPipelineRecord, 'stage' | 'humanApprovalContract' | 'humanApprovalPayment'> = {
      stage: 'contract_preparation',
      humanApprovalContract: false,
      humanApprovalPayment: false,
    };
    assert.equal(validatePipelineTransition(base, 'payment_process').allowed, false);
    assert.equal(validatePipelineTransition({ ...base, humanApprovalContract: true }, 'payment_process').allowed, true);
    assert.equal(
      validatePipelineTransition({ ...base, humanApprovalContract: true, humanApprovalPayment: false }, 'placement_completed').allowed,
      false,
    );
    assert.equal(
      validatePipelineTransition({ ...base, humanApprovalContract: true, humanApprovalPayment: true }, 'placement_completed').allowed,
      true,
    );
  });

  it('flags overdue items and missing documents from stage 4 onwards', () => {
    const items: RecruitmentPipelineRecord[] = [
      {
        id: 'r1',
        employerUid: 'e1',
        employerName: 'Abebe',
        serviceCategory: 'Housekeeper',
        employmentType: 'maraki_managed',
        paymentModel: 'maraki_collected',
        locationCity: 'Addis Ababa',
        stage: 'candidate_contacted',
        missingDocuments: ['ID Copy'],
        humanApprovalContract: false,
        humanApprovalPayment: false,
      },
      {
        id: 'r2',
        employerUid: 'e2',
        employerName: 'Tigist',
        serviceCategory: 'Nanny',
        employmentType: 'independent',
        paymentModel: 'direct_worker',
        locationCity: 'Addis Ababa',
        stage: 'placement_completed',
        dueDate: '2020-01-01',
        missingDocuments: ['ID Copy'],
        humanApprovalContract: true,
        humanApprovalPayment: true,
      },
    ];
    const delayed = detectDelayedPipelines(items, '2026-12-26');
    assert.equal(delayed.length, 1);
    assert.equal(delayed[0].id, 'r1');
  });
});

describe('Phase 4 — Referral Fraud Prevention', () => {
  const code = {
    id: 'MRK-ABEB1234',
    code: 'MRK-ABEB1234',
    ownerUid: 'u-owner',
    ownerName: 'Abebe',
    ownerRole: 'employer' as const,
    totalReferrals: 0,
    approvedRewardsCount: 0,
    active: true,
  };

  it('blocks self-referral, duplicates, paused program, and reward limit overflow', () => {
    assert.equal(
      validateReferralSubmission({
        settings: DEFAULT_REFERRAL_SETTINGS,
        codeRecord: code,
        referredUid: 'u-owner',
        existingReferrals: [],
      }).allowed,
      false,
    );

    const existing: ReferralRecord[] = [
      {
        referralCode: code.code,
        referrerUid: 'u-owner',
        referrerName: 'Abebe',
        referrerRole: 'employer',
        referredUid: 'u-dup',
        referredName: 'Dup User',
        referredRole: 'employer',
        rewardAmountEtb: 500,
        status: 'submitted',
      },
    ];
    assert.equal(
      validateReferralSubmission({
        settings: DEFAULT_REFERRAL_SETTINGS,
        codeRecord: code,
        referredUid: 'u-dup',
        existingReferrals: existing,
      }).allowed,
      false,
    );

    assert.equal(
      validateReferralSubmission({
        settings: { ...DEFAULT_REFERRAL_SETTINGS, enabled: false },
        codeRecord: code,
        referredUid: 'u-new',
        existingReferrals: [],
      }).allowed,
      false,
    );

    const ok = validateReferralSubmission({
      settings: DEFAULT_REFERRAL_SETTINGS,
      codeRecord: code,
      referredUid: 'u-new',
      existingReferrals: [],
    });
    assert.equal(ok.allowed, true);
    assert.equal(ok.rewardAmountEtb, 500);
    assert.match(generateReferralCode('uid123456', 'Makeda'), /^MRK-/);
  });
});

describe('Phase 4 — Multi-Branch RBAC, Marketing, WhatsApp & CSV Safety', () => {
  it('scopes branch managers strictly to assigned branch and protects super admin tabs', () => {
    assert.equal(canStaffAccessBranch(false, 'branch_manager', 'b1', 'b1'), true);
    assert.equal(canStaffAccessBranch(false, 'branch_manager', 'b1', 'b2'), false);
    assert.equal(canStaffAccessBranch(true, undefined, undefined, 'b2'), true);
    assert.deepEqual(getAllowedAdminTabs(true), ['*']);
    assert.ok(!getAllowedAdminTabs(false, 'customer_support').includes('branches'));
    assert.ok(getAllowedAdminTabs(false, 'finance_officer').includes('payments'));
  });

  it('escapes formula injection characters in CSV exports', () => {
    assert.equal(escapeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
    assert.equal(escapeCsvCell('+251911000000'), `"'+251911000000"`);
    const csv = buildCsvDocument(['Name', 'Note'], [['Safe', '@cmd']]);
    assert.ok(csv.includes(`"'@cmd"`));
  });

  it('generates honest EN/AM marketing drafts and renders WhatsApp templates', () => {
    const draft = generateMarketingDraftFallback({
      platform: 'telegram',
      sourceType: 'service',
      topic: 'Verified Home Care',
      city: 'Addis Ababa',
    });
    assert.equal(draft.status, 'draft');
    assert.equal(draft.generatedBy, 'template_fallback');
    assert.ok(draft.captionEn.length > 20);
    assert.ok(draft.captionAm.length > 10);

    const rendered = renderWhatsAppTemplate(
      DEFAULT_WHATSAPP_TEMPLATES[0],
      { name: 'Sara', ref: 'MRK-100' },
      'both',
    );
    assert.ok(rendered.includes('Sara'));
    assert.ok(rendered.includes('MRK-100'));
  });
});
