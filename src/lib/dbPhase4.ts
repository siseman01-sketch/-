import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import {
  DEFAULT_AUTOMATION_SETTINGS,
  DEFAULT_REFERRAL_SETTINGS,
  ETHIOPIA_LOCATION_SEED,
} from './phase4Constants';
import { generateReferralCode } from './phase4Logic';
import type {
  AutomationAuditLogRecord,
  AutomationSettings,
  BranchRecord,
  CrmRecord,
  MarketingPostRecord,
  PipelineActivityRecord,
  RecruitmentPipelineRecord,
  ReferralCodeRecord,
  ReferralRecord,
  ReferralSettings,
  ServiceLocationRecord,
  StaffAssignmentRecord,
  SupportTicketRecord,
  WhatsAppMessageRecord,
  WhatsAppSettingsMeta,
} from './phase4Types';

function safeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ---------------------------------------------------------------------------
// Audit Logging (immutable append-only trail for Phase 4 actions)
// ---------------------------------------------------------------------------
export async function logAutomationAudit(
  entry: Omit<AutomationAuditLogRecord, 'id' | 'actorUid' | 'actorEmail' | 'createdAt'>,
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await addDoc(collection(db, 'automationAuditLogs'), {
      ...entry,
      actorUid: user.uid,
      actorEmail: user.email || '',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Audit write is best-effort for non-super-admin roles
  }
}

export async function fetchAutomationAuditLogs(max = 60): Promise<AutomationAuditLogRecord[]> {
  const q = query(collection(db, 'automationAuditLogs'), orderBy('createdAt', 'desc'), limit(max));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AutomationAuditLogRecord, 'id'>) }));
}

// ---------------------------------------------------------------------------
// Automation Settings Center
// ---------------------------------------------------------------------------
export async function fetchAutomationSettings(): Promise<AutomationSettings> {
  try {
    const snap = await getDoc(doc(db, 'automationSettings', 'global'));
    if (!snap.exists()) return { ...DEFAULT_AUTOMATION_SETTINGS };
    return { ...DEFAULT_AUTOMATION_SETTINGS, ...(snap.data() as Partial<AutomationSettings>) };
  } catch {
    return { ...DEFAULT_AUTOMATION_SETTINGS };
  }
}

export async function saveAutomationSettings(settings: AutomationSettings): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  await setDoc(doc(db, 'automationSettings', 'global'), {
    aiMatching: Boolean(settings.aiMatching),
    recruitmentReminders: Boolean(settings.recruitmentReminders),
    socialDraftGeneration: Boolean(settings.socialDraftGeneration),
    socialPublishingIntegration: Boolean(settings.socialPublishingIntegration),
    whatsappIntegration: Boolean(settings.whatsappIntegration),
    crmReminders: Boolean(settings.crmReminders),
    referralProgram: Boolean(settings.referralProgram),
    branchManagement: Boolean(settings.branchManagement),
    automatedAnalyticsReports: Boolean(settings.automatedAnalyticsReports),
    updatedByUid: user.uid,
    updatedAt: serverTimestamp(),
  });
  await logAutomationAudit({
    module: 'automation_settings',
    action: 'update_global_switches',
    details: 'Updated Phase 4 automation switches.',
    automated: false,
  });
}

// ---------------------------------------------------------------------------
// Geographic Expansion Hierarchy (Stage 1 Addis Ababa active)
// ---------------------------------------------------------------------------
export async function fetchServiceLocations(): Promise<ServiceLocationRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'serviceLocations'));
    if (snap.empty) return ETHIOPIA_LOCATION_SEED;
    return snap.docs.map((d) => ({ ...(d.data() as ServiceLocationRecord), id: d.id }));
  } catch {
    return ETHIOPIA_LOCATION_SEED;
  }
}

export async function seedDefaultLocationsToFirestore(): Promise<number> {
  let count = 0;
  for (const loc of ETHIOPIA_LOCATION_SEED) {
    await setDoc(doc(db, 'serviceLocations', loc.id), {
      ...loc,
      updatedAt: serverTimestamp(),
    });
    count++;
  }
  await logAutomationAudit({
    module: 'geo',
    action: 'seed_ethiopia_hierarchy',
    details: `Seeded ${count} Ethiopian locations (only Addis Ababa active).`,
    automated: false,
  });
  return count;
}

export async function saveServiceLocation(loc: Omit<ServiceLocationRecord, 'updatedAt'>): Promise<void> {
  const id = loc.id || safeId('loc');
  await setDoc(doc(db, 'serviceLocations', id), {
    id,
    region: loc.region.trim(),
    regionAm: loc.regionAm.trim() || loc.region.trim(),
    zone: loc.zone.trim() || loc.city.trim(),
    city: loc.city.trim(),
    cityAm: loc.cityAm.trim() || loc.city.trim(),
    subCity: loc.subCity.trim(),
    ...(loc.subCityAm ? { subCityAm: loc.subCityAm.trim() } : {}),
    woreda: loc.woreda.trim() || 'Woreda 01',
    neighborhood: loc.neighborhood.trim() || loc.subCity.trim(),
    stage: loc.stage,
    active: Boolean(loc.active),
    ...(loc.branchId ? { branchId: loc.branchId } : {}),
    ...(loc.notes ? { notes: loc.notes.trim() } : {}),
    updatedAt: serverTimestamp(),
  });
  await logAutomationAudit({
    module: 'geo',
    action: loc.active ? 'activate_location' : 'save_location',
    targetId: id,
    details: `${loc.subCity}, ${loc.city} (${loc.active ? 'active' : 'inactive'})`,
    automated: false,
  });
}

export async function deleteServiceLocation(id: string): Promise<void> {
  await deleteDoc(doc(db, 'serviceLocations', id));
  await logAutomationAudit({
    module: 'geo',
    action: 'delete_location',
    targetId: id,
    details: `Removed location ${id}`,
    automated: false,
  });
}

// ---------------------------------------------------------------------------
// 11-Stage Recruitment Pipeline
// ---------------------------------------------------------------------------
export async function fetchRecruitmentPipelines(): Promise<RecruitmentPipelineRecord[]> {
  const q = query(collection(db, 'recruitmentPipelines'), orderBy('updatedAt', 'desc'), limit(120));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RecruitmentPipelineRecord, 'id'>) }));
}

export async function createRecruitmentPipeline(
  input: Omit<RecruitmentPipelineRecord, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  const ref = await addDoc(collection(db, 'recruitmentPipelines'), {
    ...(input.hiringRequestId ? { hiringRequestId: input.hiringRequestId } : {}),
    employerUid: input.employerUid,
    employerName: input.employerName,
    ...(input.workerId ? { workerId: input.workerId } : {}),
    ...(input.workerName ? { workerName: input.workerName } : {}),
    serviceCategory: input.serviceCategory,
    employmentType: input.employmentType,
    paymentModel: input.paymentModel,
    locationCity: input.locationCity,
    ...(input.locationSubCity ? { locationSubCity: input.locationSubCity } : {}),
    ...(input.branchId ? { branchId: input.branchId } : {}),
    stage: input.stage,
    assignedStaffUid: input.assignedStaffUid || user.uid,
    assignedStaffName: input.assignedStaffName || user.email || 'Admin',
    ...(input.dueDate ? { dueDate: input.dueDate } : {}),
    missingDocuments: input.missingDocuments || [],
    ...(input.followUpNote ? { followUpNote: input.followUpNote } : {}),
    humanApprovalContract: Boolean(input.humanApprovalContract),
    humanApprovalPayment: Boolean(input.humanApprovalPayment),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await addDoc(collection(db, 'recruitmentPipelines', ref.id, 'activity'), {
    pipelineId: ref.id,
    actorUid: user.uid,
    actorName: user.email || 'Admin',
    toStage: input.stage,
    note: 'Pipeline record created.',
    automated: false,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateRecruitmentPipeline(
  pipelineId: string,
  patch: Partial<RecruitmentPipelineRecord>,
  fromStage: RecruitmentPipelineRecord['stage'],
  note: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  await updateDoc(doc(db, 'recruitmentPipelines', pipelineId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
  await addDoc(collection(db, 'recruitmentPipelines', pipelineId, 'activity'), {
    pipelineId,
    actorUid: user.uid,
    actorName: user.email || 'Admin',
    fromStage,
    toStage: patch.stage || fromStage,
    note,
    automated: false,
    createdAt: serverTimestamp(),
  });
}

export async function fetchPipelineActivity(pipelineId: string): Promise<PipelineActivityRecord[]> {
  const q = query(
    collection(db, 'recruitmentPipelines', pipelineId, 'activity'),
    orderBy('createdAt', 'desc'),
    limit(40),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PipelineActivityRecord, 'id'>) }));
}

// ---------------------------------------------------------------------------
// Social Media Marketing Center
// ---------------------------------------------------------------------------
export async function fetchMarketingPosts(): Promise<MarketingPostRecord[]> {
  const q = query(collection(db, 'marketingPosts'), orderBy('updatedAt', 'desc'), limit(100));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MarketingPostRecord, 'id'>) }));
}

export async function saveMarketingPost(
  post: Omit<MarketingPostRecord, 'id' | 'createdByUid' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  const ref = await addDoc(collection(db, 'marketingPosts'), {
    ...post,
    createdByUid: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await logAutomationAudit({
    module: 'marketing',
    action: 'create_draft',
    targetId: ref.id,
    details: `${post.platform} draft created (${post.generatedBy})`,
    automated: post.generatedBy === 'gemini_ai',
  });
  return ref.id;
}

export async function updateMarketingPost(
  id: string,
  patch: Partial<MarketingPostRecord>,
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  await updateDoc(doc(db, 'marketingPosts', id), {
    ...patch,
    ...(patch.status === 'approved' ? { approvedByUid: user.uid } : {}),
    updatedAt: serverTimestamp(),
  });
  await logAutomationAudit({
    module: 'marketing',
    action: `status_${patch.status || 'edit'}`,
    targetId: id,
    details: `Updated marketing post ${id} (${patch.status || 'edited'}).`,
    automated: false,
  });
}

export async function deleteMarketingPost(id: string): Promise<void> {
  await deleteDoc(doc(db, 'marketingPosts', id));
}

// ---------------------------------------------------------------------------
// WhatsApp Business Integration (metadata & honest message logs — zero secrets)
// ---------------------------------------------------------------------------
export async function fetchWhatsAppSettingsMeta(): Promise<WhatsAppSettingsMeta> {
  try {
    const snap = await getDoc(doc(db, 'whatsappSettings', 'global'));
    if (!snap.exists()) {
      return {
        businessPhoneDisplay: '+251 (Pending owner confirmation)',
        webhookCallbackPath: '/api/whatsapp/webhook',
        autoAckInquiries: false,
        autoInterviewReminders: false,
        notes: 'API secrets are configured strictly in server environment variables.',
      };
    }
    return snap.data() as WhatsAppSettingsMeta;
  } catch {
    return {
      businessPhoneDisplay: '+251 (Pending owner confirmation)',
      webhookCallbackPath: '/api/whatsapp/webhook',
      autoAckInquiries: false,
      autoInterviewReminders: false,
    };
  }
}

export async function saveWhatsAppSettingsMeta(meta: WhatsAppSettingsMeta): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  await setDoc(doc(db, 'whatsappSettings', 'global'), {
    businessPhoneDisplay: meta.businessPhoneDisplay.trim(),
    webhookCallbackPath: meta.webhookCallbackPath.trim() || '/api/whatsapp/webhook',
    autoAckInquiries: Boolean(meta.autoAckInquiries),
    autoInterviewReminders: Boolean(meta.autoInterviewReminders),
    ...(meta.notes ? { notes: meta.notes.trim() } : {}),
    updatedByUid: user.uid,
    updatedAt: serverTimestamp(),
  });
}

export async function fetchWhatsAppMessages(): Promise<WhatsAppMessageRecord[]> {
  const q = query(collection(db, 'whatsappMessages'), orderBy('createdAt', 'desc'), limit(100));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WhatsAppMessageRecord, 'id'>) }));
}

export async function logWhatsAppMessage(
  msg: Omit<WhatsAppMessageRecord, 'id' | 'sentByUid' | 'createdAt'>,
): Promise<string> {
  const user = auth.currentUser;
  const ref = await addDoc(collection(db, 'whatsappMessages'), {
    ...msg,
    ...(user ? { sentByUid: user.uid } : {}),
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

// ---------------------------------------------------------------------------
// Advanced CRM & Support Tickets
// ---------------------------------------------------------------------------
export async function fetchCrmRecords(): Promise<CrmRecord[]> {
  const q = query(collection(db, 'crmRecords'), orderBy('updatedAt', 'desc'), limit(150));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CrmRecord, 'id'>) }));
}

export async function saveCrmRecord(
  record: Omit<CrmRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const clean = {
    ...(record.linkedUid ? { linkedUid: record.linkedUid } : {}),
    fullName: record.fullName.trim(),
    phone: record.phone.trim(),
    ...(record.email ? { email: record.email.trim() } : {}),
    customerType: record.customerType,
    segment: record.segment,
    leadSource: record.leadSource,
    city: record.city.trim(),
    ...(record.subCity ? { subCity: record.subCity.trim() } : {}),
    ...(record.branchId ? { branchId: record.branchId } : {}),
    status: record.status,
    ...(record.assignedStaffUid ? { assignedStaffUid: record.assignedStaffUid } : {}),
    ...(record.followUpDate ? { followUpDate: record.followUpDate } : {}),
    ...(record.satisfactionScore !== undefined ? { satisfactionScore: Number(record.satisfactionScore) } : {}),
    ...(record.serviceHistorySummary ? { serviceHistorySummary: record.serviceHistorySummary.trim() } : {}),
    ...(record.paymentHistorySummary ? { paymentHistorySummary: record.paymentHistorySummary.trim() } : {}),
    internalNotes: record.internalNotes || '',
    updatedAt: serverTimestamp(),
  };
  if (existingId) {
    await updateDoc(doc(db, 'crmRecords', existingId), clean);
    return existingId;
  }
  const ref = await addDoc(collection(db, 'crmRecords'), {
    ...clean,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function fetchSupportTickets(): Promise<SupportTicketRecord[]> {
  const q = query(collection(db, 'supportTickets'), orderBy('updatedAt', 'desc'), limit(100));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicketRecord, 'id'>) }));
}

export async function createSupportTicket(
  ticket: Omit<SupportTicketRecord, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const user = auth.currentUser;
  const ref = await addDoc(collection(db, 'supportTickets'), {
    ...ticket,
    ...(user && !ticket.requesterUid ? { requesterUid: user.uid } : {}),
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateSupportTicket(
  id: string,
  patch: Partial<SupportTicketRecord>,
): Promise<void> {
  await updateDoc(doc(db, 'supportTickets', id), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

// ---------------------------------------------------------------------------
// Referral & Loyalty Program
// ---------------------------------------------------------------------------
export async function fetchReferralSettings(): Promise<ReferralSettings> {
  try {
    const snap = await getDoc(doc(db, 'referralSettings', 'global'));
    if (!snap.exists()) return { ...DEFAULT_REFERRAL_SETTINGS };
    return { ...DEFAULT_REFERRAL_SETTINGS, ...(snap.data() as Partial<ReferralSettings>) };
  } catch {
    return { ...DEFAULT_REFERRAL_SETTINGS };
  }
}

export async function saveReferralSettings(settings: ReferralSettings): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  await setDoc(doc(db, 'referralSettings', 'global'), {
    enabled: Boolean(settings.enabled),
    employerRewardEtb: Math.max(0, Number(settings.employerRewardEtb) || 0),
    workerRewardEtb: Math.max(0, Number(settings.workerRewardEtb) || 0),
    maxRewardsPerUser: Math.max(1, Math.min(100, Number(settings.maxRewardsPerUser) || 10)),
    requireVerifiedCompletion: Boolean(settings.requireVerifiedCompletion),
    eligibilityNoteEn: settings.eligibilityNoteEn.trim(),
    eligibilityNoteAm: settings.eligibilityNoteAm.trim(),
    updatedByUid: user.uid,
    updatedAt: serverTimestamp(),
  });
}

export async function getOrCreateMyReferralCode(
  ownerName: string,
  ownerRole: 'employer' | 'worker',
): Promise<ReferralCodeRecord> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  const q = query(collection(db, 'referralCodes'), where('ownerUid', '==', user.uid), limit(1));
  const snap = await getDocs(q);
  if (!snap.empty) {
    const d = snap.docs[0];
    return { ...(d.data() as ReferralCodeRecord), id: d.id };
  }
  const code = generateReferralCode(user.uid, ownerName);
  const record: ReferralCodeRecord = {
    id: code,
    code,
    ownerUid: user.uid,
    ownerName: ownerName.trim() || 'Maraki Member',
    ownerRole,
    totalReferrals: 0,
    approvedRewardsCount: 0,
    active: true,
  };
  await setDoc(doc(db, 'referralCodes', code), {
    ...record,
    createdAt: serverTimestamp(),
  });
  return record;
}

export async function fetchReferralCodeByCode(code: string): Promise<ReferralCodeRecord | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  const snap = await getDoc(doc(db, 'referralCodes', normalized));
  if (!snap.exists()) return null;
  return { ...(snap.data() as ReferralCodeRecord), id: snap.id };
}

export async function fetchAllReferralRecords(): Promise<ReferralRecord[]> {
  const q = query(collection(db, 'referralRecords'), orderBy('createdAt', 'desc'), limit(150));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralRecord, 'id'>) }));
}

export async function fetchMyReferralRecords(uid: string): Promise<ReferralRecord[]> {
  const [asReferrer, asReferred] = await Promise.all([
    getDocs(query(collection(db, 'referralRecords'), where('referrerUid', '==', uid), limit(50))),
    getDocs(query(collection(db, 'referralRecords'), where('referredUid', '==', uid), limit(10))),
  ]);
  const map = new Map<string, ReferralRecord>();
  for (const d of [...asReferrer.docs, ...asReferred.docs]) {
    map.set(d.id, { id: d.id, ...(d.data() as Omit<ReferralRecord, 'id'>) });
  }
  return Array.from(map.values());
}

export async function submitReferralRecord(input: {
  referralCode: string;
  referrerUid: string;
  referrerName: string;
  referrerRole: 'employer' | 'worker';
  referredName: string;
  referredRole: 'employer' | 'worker';
  rewardAmountEtb: number;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  if (input.referrerUid === user.uid) throw new Error('Self-referral is not allowed.');
  await setDoc(doc(db, 'referralRecords', user.uid), {
    referralCode: input.referralCode.trim().toUpperCase(),
    referrerUid: input.referrerUid,
    referrerName: input.referrerName,
    referrerRole: input.referrerRole,
    referredUid: user.uid,
    referredName: input.referredName,
    referredRole: input.referredRole,
    rewardAmountEtb: Math.max(0, Number(input.rewardAmountEtb) || 0),
    status: 'submitted',
    fraudCheckNote: 'Self-referral and duplicate doc-ID check passed.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function adminUpdateReferralRecord(
  id: string,
  status: ReferralRecord['status'],
  adminNotes: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  await updateDoc(doc(db, 'referralRecords', id), {
    status,
    adminNotes: adminNotes.trim(),
    reviewedByUid: user.uid,
    updatedAt: serverTimestamp(),
  });
  await logAutomationAudit({
    module: 'referrals',
    action: `referral_${status}`,
    targetId: id,
    details: `Referral ${id} marked ${status}.`,
    automated: false,
  });
}

// ---------------------------------------------------------------------------
// Multi-Branch Management & Staff RBAC Assignments
// ---------------------------------------------------------------------------
export async function fetchBranches(): Promise<BranchRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'branches'));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BranchRecord, 'id'>) }));
  } catch {
    return [];
  }
}

export async function saveBranch(
  branch: Omit<BranchRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const clean = {
    code: branch.code.trim().toUpperCase(),
    name: branch.name.trim(),
    region: branch.region.trim(),
    city: branch.city.trim(),
    ...(branch.subCity ? { subCity: branch.subCity.trim() } : {}),
    address: branch.address.trim(),
    ...(branch.phone ? { phone: branch.phone.trim() } : {}),
    ...(branch.managerUid ? { managerUid: branch.managerUid.trim() } : {}),
    ...(branch.managerName ? { managerName: branch.managerName.trim() } : {}),
    active: Boolean(branch.active),
    updatedAt: serverTimestamp(),
  };
  if (existingId) {
    await updateDoc(doc(db, 'branches', existingId), clean);
    return existingId;
  }
  const ref = await addDoc(collection(db, 'branches'), {
    ...clean,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function fetchStaffAssignments(): Promise<StaffAssignmentRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'staffAssignments'));
    return snap.docs.map((d) => ({ ...(d.data() as StaffAssignmentRecord), id: d.id }));
  } catch {
    return [];
  }
}

export async function fetchMyStaffAssignment(uid: string): Promise<StaffAssignmentRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'staffAssignments', uid));
    if (!snap.exists()) return null;
    return { ...(snap.data() as StaffAssignmentRecord), id: snap.id };
  } catch {
    return null;
  }
}

export async function saveStaffAssignment(
  assignment: Omit<StaffAssignmentRecord, 'id' | 'assignedByUid' | 'updatedAt'>,
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  await setDoc(doc(db, 'staffAssignments', assignment.uid.trim()), {
    uid: assignment.uid.trim(),
    email: assignment.email.trim(),
    fullName: assignment.fullName.trim(),
    staffRole: assignment.staffRole,
    ...(assignment.branchId ? { branchId: assignment.branchId } : {}),
    active: Boolean(assignment.active),
    assignedByUid: user.uid,
    updatedAt: serverTimestamp(),
  });
  await logAutomationAudit({
    module: 'branches',
    action: 'assign_staff_role',
    targetId: assignment.uid,
    details: `Assigned ${assignment.staffRole} to ${assignment.email}`,
    automated: false,
  });
}
