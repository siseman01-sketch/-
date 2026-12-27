import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterAndSortMarketplace,
  hiringRequestSchema,
  interviewSchema,
  matchWorkersRuleBased,
  reportProfileSchema,
} from './matching';
import type { PublicWorker } from './types';

const WORKERS: PublicWorker[] = [
  {
    id: 'w1',
    sourceProfileId: 'w1',
    displayName: 'Almaz T.',
    city: 'Addis Ababa',
    subCity: 'Bole',
    profession: 'Housekeeper',
    serviceGroup: 'domestic',
    skills: ['Deep Cleaning', 'Laundry', 'Cooking'],
    experienceYears: 6,
    languages: ['Amharic', 'English'],
    availability: 'full_time',
    expectedSalary: '6,000–8,000 ETB',
    expectedSalaryMin: 6000,
    expectedSalaryMax: 8000,
    bio: 'Reliable full-time housekeeper.',
    employmentType: 'maraki_managed',
    verificationStatus: 'verified',
    isDemo: false,
  },
  {
    id: 'w2',
    sourceProfileId: 'w2',
    displayName: 'Dawit M.',
    city: 'Addis Ababa',
    subCity: 'CMC',
    profession: 'Residential Guard',
    serviceGroup: 'security',
    skills: ['Gate Access', 'Night Patrol'],
    experienceYears: 4,
    languages: ['Amharic', 'Afan Oromo'],
    availability: 'shift_based',
    expectedSalary: '5,000–7,000 ETB',
    expectedSalaryMin: 5000,
    expectedSalaryMax: 7000,
    bio: 'Vigilant residential guard.',
    employmentType: 'independent',
    verificationStatus: 'unverified',
    isDemo: false,
  },
];

test('matchWorkersRuleBased ranks exact category, skill, location, and budget matches first', () => {
  const results = matchWorkersRuleBased(WORKERS, {
    category: 'Housekeeper',
    requiredSkills: ['Laundry', 'Cleaning'],
    city: 'Bole',
    availability: 'full_time',
    minExperience: 5,
    employmentType: 'maraki_managed',
    maxSalaryEtb: 9000,
  });
  assert.equal(results[0].worker.id, 'w1');
  assert.equal(results[0].score, 100);
  assert.ok(results[0].reasons.length >= 4);
  assert.ok(results[1].score < results[0].score);
});

test('filterAndSortMarketplace filters by language, verification, and sorts cleanly', () => {
  const verifiedOnly = filterAndSortMarketplace(WORKERS, {
    search: '',
    serviceGroup: 'all',
    employmentType: 'all',
    city: '',
    availability: 'all',
    verificationOnly: true,
  });
  assert.equal(verifiedOnly.length, 1);
  assert.equal(verifiedOnly[0].id, 'w1');

  const oromoSpeakers = filterAndSortMarketplace(WORKERS, {
    search: '',
    serviceGroup: 'all',
    employmentType: 'all',
    city: '',
    availability: 'all',
    language: 'Afan Oromo',
  });
  assert.equal(oromoSpeakers.length, 1);
  assert.equal(oromoSpeakers[0].id, 'w2');

  const byExpAsc = filterAndSortMarketplace(WORKERS, {
    search: '',
    serviceGroup: 'all',
    employmentType: 'all',
    city: '',
    availability: 'all',
    sortBy: 'experience_asc',
  });
  assert.equal(byExpAsc[0].id, 'w2');
});

test('Phase 2 schemas validate hiring requests, interviews, and profile reports', () => {
  assert.equal(
    hiringRequestSchema.safeParse({
      employerName: 'Bethlehem K.',
      serviceCategory: 'Nannies',
      workerType: 'maraki_managed',
      workLocation: 'Bole, Addis Ababa',
      jobDescription: 'Seeking a caring daytime nanny for two school-age children.',
      startDate: '2027-01-15',
      salaryRange: '6,000–9,000 ETB',
      workSchedule: 'full_time',
      accommodation: 'Live-out',
    }).success,
    true,
  );
  assert.equal(
    interviewSchema.safeParse({
      scheduledDate: '2027-01-10',
      scheduledTime: '14:30',
      method: 'online',
      locationOrLink: 'Phone/video link sent after confirmation',
      notes: '30-minute introductory interview.',
    }).success,
    true,
  );
  assert.equal(
    reportProfileSchema.safeParse({
      reason: 'Inaccurate listing',
      details: 'Short',
    }).success,
    false,
  );
});
