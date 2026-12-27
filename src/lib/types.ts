export type Language = 'en' | 'am';

export type UserRole = 'employer' | 'worker' | 'admin';

export type ServiceGroup = 'domestic' | 'security';

export type EmploymentType = 'maraki_managed' | 'independent';

export type AvailabilityType = 'full_time' | 'part_time' | 'live_in' | 'shift_based';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type VerificationStatus = 'unverified' | 'pending_review' | 'verified';

export type ApplicationStatus = 'pending' | 'reviewing' | 'shortlisted' | 'hired' | 'rejected';

export type InquiryType = 'hire' | 'contact' | 'service' | 'training';

export type InquiryStatus = 'new' | 'in_progress' | 'resolved';

export type VerificationCheckType =
  | 'identity'
  | 'reference'
  | 'address'
  | 'training'
  | 'security_clearance';

export type HiringRequestStatus =
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'matched'
  | 'interview_scheduled'
  | 'accepted'
  | 'rejected'
  | 'cancelled'
  | 'completed';

export type InterviewMethod = 'in_person' | 'online';

export type InterviewStatus =
  | 'requested'
  | 'confirmed'
  | 'declined'
  | 'reschedule_requested'
  | 'completed'
  | 'cancelled';

export type NotificationKind =
  | 'hiring_request'
  | 'interview'
  | 'message'
  | 'profile_approval'
  | 'payment'
  | 'contract'
  | 'training'
  | 'review'
  | 'replacement'
  | 'security'
  | 'system';

export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export type WorkerAvailabilityStatus = 'available' | 'limited' | 'unavailable';

export type AppRoute =
  | '/'
  | '/about'
  | '/domestic-services'
  | '/security-services'
  | '/find-worker'
  | '/hire-staff'
  | '/apply'
  | '/training-center'
  | '/pricing'
  | '/how-it-works'
  | '/faq'
  | '/contact'
  | '/privacy'
  | '/terms'
  | '/login'
  | '/register'
  | '/worker-profile'
  | '/employer-dashboard'
  | '/worker-dashboard'
  | '/admin';

export interface UserAccount {
  uid: string;
  fullName: string;
  phone?: string;
  email: string;
  role: UserRole;
  location?: string;
  suspended?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmployerProfile {
  uid: string;
  displayName: string;
  phone?: string;
  city?: string;
  subCity?: string;
  householdSize?: string;
  preferredModel: 'maraki_managed' | 'independent' | 'either';
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkerProfilePrivate {
  id?: string;
  userId: string;
  fullName: string;
  photoUrl?: string;
  phone: string;
  city: string;
  subCity: string;
  profession: string;
  serviceGroup: ServiceGroup;
  skills: string[];
  experienceYears: number;
  languages: string[];
  availability: AvailabilityType;
  expectedSalary: string;
  expectedSalaryMin?: number;
  expectedSalaryMax?: number;
  bio: string;
  employmentType: EmploymentType;
  approvalStatus: ApprovalStatus;
  verificationStatus: VerificationStatus;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkerAvailabilityRecord {
  workerId: string;
  userId: string;
  status: WorkerAvailabilityStatus;
  days: string[];
  shiftWindow?: string;
  preferredStartDate?: string;
  updatedAt?: unknown;
}

export interface PublicWorker {
  id: string;
  sourceProfileId: string;
  ownerUid?: string;
  displayName: string;
  photoUrl?: string;
  city: string;
  subCity: string;
  profession: string;
  serviceGroup: ServiceGroup;
  skills: string[];
  experienceYears: number;
  languages: string[];
  availability: AvailabilityType;
  expectedSalary: string;
  expectedSalaryMin?: number;
  expectedSalaryMax?: number;
  gender?: 'female' | 'male' | 'unspecified';
  bio: string;
  employmentType: EmploymentType;
  verificationStatus: VerificationStatus;
  isDemo: boolean;
  updatedAt?: unknown;
}

export interface WorkerFavoriteRecord {
  id?: string;
  employerUid: string;
  workerId: string;
  workerDisplayName: string;
  profession: string;
  city: string;
  employmentType: EmploymentType;
  createdAt?: unknown;
}

export interface HiringRequestRecord {
  id?: string;
  employerUid: string;
  employerName: string;
  workerId?: string;
  workerOwnerUid?: string;
  workerDisplayName?: string;
  serviceCategory: string;
  workerType: EmploymentType;
  workLocation: string;
  jobDescription: string;
  startDate?: string;
  salaryRange: string;
  workSchedule: AvailabilityType;
  accommodation?: string;
  additionalRequirements?: string;
  status: HiringRequestStatus;
  matchSummary?: string;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InterviewScheduleRecord {
  id?: string;
  hiringRequestId?: string;
  employerUid: string;
  employerName: string;
  workerId: string;
  workerOwnerUid?: string;
  workerName: string;
  scheduledDate: string;
  scheduledTime: string;
  method: InterviewMethod;
  locationOrLink?: string;
  notes?: string;
  status: InterviewStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ConversationRecord {
  id?: string;
  participants: string[];
  employerUid: string;
  employerName: string;
  workerUid: string;
  workerName: string;
  subject: string;
  lastMessagePreview?: string;
  lastSenderUid?: string;
  unreadForUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ConversationMessageRecord {
  id?: string;
  senderUid: string;
  senderName: string;
  body: string;
  createdAt?: unknown;
}

export interface NotificationRecord {
  id?: string;
  recipientUid: string;
  titleEn: string;
  titleAm: string;
  bodyEn: string;
  bodyAm: string;
  kind: NotificationKind;
  linkRoute: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface ProfileReportRecord {
  id?: string;
  reporterUid: string;
  workerId: string;
  workerDisplayName: string;
  reason: string;
  details: string;
  status: ReportStatus;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MatchingResultRecord {
  id?: string;
  employerUid: string;
  category?: string;
  city?: string;
  matchedCount: number;
  summary: string;
  createdAt?: unknown;
}

export interface JobApplicationRecord {
  id?: string;
  userId: string;
  fullName: string;
  phone: string;
  email?: string;
  address: string;
  desiredCategory: string;
  experience: string;
  skills: string;
  education: string;
  languages: string;
  availability: AvailabilityType;
  cvFileId?: string;
  cvFileName?: string;
  photoFileId?: string;
  photoFileName?: string;
  status: ApplicationStatus;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServiceCategoryItem {
  id?: string;
  slug: string;
  group: ServiceGroup;
  titleEn: string;
  titleAm: string;
  descriptionEn: string;
  descriptionAm: string;
  sortOrder: number;
  active: boolean;
  updatedAt?: unknown;
}

export interface ContactInquiryRecord {
  id?: string;
  userId?: string;
  inquiryType: InquiryType;
  fullName: string;
  phone: string;
  email?: string;
  serviceCategory?: string;
  employmentPreference: 'maraki_managed' | 'independent' | 'either';
  location?: string;
  message: string;
  status: InquiryStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VerificationRecord {
  id?: string;
  workerId: string;
  checkType: VerificationCheckType;
  status: 'pending' | 'verified' | 'rejected';
  verifiedByUid: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SiteContentRecord {
  id?: string;
  key: string;
  valueEn: string;
  valueAm: string;
  updatedAt?: unknown;
}

export interface WorkerFilterState {
  search: string;
  serviceGroup: 'all' | ServiceGroup;
  employmentType: 'all' | EmploymentType;
  city: string;
  availability: 'all' | AvailabilityType;
  language?: string;
  minExperience?: number;
  verificationOnly?: boolean;
  gender?: 'all' | 'female' | 'male';
  maxSalary?: number;
  sortBy?: 'relevance' | 'experience_desc' | 'experience_asc' | 'name_asc';
}
