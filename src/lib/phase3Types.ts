import type { EmploymentType } from './types';

export type PaymentModel = 'maraki_collected' | 'direct_worker';

export type FeeCalculationType = 'percentage' | 'fixed';

export type PaymentProviderId =
  | 'telebirr'
  | 'cbe_birr'
  | 'bank_transfer'
  | 'manual_cash'
  | 'sandbox';

export type PaymentMode = 'sandbox' | 'manual_evidence' | 'live';

export type TransactionStatus =
  | 'pending'
  | 'awaiting_verification'
  | 'completed'
  | 'paid'
  | 'overdue'
  | 'failed'
  | 'refunded'
  | 'cancelled';

export type PayoutStatus = 'pending' | 'processing' | 'paid' | 'failed';

export type RefundStatus = 'requested' | 'approved' | 'completed' | 'rejected';

export type CommissionCollectionStatus = 'collected' | 'pending' | 'waived';

export interface CategoryFeeOverride {
  modelA?: { type: FeeCalculationType; value: number };
  modelB?: { type: FeeCalculationType; value: number };
}

export interface PaymentSettingsRecord {
  marakiManagedEnabled: boolean;
  directWorkerEnabled: boolean;
  allowIndependentOnMarakiModel: boolean;
  defaultMarakiFeeType: FeeCalculationType;
  defaultMarakiFeeValue: number;
  defaultDirectCommissionType: FeeCalculationType;
  defaultDirectCommissionValue: number;
  categoryRatesJson: string;
  sandboxMode: boolean;
  currency: 'ETB';
  updatedByUid: string;
  updatedAt?: unknown;
}

export interface FinancialAuditLogRecord {
  id?: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  previousValue: string;
  newValue: string;
  notes?: string;
  createdAt?: unknown;
}

export interface PaymentTransactionRecord {
  id?: string;
  idempotencyKey: string;
  referenceCode: string;
  paymentModel: PaymentModel;
  employmentType: EmploymentType;
  hiringRequestId?: string;
  contractId?: string;
  serviceCategory: string;
  employerUid: string;
  employerName: string;
  workerId?: string;
  workerOwnerUid?: string;
  workerName?: string;
  grossAmountEtb: number;
  feeType: FeeCalculationType;
  feeValue: number;
  marakiFeeEtb: number;
  platformCommissionEtb: number;
  workerPayableEtb: number;
  provider: PaymentProviderId;
  providerMode: PaymentMode;
  providerReference?: string;
  evidenceNote?: string;
  status: TransactionStatus;
  failureReason?: string;
  verifiedByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentAttemptRecord {
  id?: string;
  transactionId: string;
  idempotencyKey: string;
  userUid: string;
  provider: PaymentProviderId;
  amountEtb: number;
  status: 'initiated' | 'succeeded' | 'failed' | 'duplicate_blocked';
  message?: string;
  createdAt?: unknown;
}

export interface RefundRecord {
  id?: string;
  transactionId: string;
  referenceCode: string;
  employerUid: string;
  amountEtb: number;
  reason: string;
  status: RefundStatus;
  processedByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommissionRecord {
  id?: string;
  transactionId: string;
  paymentModel: PaymentModel;
  serviceCategory: string;
  grossAmountEtb: number;
  commissionEtb: number;
  collectionStatus: CommissionCollectionStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkerPayoutRecord {
  id?: string;
  transactionId: string;
  workerOwnerUid: string;
  workerName: string;
  amountEtb: number;
  method: string;
  payoutReference?: string;
  status: PayoutStatus;
  processedByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ContractType = 'maraki_managed_employment' | 'independent_service_agreement';

export type ContractStatus =
  | 'draft'
  | 'sent'
  | 'employer_accepted'
  | 'worker_accepted'
  | 'active'
  | 'cancelled'
  | 'completed';

export interface ContractRecord {
  id?: string;
  contractNumber: string;
  version: number;
  hiringRequestId: string;
  contractType: ContractType;
  employerUid: string;
  employerName: string;
  workerId?: string;
  workerOwnerUid?: string;
  workerName?: string;
  serviceCategory: string;
  jobDescription: string;
  workLocation: string;
  workSchedule: string;
  salaryEtb: number;
  paymentModel: PaymentModel;
  startDate: string;
  endDate?: string;
  dutiesText: string;
  cancellationTerms: string;
  replacementTerms: string;
  status: ContractStatus;
  employerAcceptedAt?: string;
  workerAcceptedAt?: string;
  legalDisclaimerAccepted: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ContractHistoryRecord {
  id?: string;
  version: number;
  actorUid: string;
  actorRole: string;
  action: string;
  summary: string;
  createdAt?: unknown;
}

export type TrainingCategory =
  | 'domestic'
  | 'cleaning'
  | 'cooking'
  | 'childcare'
  | 'caregiving'
  | 'conduct'
  | 'security';

export interface TrainingCourseRecord {
  id?: string;
  slug: string;
  category: TrainingCategory;
  titleEn: string;
  titleAm: string;
  descriptionEn: string;
  descriptionAm: string;
  durationHours: number;
  level: 'beginner' | 'intermediate' | 'advanced';
  modulesSummaryEn: string;
  modulesSummaryAm: string;
  totalModules: number;
  active: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CourseEnrollmentRecord {
  id?: string;
  courseId: string;
  courseTitleEn: string;
  userId: string;
  userName: string;
  progressPercent: number;
  completedModules: number;
  totalModules: number;
  status: 'enrolled' | 'in_progress' | 'completed' | 'dropped';
  completedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrainingCertificateRecord {
  id?: string;
  enrollmentId: string;
  courseId: string;
  courseTitleEn: string;
  userId: string;
  recipientName: string;
  certificateCode: string;
  issuedByUid: string;
  accreditationNote: string;
  issuedAt?: unknown;
}

export interface ReviewRecord {
  id?: string;
  hiringRequestId: string;
  reviewerUid: string;
  reviewerName: string;
  reviewerRole: 'employer' | 'worker';
  targetUid: string;
  targetWorkerId?: string;
  targetName: string;
  rating: number;
  comment: string;
  verifiedEngagement: boolean;
  status: 'published' | 'flagged' | 'hidden';
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReviewReportRecord {
  id?: string;
  reviewId: string;
  reporterUid: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewed' | 'dismissed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ReplacementObligationType = 'contractual_managed' | 'optional_marketplace';

export type ReplacementStatus =
  | 'open'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'matched'
  | 'completed';

export interface ReplacementRequestRecord {
  id?: string;
  hiringRequestId?: string;
  contractId?: string;
  employerUid: string;
  employerName: string;
  previousWorkerId?: string;
  previousWorkerName: string;
  obligationType: ReplacementObligationType;
  reason: string;
  description: string;
  supportingFileId?: string;
  supportingFileName?: string;
  status: ReplacementStatus;
  replacementWorkerId?: string;
  replacementWorkerName?: string;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationPreferencesRecord {
  userId: string;
  inApp: boolean;
  email: boolean;
  sms: boolean;
  push: boolean;
  hiringUpdates: boolean;
  interviewReminders: boolean;
  paymentAlerts: boolean;
  contractAlerts: boolean;
  trainingUpdates: boolean;
  reviewAlerts: boolean;
  securityAlerts: boolean;
  updatedAt?: unknown;
}

export interface ProviderAvailabilityInfo {
  id: PaymentProviderId;
  label: string;
  configured: boolean;
  mode: 'live' | 'manual_only' | 'sandbox';
  missingEnvVars: string[];
  note: string;
}

export interface NotificationProviderStatus {
  inApp: { configured: true; label: string };
  email: { configured: boolean; label: string; missingEnvVars: string[] };
  sms: { configured: boolean; label: string; missingEnvVars: string[] };
  push: { configured: boolean; label: string; missingEnvVars: string[] };
}
