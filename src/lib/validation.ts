import { z } from 'zod';
import type { PublicWorker, WorkerFilterState } from './types';

export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const PHONE_PATTERN = /^[+0-9\s\-()]{7,30}$/;

export function isValidSafeUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/src/assets/images/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required (at least 2 characters).').max(120),
  phone: z
    .string()
    .trim()
    .regex(PHONE_PATTERN, 'Enter a valid phone number (7–30 digits).'),
  email: z.string().trim().email('Enter a valid email address.').max(200),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  role: z.enum(['employer', 'worker']),
  location: z.string().trim().min(2, 'Enter your city or sub-city.').max(120),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(200),
  password: z.string().min(6, 'Password is required.').max(128),
});

export const workerProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  photoUrl: z
    .string()
    .trim()
    .max(500)
    .refine(isValidSafeUrl, 'Photo URL must start with https:// or be empty.')
    .optional()
    .or(z.literal('')),
  phone: z.string().trim().regex(PHONE_PATTERN, 'Enter a valid phone number.'),
  city: z.string().trim().min(2, 'City is required.').max(80),
  subCity: z.string().trim().min(1, 'Sub-city or area is required.').max(80),
  profession: z.string().trim().min(2, 'Profession is required.').max(80),
  serviceGroup: z.enum(['domestic', 'security']),
  skills: z.array(z.string().trim().min(1).max(50)).min(1, 'Add at least one skill.').max(15),
  experienceYears: z.coerce.number().min(0).max(60),
  languages: z.array(z.string().trim().min(1).max(40)).min(1, 'Add at least one language.').max(10),
  availability: z.enum(['full_time', 'part_time', 'live_in', 'shift_based']),
  expectedSalary: z.string().trim().min(1, 'Enter expected salary or range.').max(80),
  bio: z.string().trim().min(10, 'Write a short biography (at least 10 characters).').max(1000),
  employmentType: z.enum(['maraki_managed', 'independent']),
});

export const jobApplicationSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  phone: z.string().trim().regex(PHONE_PATTERN, 'Enter a valid phone number.'),
  email: z.string().trim().email('Enter a valid email address.').max(200).optional().or(z.literal('')),
  address: z.string().trim().min(3, 'Address or neighborhood is required.').max(200),
  desiredCategory: z.string().trim().min(2, 'Select a desired job category.').max(80),
  experience: z.string().trim().min(2, 'Describe your relevant work experience.').max(600),
  skills: z.string().trim().min(2, 'List your key skills.').max(400),
  education: z.string().trim().min(2, 'Enter your education level.').max(200),
  languages: z.string().trim().min(2, 'List languages spoken.').max(200),
  availability: z.enum(['full_time', 'part_time', 'live_in', 'shift_based']),
});

export const inquiryFormSchema = z.object({
  inquiryType: z.enum(['hire', 'contact', 'service', 'training']),
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  phone: z.string().trim().regex(PHONE_PATTERN, 'Enter a valid phone number.'),
  email: z.string().trim().email('Enter a valid email address.').max(200).optional().or(z.literal('')),
  serviceCategory: z.string().trim().max(100).optional().or(z.literal('')),
  employmentPreference: z.enum(['maraki_managed', 'independent', 'either']),
  location: z.string().trim().max(120).optional().or(z.literal('')),
  message: z.string().trim().min(10, 'Please enter at least 10 characters.').max(1500),
});

export function splitCsvList(raw: string, maxItems: number): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

export function filterPublicWorkers(
  workers: PublicWorker[],
  filters: WorkerFilterState,
): PublicWorker[] {
  const q = filters.search.trim().toLowerCase();
  const cityQ = filters.city.trim().toLowerCase();

  return workers.filter((worker) => {
    if (filters.serviceGroup !== 'all' && worker.serviceGroup !== filters.serviceGroup) {
      return false;
    }
    if (filters.employmentType !== 'all' && worker.employmentType !== filters.employmentType) {
      return false;
    }
    if (filters.availability !== 'all' && worker.availability !== filters.availability) {
      return false;
    }
    if (cityQ && !worker.city.toLowerCase().includes(cityQ) && !worker.subCity.toLowerCase().includes(cityQ)) {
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
}

export function getDisplayInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function computeAdminMetrics(input: {
  userCount: number;
  workerProfiles: Array<{ approvalStatus: string }>;
  applications: Array<{ status: string }>;
  inquiries: Array<{ status: string }>;
}) {
  return {
    totalUsers: input.userCount,
    totalWorkerProfiles: input.workerProfiles.length,
    pendingWorkerApprovals: input.workerProfiles.filter((w) => w.approvalStatus === 'pending').length,
    approvedWorkers: input.workerProfiles.filter((w) => w.approvalStatus === 'approved').length,
    totalApplications: input.applications.length,
    pendingApplications: input.applications.filter((a) => a.status === 'pending').length,
    openInquiries: input.inquiries.filter((i) => i.status !== 'resolved').length,
  };
}

export function sanitizeSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s\-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/\-+/g, '-')
    .slice(0, 80);
}
