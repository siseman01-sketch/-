import { z } from 'zod';
import type {
  AvailabilityType,
  EmploymentType,
  PublicWorker,
  WorkerFilterState,
} from './types';

export interface MatchCriteria {
  category?: string;
  requiredSkills?: string[];
  city?: string;
  availability?: 'all' | AvailabilityType;
  minExperience?: number;
  employmentType?: 'all' | EmploymentType;
  maxSalaryEtb?: number;
}

export interface ScoredWorkerMatch {
  worker: PublicWorker;
  score: number;
  reasons: string[];
}

/**
 * Deterministic rule-based worker matching engine (Phase 2).
 * Intentionally transparent and decoupled so a future AI engine can replace or augment scoring.
 */
export function matchWorkersRuleBased(
  workers: PublicWorker[],
  criteria: MatchCriteria,
): ScoredWorkerMatch[] {
  const catQ = (criteria.category || '').trim().toLowerCase();
  const cityQ = (criteria.city || '').trim().toLowerCase();
  const skillSet = (criteria.requiredSkills || [])
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  return workers
    .map((worker) => {
      let score = 0;
      const reasons: string[] = [];

      // 1. Category / profession match (30 pts)
      if (!catQ) {
        score += 15;
      } else if (
        worker.profession.toLowerCase().includes(catQ) ||
        catQ.includes(worker.profession.toLowerCase()) ||
        worker.serviceGroup === catQ
      ) {
        score += 30;
        reasons.push(`Role matches ${worker.profession}`);
      }

      // 2. Skills overlap (20 pts)
      if (skillSet.length > 0) {
        const workerSkills = worker.skills.map((s) => s.toLowerCase());
        const matched = skillSet.filter((req) =>
          workerSkills.some((ws) => ws.includes(req) || req.includes(ws)),
        );
        if (matched.length > 0) {
          score += Math.round((matched.length / skillSet.length) * 20);
          reasons.push(`Skills matched: ${matched.length}/${skillSet.length}`);
        }
      } else {
        score += 10;
      }

      // 3. Location match (15 pts)
      if (!cityQ) {
        score += 8;
      } else if (
        worker.city.toLowerCase().includes(cityQ) ||
        worker.subCity.toLowerCase().includes(cityQ)
      ) {
        score += 15;
        reasons.push(`Located in ${worker.subCity}, ${worker.city}`);
      }

      // 4. Availability match (15 pts)
      if (!criteria.availability || criteria.availability === 'all') {
        score += 8;
      } else if (worker.availability === criteria.availability) {
        score += 15;
        reasons.push(`Matches ${worker.availability.replace('_', '-')} schedule`);
      }

      // 5. Experience threshold (10 pts)
      const minExp = criteria.minExperience ?? 0;
      if (worker.experienceYears >= minExp) {
        score += 10;
        if (minExp > 0) {
          reasons.push(`${worker.experienceYears} yrs meets ${minExp}+ yr target`);
        }
      }

      // 6. Employment model match (5 pts)
      if (!criteria.employmentType || criteria.employmentType === 'all') {
        score += 3;
      } else if (worker.employmentType === criteria.employmentType) {
        score += 5;
        reasons.push(
          worker.employmentType === 'maraki_managed'
            ? 'Maraki-Managed model match'
            : 'Independent Worker model match',
        );
      }

      // 7. Salary compatibility (5 pts)
      if (criteria.maxSalaryEtb && criteria.maxSalaryEtb > 0) {
        if (worker.expectedSalaryMin !== undefined && worker.expectedSalaryMin <= criteria.maxSalaryEtb) {
          score += 5;
          reasons.push(`Within budget (${criteria.maxSalaryEtb.toLocaleString()} ETB max)`);
        } else if (worker.expectedSalaryMin === undefined) {
          score += 2;
          reasons.push('Salary negotiable / confirmed on inquiry');
        }
      } else {
        score += 3;
      }

      return { worker, score: Math.min(100, score), reasons };
    })
    .sort((a, b) => b.score - a.score || b.worker.experienceYears - a.worker.experienceYears);
}

/**
 * Advanced marketplace filtering & sorting against live or demo PublicWorker records.
 */
export function filterAndSortMarketplace(
  workers: PublicWorker[],
  filters: WorkerFilterState,
): PublicWorker[] {
  const q = filters.search.trim().toLowerCase();
  const cityQ = filters.city.trim().toLowerCase();
  const langQ = (filters.language || '').trim().toLowerCase();
  const minExp = filters.minExperience ?? 0;

  const filtered = workers.filter((worker) => {
    if (filters.serviceGroup !== 'all' && worker.serviceGroup !== filters.serviceGroup) {
      return false;
    }
    if (filters.employmentType !== 'all' && worker.employmentType !== filters.employmentType) {
      return false;
    }
    if (filters.availability !== 'all' && worker.availability !== filters.availability) {
      return false;
    }
    if (filters.verificationOnly && worker.verificationStatus !== 'verified') {
      return false;
    }
    if (filters.gender && filters.gender !== 'all' && worker.gender && worker.gender !== filters.gender) {
      return false;
    }
    if (minExp > 0 && worker.experienceYears < minExp) {
      return false;
    }
    if (
      filters.maxSalary &&
      filters.maxSalary > 0 &&
      worker.expectedSalaryMin !== undefined &&
      worker.expectedSalaryMin > filters.maxSalary
    ) {
      return false;
    }
    if (
      cityQ &&
      !worker.city.toLowerCase().includes(cityQ) &&
      !worker.subCity.toLowerCase().includes(cityQ)
    ) {
      return false;
    }
    if (langQ && !worker.languages.some((l) => l.toLowerCase().includes(langQ))) {
      return false;
    }
    if (q) {
      const haystack = [
        worker.displayName,
        worker.profession,
        worker.city,
        worker.subCity,
        worker.bio,
        ...worker.skills,
        ...worker.languages,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const sortBy = filters.sortBy || 'relevance';
  return [...filtered].sort((a, b) => {
    if (sortBy === 'experience_desc') return b.experienceYears - a.experienceYears;
    if (sortBy === 'experience_asc') return a.experienceYears - b.experienceYears;
    if (sortBy === 'name_asc') return a.displayName.localeCompare(b.displayName);
    // Default relevance: verified first, then Maraki-managed, then experience
    const verA = a.verificationStatus === 'verified' ? 1 : 0;
    const verB = b.verificationStatus === 'verified' ? 1 : 0;
    if (verB !== verA) return verB - verA;
    const mA = a.employmentType === 'maraki_managed' ? 1 : 0;
    const mB = b.employmentType === 'maraki_managed' ? 1 : 0;
    if (mB !== mA) return mB - mA;
    return b.experienceYears - a.experienceYears;
  });
}

export const hiringRequestSchema = z.object({
  employerName: z.string().trim().min(2, 'Employer name is required.').max(120),
  serviceCategory: z.string().trim().min(2, 'Select a service category.').max(100),
  workerType: z.enum(['maraki_managed', 'independent']),
  workLocation: z.string().trim().min(2, 'Work location is required.').max(150),
  jobDescription: z.string().trim().min(10, 'Describe job duties (at least 10 characters).').max(1500),
  startDate: z.string().trim().max(40).optional().or(z.literal('')),
  salaryRange: z.string().trim().min(1, 'Specify expected salary range.').max(80),
  workSchedule: z.enum(['full_time', 'part_time', 'live_in', 'shift_based']),
  accommodation: z.string().trim().max(200).optional().or(z.literal('')),
  additionalRequirements: z.string().trim().max(600).optional().or(z.literal('')),
});

export const interviewSchema = z.object({
  scheduledDate: z.string().trim().min(4, 'Choose an interview date.').max(30),
  scheduledTime: z.string().trim().min(3, 'Choose an interview time.').max(20),
  method: z.enum(['in_person', 'online']),
  locationOrLink: z.string().trim().max(300).optional().or(z.literal('')),
  notes: z.string().trim().max(600).optional().or(z.literal('')),
});

export const reportProfileSchema = z.object({
  reason: z.string().trim().min(3, 'Select a reason.').max(120),
  details: z.string().trim().min(10, 'Share at least 10 characters explaining the concern.').max(1000),
});
