import type { PublicWorker } from './types';
import type {
  AdvancedMatchCriteria,
  AdvancedWorkerMatch,
  MarketingPostRecord,
  RecruitmentPipelineRecord,
  RecruitmentStage,
  ReferralCodeRecord,
  ReferralRecord,
  ReferralSettings,
  ServiceLocationRecord,
  SocialPlatform,
  StaffRole,
  WhatsAppTemplateRecord,
} from './phase4Types';
import { RECRUITMENT_STAGES, STAFF_ROLE_META } from './phase4Constants';

/**
 * Pure, deterministic, anti-discriminatory AI-ready worker matching engine (Phase 4).
 * Scores 0–100 across 10 job-relevant criteria ONLY.
 * Never evaluates protected personal attributes (gender, religion, ethnicity, age, marital status).
 * Provides full bilingual explanations, strengths, and missing requirements.
 */
export function scoreWorkersAdvanced(
  workers: PublicWorker[],
  criteria: AdvancedMatchCriteria,
  performanceMap: Record<string, {
    completedEngagements: number;
    averageRating?: number;
    reviewCount: number;
    trainingCompletedCount: number;
    trainingTopics: string[];
  }> = {},
): AdvancedWorkerMatch[] {
  const catQ = (criteria.category || '').trim().toLowerCase();
  const cityQ = (criteria.city || '').trim().toLowerCase();
  const subCityQ = (criteria.subCity || '').trim().toLowerCase();
  const reqSkillEntries = (criteria.requiredSkills || [])
    .map((s) => s.trim())
    .filter(Boolean)
    .map((raw) => ({ raw, lower: raw.toLowerCase() }));
  const reqTraining = (criteria.requiredTraining || []).map((t) => t.trim().toLowerCase()).filter(Boolean);
  const reqKeywords = (criteria.employerRequirementsText || '')
    .toLowerCase()
    .split(/[\s,;/.]+/)
    .filter((w) => w.length >= 3);

  return workers
    .filter((w) => {
      if (criteria.serviceGroup && criteria.serviceGroup !== 'all' && w.serviceGroup !== criteria.serviceGroup) {
        return false;
      }
      if (criteria.verifiedOnly && w.verificationStatus !== 'verified') {
        return false;
      }
      return true;
    })
    .map((worker) => {
      const perf = performanceMap[worker.id] || {
        completedEngagements: 0,
        reviewCount: 0,
        trainingCompletedCount: 0,
        trainingTopics: [],
      };

      const strengthsEn: string[] = [];
      const strengthsAm: string[] = [];
      const missingEn: string[] = [];
      const missingAm: string[] = [];

      // 1. Category & Skills (25 pts: 15 category + 10 skills)
      let categorySkills = 0;
      if (!catQ) {
        categorySkills += 8;
      } else if (
        worker.profession.toLowerCase().includes(catQ) ||
        catQ.includes(worker.profession.toLowerCase()) ||
        worker.serviceGroup === catQ
      ) {
        categorySkills += 15;
        strengthsEn.push(`Matches target role: ${worker.profession}`);
        strengthsAm.push(`የሚፈለገውን ሙያ ያሟላል፡ ${worker.profession}`);
      } else {
        missingEn.push(`Different primary role (${worker.profession} vs ${criteria.category})`);
        missingAm.push(`የተለየ ዋና ሙያ (${worker.profession})`);
      }

      if (reqSkillEntries.length > 0) {
        const lowerSkills = worker.skills.map((s) => s.toLowerCase());
        const matched = reqSkillEntries.filter((rs) =>
          lowerSkills.some((ws) => ws.includes(rs.lower) || rs.lower.includes(ws)),
        );
        const unmatched = reqSkillEntries.filter((rs) => !matched.includes(rs));
        categorySkills += Math.round((matched.length / reqSkillEntries.length) * 10);
        if (matched.length > 0) {
          strengthsEn.push(`Matched ${matched.length}/${reqSkillEntries.length} requested skills`);
          strengthsAm.push(`ከተጠየቁ ክህሎቶች ${matched.length}/${reqSkillEntries.length} ተዛምደዋል`);
        }
        if (unmatched.length > 0) {
          const labels = unmatched.slice(0, 3).map((u) => u.raw).join(', ');
          missingEn.push(`Missing listed skills: ${labels}`);
          missingAm.push(`ያልተገለጹ ክህሎቶች፡ ${labels}`);
        }
      } else {
        categorySkills += 5;
      }

      // 2. Experience (10 pts)
      let experience = 0;
      const minExp = criteria.minExperience ?? 0;
      if (minExp <= 0) {
        experience = Math.min(10, 4 + worker.experienceYears);
      } else if (worker.experienceYears >= minExp) {
        experience = 10;
        strengthsEn.push(`${worker.experienceYears} years experience meets ${minExp}+ target`);
        strengthsAm.push(`${worker.experienceYears} ዓመት ልምድ መስፈርቱን (${minExp}+) ያሟላል`);
      } else {
        experience = Math.round((worker.experienceYears / minExp) * 10);
        missingEn.push(`${worker.experienceYears} yrs experience below ${minExp}+ yr target`);
        missingAm.push(`ልምድ (${worker.experienceYears} ዓመት) ከሚፈለገው (${minExp}+) ያነሰ ነው`);
      }

      // 3. Training & qualifications (10 pts)
      let training = 0;
      if (reqTraining.length > 0) {
        const topics = perf.trainingTopics.map((t) => t.toLowerCase());
        const matchedT = reqTraining.filter((rt) => topics.some((t) => t.includes(rt)));
        training = Math.round((matchedT.length / reqTraining.length) * 10);
        if (matchedT.length > 0) {
          strengthsEn.push(`Completed ${matchedT.length}/${reqTraining.length} requested training topics`);
          strengthsAm.push(`ከተጠየቁ ስልጠናዎች ${matchedT.length}/${reqTraining.length} አጠናቋል`);
        } else {
          missingEn.push(`No matching Maraki training record for: ${reqTraining.slice(0, 2).join(', ')}`);
          missingAm.push(`ተዛማጅ የማራኪ ስልጠና መዝገብ አልተገኘም`);
        }
      } else if (perf.trainingCompletedCount > 0) {
        training = Math.min(10, 6 + perf.trainingCompletedCount * 2);
        strengthsEn.push(`Completed ${perf.trainingCompletedCount} internal training course(s)`);
        strengthsAm.push(`${perf.trainingCompletedCount} የማራኪ ስልጠና አጠናቋል`);
      } else {
        training = 3;
      }

      // 4. Geographic proximity (15 pts)
      let location = 0;
      if (!cityQ && !subCityQ) {
        location = 8;
      } else {
        const cityMatch = !cityQ || worker.city.toLowerCase().includes(cityQ);
        const subMatch = !subCityQ || worker.subCity.toLowerCase().includes(subCityQ);
        if (cityMatch && subMatch && subCityQ) {
          location = 15;
          strengthsEn.push(`Same sub-city proximity: ${worker.subCity}, ${worker.city}`);
          strengthsAm.push(`በቅርብ ክፍለ ከተማ ይገኛል፡ ${worker.subCity}, ${worker.city}`);
        } else if (cityMatch) {
          location = subCityQ ? 10 : 14;
          strengthsEn.push(`Available in ${worker.city}`);
          strengthsAm.push(`በ${worker.city} ከተማ ይገኛል`);
          if (subCityQ) {
            missingEn.push(`Different sub-city (${worker.subCity} vs ${criteria.subCity})`);
            missingAm.push(`የተለየ ክፍለ ከተማ (${worker.subCity})`);
          }
        } else {
          location = 2;
          missingEn.push(`Located in ${worker.city} (requested ${criteria.city})`);
          missingAm.push(`ያለው ከተማ ${worker.city} ነው`);
        }
      }

      // 5. Availability (10 pts)
      let availability = 0;
      if (!criteria.availability || criteria.availability === 'all') {
        availability = 6;
      } else if (worker.availability === criteria.availability) {
        availability = 10;
        strengthsEn.push(`Matches ${worker.availability.replace(/_/g, ' ')} schedule`);
        strengthsAm.push(`የ${worker.availability.replace(/_/g, ' ')} መርሐግብርን ያሟላል`);
      } else {
        availability = 2;
        missingEn.push(`Schedule is ${worker.availability.replace(/_/g, ' ')} (requested ${criteria.availability.replace(/_/g, ' ')})`);
        missingAm.push(`የሥራ ሰዓት ምርጫ አይመሳሰልም`);
      }

      // 6. Expected Salary compatibility (10 pts)
      let salary = 0;
      if (criteria.maxSalaryEtb && criteria.maxSalaryEtb > 0) {
        if (worker.expectedSalaryMin !== undefined && worker.expectedSalaryMin <= criteria.maxSalaryEtb) {
          salary = 10;
          strengthsEn.push(`Expected pay fits within ${criteria.maxSalaryEtb.toLocaleString()} ETB budget`);
          strengthsAm.push(`የሚጠበቅ ደመወዝ ከ${criteria.maxSalaryEtb.toLocaleString()} ETB በጀት ጋር ይስማማል`);
        } else if (worker.expectedSalaryMin === undefined) {
          salary = 5;
          missingEn.push('Salary marked negotiable — confirm ETB range during interview');
          missingAm.push('ደመወዝ በስምምነት ነው — በቃለ-መጠይቅ ያረጋግጡ');
        } else {
          salary = 2;
          missingEn.push(`Expected min (${worker.expectedSalaryMin.toLocaleString()} ETB) exceeds budget`);
          missingAm.push(`ዝቅተኛ የደመወዝ ጥያቄ ከበጀቱ በላይ ነው`);
        }
      } else {
        salary = 6;
      }

      // 7. Employer requirement keyword match (5 pts)
      let requirements = 3;
      if (reqKeywords.length > 0) {
        const text = [worker.profession, worker.bio, ...worker.skills, ...worker.languages]
          .join(' ')
          .toLowerCase();
        const hits = reqKeywords.filter((kw) => text.includes(kw));
        requirements = Math.round((hits.length / reqKeywords.length) * 5);
        if (hits.length > 0) {
          strengthsEn.push(`Matches ${hits.length} household requirement keyword(s)`);
          strengthsAm.push(`${hits.length} የቤተሰብ መስፈርቶችን ያሟላል`);
        }
      }

      // 8. Verification status (5 pts)
      let verification = 1;
      if (worker.verificationStatus === 'verified') {
        verification = 5;
        strengthsEn.push('Admin-verified background record');
        strengthsAm.push('በአስተዳዳሪ የተረጋገጠ መዝገብ');
      } else if (worker.verificationStatus === 'pending_review') {
        verification = 3;
        missingEn.push('Verification check still pending admin review');
        missingAm.push('የማረጋገጫ ሂደት በአስተዳዳሪ ግምገማ ላይ ነው');
      } else {
        missingEn.push('Not yet verified — review references before hiring');
        missingAm.push('ገና አልተረጋገጠም — ከቅጥር በፊት ዋስትና ይፈትሹ');
      }

      // 9. Employment model match (5 pts)
      let employmentType = 3;
      if (criteria.employmentType && criteria.employmentType !== 'all') {
        if (worker.employmentType === criteria.employmentType) {
          employmentType = 5;
          strengthsEn.push(
            worker.employmentType === 'maraki_managed'
              ? 'Maraki-Managed Employee model match'
              : 'Independent Marketplace Worker model match',
          );
          strengthsAm.push(
            worker.employmentType === 'maraki_managed'
              ? 'በማራኪ የሚተዳደር ሠራተኛ ሞዴል'
              : 'የግል የገበያ መድረክ ሠራተኛ ሞዴል',
          );
        } else {
          employmentType = 0;
          missingEn.push('Different employment model from preference');
          missingAm.push('ከመረጡት የቅጥር ሞዴል የተለየ');
        }
      }

      // 10. Reviews & completed engagements (5 pts)
      let reviewsAndCompleted = 0;
      if (perf.completedEngagements > 0 || (perf.averageRating && perf.averageRating > 0)) {
        const ratingPts = perf.averageRating ? Math.min(3, (perf.averageRating / 5) * 3) : 0;
        const donePts = Math.min(2, perf.completedEngagements * 0.5);
        reviewsAndCompleted = Math.round(ratingPts + donePts);
        strengthsEn.push(
          `${perf.completedEngagements} completed placement(s)${perf.averageRating ? ` · ${perf.averageRating.toFixed(1)}/5 rating` : ''}`,
        );
        strengthsAm.push(`${perf.completedEngagements} የተጠናቀቁ ቅጥሮች`);
      }

      const breakdown = {
        categorySkills,
        experience,
        training,
        location,
        availability,
        salary,
        requirements,
        verification,
        employmentType,
        reviewsAndCompleted,
      };

      const score = Math.min(
        100,
        Math.max(
          0,
          Object.values(breakdown).reduce((sum, v) => sum + v, 0),
        ),
      );

      const explanationEn =
        strengthsEn.length > 0
          ? `${worker.displayName} scored ${score}/100 (${strengthsEn.slice(0, 2).join('; ')}). Decision remains strictly with employer/admin.`
          : `${worker.displayName} scored ${score}/100 based on available sanitized profile fields.`;

      const explanationAm =
        strengthsAm.length > 0
          ? `${worker.displayName} ${score}/100 ነጥብ አግኝቷል (${strengthsAm.slice(0, 2).join('፤ ')})። የመጨረሻ ውሳኔ ሁልጊዜ በአሠሪና በአስተዳዳሪ ነው።`
          : `${worker.displayName} በተገኙት መሰረታዊ መረጃዎች ${score}/100 ነጥብ አግኝቷል።`;

      return {
        worker,
        score,
        breakdown,
        strengthsEn,
        strengthsAm,
        missingRequirementsEn: missingEn,
        missingRequirementsAm: missingAm,
        explanationEn,
        explanationAm,
        engine: 'rule_based',
      } as AdvancedWorkerMatch;
    })
    .sort((a, b) => b.score - a.score || b.worker.experienceYears - a.worker.experienceYears);
}

/**
 * Check whether a geographic city/subCity is currently active for Maraki services.
 * Never claims inactive cities are live.
 */
export function isLocationActive(
  locations: ServiceLocationRecord[],
  city: string,
  subCity?: string,
): boolean {
  const c = city.trim().toLowerCase();
  const s = (subCity || '').trim().toLowerCase();
  if (!c) return false;
  return locations.some(
    (loc) =>
      loc.active &&
      loc.city.toLowerCase() === c &&
      (!s || loc.subCity.toLowerCase() === s),
  );
}

export function getActiveLocations(locations: ServiceLocationRecord[]): ServiceLocationRecord[] {
  return locations.filter((l) => l.active);
}

/**
 * Recruitment pipeline stage order & human-approval gate checks.
 * Never auto-creates contracts or payments without explicit human confirmation flags.
 */
export function getPipelineStageOrder(stage: RecruitmentStage): number {
  return RECRUITMENT_STAGES.find((s) => s.id === stage)?.order ?? 0;
}

export function validatePipelineTransition(
  item: Pick<RecruitmentPipelineRecord, 'stage' | 'humanApprovalContract' | 'humanApprovalPayment'>,
  nextStage: RecruitmentStage,
): { allowed: boolean; reason?: string } {
  const nextOrder = getPipelineStageOrder(nextStage);
  if (nextOrder >= 9 && !item.humanApprovalContract && nextStage === 'payment_process') {
    return {
      allowed: false,
      reason: 'Confirm human review/approval of contract preparation before moving to Payment Process.',
    };
  }
  if (nextOrder >= 10 && !item.humanApprovalPayment) {
    return {
      allowed: false,
      reason: 'Confirm human verification of payment status before marking Placement Completed.',
    };
  }
  return { allowed: true };
}

export function detectDelayedPipelines(
  items: RecruitmentPipelineRecord[],
  todayIso: string,
): RecruitmentPipelineRecord[] {
  return items.filter((item) => {
    if (item.stage === 'followup_satisfaction_review' || item.stage === 'placement_completed') {
      return false;
    }
    if (item.dueDate && item.dueDate < todayIso) {
      return true;
    }
    if (item.missingDocuments.length > 0 && getPipelineStageOrder(item.stage) >= 4) {
      return true;
    }
    return false;
  });
}

/**
 * Referral fraud & eligibility checks (Phase 4).
 */
export function validateReferralSubmission(params: {
  settings: ReferralSettings;
  codeRecord: ReferralCodeRecord | null;
  referredUid: string;
  existingReferrals: ReferralRecord[];
}): { allowed: boolean; reason?: string; rewardAmountEtb: number } {
  const { settings, codeRecord, referredUid, existingReferrals } = params;
  if (!settings.enabled) {
    return { allowed: false, reason: 'Referral program is currently paused.', rewardAmountEtb: 0 };
  }
  if (!codeRecord || !codeRecord.active) {
    return { allowed: false, reason: 'Referral code is invalid or inactive.', rewardAmountEtb: 0 };
  }
  if (codeRecord.ownerUid === referredUid) {
    return { allowed: false, reason: 'Self-referral is not allowed.', rewardAmountEtb: 0 };
  }
  const duplicate = existingReferrals.some(
    (r) => r.referredUid === referredUid && r.status !== 'rejected',
  );
  if (duplicate) {
    return { allowed: false, reason: 'This account has already been credited with a referral.', rewardAmountEtb: 0 };
  }
  const referrerCount = existingReferrals.filter(
    (r) => r.referrerUid === codeRecord.ownerUid && r.status !== 'rejected',
  ).length;
  if (referrerCount >= settings.maxRewardsPerUser) {
    return {
      allowed: false,
      reason: `Referrer has reached the maximum allowed reward limit (${settings.maxRewardsPerUser}).`,
      rewardAmountEtb: 0,
    };
  }
  const rewardAmountEtb =
    codeRecord.ownerRole === 'employer' ? settings.employerRewardEtb : settings.workerRewardEtb;
  return { allowed: true, rewardAmountEtb };
}

/**
 * Multi-branch RBAC helper: determines tabs & branch data access.
 */
export function getAllowedAdminTabs(isSuperAdmin: boolean, staffRole?: StaffRole): string[] {
  if (isSuperAdmin || staffRole === 'super_admin') return ['*'];
  if (!staffRole) return [];
  return STAFF_ROLE_META[staffRole]?.allowedTabs || [];
}

export function canStaffAccessBranch(
  isSuperAdmin: boolean,
  staffRole: StaffRole | undefined,
  assignedBranchId: string | undefined,
  targetBranchId: string | undefined,
): boolean {
  if (isSuperAdmin || staffRole === 'super_admin') return true;
  if (staffRole === 'branch_manager') {
    return Boolean(assignedBranchId) && assignedBranchId === targetBranchId;
  }
  return Boolean(staffRole);
}

/**
 * Safe CSV serializer preventing spreadsheet formula injection.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmed = raw.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildCsvDocument(headers: string[], rows: unknown[][]): string {
  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');
}

/**
 * Deterministic EN/AM marketing draft generator fallback when Gemini API is unset/unavailable.
 */
export function generateMarketingDraftFallback(params: {
  platform: SocialPlatform;
  sourceType: 'service' | 'job' | 'announcement' | 'campaign';
  topic: string;
  city?: string;
}): Omit<MarketingPostRecord, 'id' | 'createdByUid' | 'createdAt' | 'updatedAt'> {
  const area = params.city?.trim() || 'Addis Ababa';
  const topicClean = params.topic.trim() || 'Trusted Domestic & Security Services';

  const platformHashtags: Record<SocialPlatform, string[]> = {
    facebook: ['#MarakiEthiopia', '#AddisAbaba', '#TrustedHomes', '#DomesticServices'],
    instagram: ['#MarakiEthiopia', '#AddisAbabaHomes', '#QualityCare', '#Ethiopia'],
    tiktok: ['#AddisAbabaJobs', '#MarakiEthiopia', '#Ethiopia', '#HomeCare'],
    telegram: ['#MarakiUpdates', '#AddisAbaba', '#EthiopiaJobs', '#ResidentialSecurity'],
  };

  const suggestedTimes: Record<SocialPlatform, string> = {
    facebook: 'Tue / Thu · 18:30 EAT',
    instagram: 'Wed / Sat · 11:00 EAT',
    tiktok: 'Mon / Fri · 19:00 EAT',
    telegram: 'Daily · 09:00 EAT',
  };

  return {
    platform: params.platform,
    title: `${topicClean} — ${params.platform.toUpperCase()} Draft`,
    campaignDescription: `Draft ${params.sourceType} awareness post for ${area}. Requires administrator approval before publishing.`,
    captionEn: `${topicClean} in ${area}. Maraki clearly separates Maraki-Managed employees from Independent Marketplace workers, with private contact protection and honest verification records.`,
    captionAm: `${topicClean} በ${area}። ማራኪ በማራኪ የሚተዳደሩ ሠራተኞችን እና የግል የገበያ መድረክ ሠራተኞችን በግልጽ ይለያል፤ የግል መረጃዎ ሁልጊዜ የተጠበቀ ነው።`,
    promoTextEn: `Submit a private request in English or Amharic today.`,
    promoTextAm: `ዛሬውኑ በአማርኛ ወይም በእንግሊዝኛ በግላዊነት ይጠይቁ።`,
    hashtags: platformHashtags[params.platform],
    suggestedSchedule: suggestedTimes[params.platform],
    sourceType: params.sourceType,
    generatedBy: 'template_fallback',
    status: 'draft',
  };
}

/**
 * Safe placeholder renderer for WhatsApp bilingual templates.
 */
export function renderWhatsAppTemplate(
  template: Pick<WhatsAppTemplateRecord, 'bodyEn' | 'bodyAm'>,
  vars: Record<string, string>,
  lang: 'en' | 'am' | 'both',
): string {
  const replace = (text: string) =>
    text.replace(/\{\{(\w+)\}\}/g, (_m, key: string) => String(vars[key] ?? '').slice(0, 120));
  if (lang === 'en') return replace(template.bodyEn);
  if (lang === 'am') return replace(template.bodyAm);
  return `${replace(template.bodyEn)}\n\n${replace(template.bodyAm)}`;
}

export function generateReferralCode(uid: string, name: string): string {
  const prefix = (name || 'MRK')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(3, 'M');
  const suffix = uid
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(-4)
    .padEnd(4, '0');
  return `MRK-${prefix}${suffix}`;
}
