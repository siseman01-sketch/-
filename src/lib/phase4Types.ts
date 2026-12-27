import type { AvailabilityType, EmploymentType, PublicWorker, ServiceGroup } from './types';
import type { PaymentModel } from './phase3Types';

export type StaffRole =
  | 'super_admin'
  | 'branch_manager'
  | 'recruitment_officer'
  | 'finance_officer'
  | 'customer_support';

export type ExpansionStage =
  | 'stage_1_addis'
  | 'stage_2_major_cities'
  | 'stage_3_nationwide';

export interface ServiceLocationRecord {
  id: string;
  region: string;
  regionAm: string;
  zone: string;
  city: string;
  cityAm: string;
  subCity: string;
  subCityAm?: string;
  woreda: string;
  neighborhood: string;
  stage: ExpansionStage;
  active: boolean;
  branchId?: string;
  notes?: string;
  updatedAt?: unknown;
}

export interface AutomationSettings {
  aiMatching: boolean;
  recruitmentReminders: boolean;
  socialDraftGeneration: boolean;
  socialPublishingIntegration: boolean;
  whatsappIntegration: boolean;
  crmReminders: boolean;
  referralProgram: boolean;
  branchManagement: boolean;
  automatedAnalyticsReports: boolean;
  updatedByUid?: string;
  updatedAt?: unknown;
}

export type RecruitmentStage =
  | 'job_request_received'
  | 'requirements_reviewed'
  | 'suitable_candidates_identified'
  | 'candidate_contacted'
  | 'interview_scheduled'
  | 'interview_completed'
  | 'employer_decision'
  | 'contract_preparation'
  | 'payment_process'
  | 'placement_completed'
  | 'followup_satisfaction_review';

export interface RecruitmentPipelineRecord {
  id?: string;
  hiringRequestId?: string;
  employerUid: string;
  employerName: string;
  workerId?: string;
  workerName?: string;
  serviceCategory: string;
  employmentType: EmploymentType;
  paymentModel: PaymentModel;
  locationCity: string;
  locationSubCity?: string;
  branchId?: string;
  stage: RecruitmentStage;
  assignedStaffUid?: string;
  assignedStaffName?: string;
  dueDate?: string;
  lastReminderAt?: string;
  missingDocuments: string[];
  followUpNote?: string;
  humanApprovalContract: boolean;
  humanApprovalPayment: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PipelineActivityRecord {
  id?: string;
  pipelineId: string;
  actorUid: string;
  actorName: string;
  fromStage?: RecruitmentStage;
  toStage: RecruitmentStage;
  note: string;
  automated: boolean;
  createdAt?: unknown;
}

export type SocialPlatform = 'facebook' | 'instagram' | 'tiktok' | 'telegram';

export type MarketingPostStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'scheduled'
  | 'published'
  | 'pending_configuration';

export interface MarketingPostRecord {
  id?: string;
  platform: SocialPlatform;
  title: string;
  campaignDescription: string;
  captionEn: string;
  captionAm: string;
  promoTextEn: string;
  promoTextAm: string;
  hashtags: string[];
  suggestedSchedule: string;
  sourceType: 'service' | 'job' | 'announcement' | 'campaign';
  sourceRef?: string;
  generatedBy: 'gemini_ai' | 'template_fallback' | 'manual';
  status: MarketingPostStatus;
  externalPostId?: string;
  approvedByUid?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MarketingTemplateRecord {
  id: string;
  name: string;
  platform: SocialPlatform;
  sourceType: 'service' | 'job' | 'announcement' | 'campaign';
  captionEn: string;
  captionAm: string;
  promoTextEn: string;
  promoTextAm: string;
  hashtags: string[];
  active: boolean;
  updatedAt?: unknown;
}

export type WhatsAppTemplatePurpose =
  | 'inquiry_ack'
  | 'application_received'
  | 'interview_reminder'
  | 'hiring_update'
  | 'support_reply';

export interface WhatsAppTemplateRecord {
  id: string;
  name: string;
  purpose: WhatsAppTemplatePurpose;
  language: 'en' | 'am' | 'both';
  bodyEn: string;
  bodyAm: string;
  metaApprovalStatus: 'approved_local_draft' | 'pending_meta_review' | 'approved_meta';
  updatedAt?: unknown;
}

export interface WhatsAppMessageRecord {
  id?: string;
  direction: 'outbound' | 'inbound';
  recipientPhone: string;
  contactName: string;
  purpose: WhatsAppTemplatePurpose;
  templateId?: string;
  body: string;
  mode: 'demo_not_sent' | 'live_meta_api';
  deliveryStatus: 'queued_demo' | 'sent' | 'delivered' | 'failed';
  providerMessageId?: string;
  sentByUid?: string;
  createdAt?: unknown;
}

export interface WhatsAppSettingsMeta {
  businessPhoneDisplay: string;
  webhookCallbackPath: string;
  autoAckInquiries: boolean;
  autoInterviewReminders: boolean;
  notes?: string;
  updatedByUid?: string;
  updatedAt?: unknown;
}

export type CrmCustomerType = 'employer' | 'worker' | 'lead';
export type CrmSegment = 'vip_household' | 'recurring_client' | 'new_lead' | 'managed_worker' | 'independent_worker' | 'inactive';
export type CrmLeadSource = 'website' | 'referral' | 'facebook' | 'instagram' | 'tiktok' | 'telegram' | 'whatsapp' | 'walk_in' | 'other';
export type CrmStatus = 'new' | 'contacted' | 'qualified' | 'active' | 'follow_up_due' | 'closed' | 'lost';

export interface CrmRecord {
  id?: string;
  linkedUid?: string;
  fullName: string;
  phone: string;
  email?: string;
  customerType: CrmCustomerType;
  segment: CrmSegment;
  leadSource: CrmLeadSource;
  city: string;
  subCity?: string;
  branchId?: string;
  status: CrmStatus;
  assignedStaffUid?: string;
  followUpDate?: string;
  satisfactionScore?: number;
  serviceHistorySummary?: string;
  paymentHistorySummary?: string;
  internalNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SupportTicketStatus = 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed';
export type SupportTicketPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface SupportTicketRecord {
  id?: string;
  crmRecordId?: string;
  requesterUid?: string;
  requesterName: string;
  requesterPhone?: string;
  subject: string;
  description: string;
  category: 'hiring' | 'payment' | 'contract' | 'worker_issue' | 'replacement' | 'technical' | 'general';
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  branchId?: string;
  assignedStaffUid?: string;
  satisfactionRating?: number;
  resolutionNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReferralSettings {
  enabled: boolean;
  employerRewardEtb: number;
  workerRewardEtb: number;
  maxRewardsPerUser: number;
  requireVerifiedCompletion: boolean;
  eligibilityNoteEn: string;
  eligibilityNoteAm: string;
  updatedByUid?: string;
  updatedAt?: unknown;
}

export interface ReferralCodeRecord {
  id: string; // same as code
  code: string;
  ownerUid: string;
  ownerName: string;
  ownerRole: 'employer' | 'worker';
  totalReferrals: number;
  approvedRewardsCount: number;
  active: boolean;
  createdAt?: unknown;
}

export type ReferralStatus =
  | 'submitted'
  | 'verified'
  | 'approved'
  | 'rejected'
  | 'paid_manual';

export interface ReferralRecord {
  id?: string;
  referralCode: string;
  referrerUid: string;
  referrerName: string;
  referrerRole: 'employer' | 'worker';
  referredUid: string;
  referredName: string;
  referredRole: 'employer' | 'worker';
  rewardAmountEtb: number;
  status: ReferralStatus;
  fraudCheckNote?: string;
  adminNotes?: string;
  reviewedByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BranchRecord {
  id?: string;
  code: string;
  name: string;
  region: string;
  city: string;
  subCity?: string;
  address: string;
  phone?: string;
  managerUid?: string;
  managerName?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffAssignmentRecord {
  id: string; // uid
  uid: string;
  email: string;
  fullName: string;
  staffRole: StaffRole;
  branchId?: string;
  active: boolean;
  assignedByUid?: string;
  updatedAt?: unknown;
}

export interface AutomationAuditLogRecord {
  id?: string;
  module:
    | 'geo'
    | 'ai_matching'
    | 'pipeline'
    | 'marketing'
    | 'whatsapp'
    | 'crm'
    | 'referrals'
    | 'branches'
    | 'automation_settings';
  action: string;
  actorUid: string;
  actorEmail?: string;
  targetId?: string;
  details: string;
  automated: boolean;
  createdAt?: unknown;
}

export interface AdvancedMatchCriteria {
  category?: string;
  serviceGroup?: 'all' | ServiceGroup;
  requiredSkills?: string[];
  requiredTraining?: string[];
  region?: string;
  city?: string;
  subCity?: string;
  availability?: 'all' | AvailabilityType;
  minExperience?: number;
  employmentType?: 'all' | EmploymentType;
  maxSalaryEtb?: number;
  verifiedOnly?: boolean;
  employerRequirementsText?: string;
}

export interface WorkerPerformanceMeta {
  completedEngagements: number;
  averageRating?: number;
  reviewCount: number;
  trainingCompletedCount: number;
  trainingTopics: string[];
}

export interface AdvancedWorkerMatch {
  worker: PublicWorker;
  score: number;
  breakdown: {
    categorySkills: number; // 25
    experience: number; // 10
    training: number; // 10
    location: number; // 15
    availability: number; // 10
    salary: number; // 10
    requirements: number; // 5
    verification: number; // 5
    employmentType: number; // 5
    reviewsAndCompleted: number; // 5
  };
  strengthsEn: string[];
  strengthsAm: string[];
  missingRequirementsEn: string[];
  missingRequirementsAm: string[];
  explanationEn: string;
  explanationAm: string;
  engine: 'rule_based' | 'gemini_enhanced';
}

export interface AnalyticsFilterState {
  dateFrom: string;
  dateTo: string;
  city: string;
  branchId: string;
  employmentType: 'all' | EmploymentType;
}

export interface IntegrationStatusItem {
  id: 'gemini_ai' | 'facebook' | 'instagram' | 'tiktok' | 'telegram' | 'whatsapp';
  label: string;
  configured: boolean;
  statusLabel: 'Active' | 'Pending Configuration' | 'Fallback Ready';
  missingEnvVars: string[];
  note: string;
}
