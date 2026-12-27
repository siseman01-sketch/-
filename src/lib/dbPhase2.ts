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
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  ConversationMessageRecord,
  ConversationRecord,
  EmployerProfile,
  EmploymentType,
  HiringRequestRecord,
  HiringRequestStatus,
  InterviewMethod,
  InterviewScheduleRecord,
  InterviewStatus,
  MatchingResultRecord,
  NotificationKind,
  NotificationRecord,
  ProfileReportRecord,
  PublicWorker,
  ReportStatus,
  WorkerAvailabilityRecord,
  WorkerAvailabilityStatus,
  WorkerFavoriteRecord,
} from './types';

function sortByTimestampDesc<T extends { createdAt?: unknown; updatedAt?: unknown }>(items: T[]): T[] {
  const toMs = (val: unknown): number => {
    if (!val) return 0;
    if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
      return (val as { toMillis: () => number }).toMillis();
    }
    if (typeof val === 'number') return val;
    return 0;
  };
  return [...items].sort((a, b) => toMs(b.updatedAt ?? b.createdAt) - toMs(a.updatedAt ?? a.createdAt));
}

// ---------------- Employer Profiles ----------------

export async function getEmployerProfile(uid: string): Promise<EmployerProfile | null> {
  const path = `employerProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'employerProfiles', uid));
    if (!snap.exists()) return null;
    return snap.data() as EmployerProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveEmployerProfile(
  uid: string,
  input: Omit<EmployerProfile, 'uid' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `employerProfiles/${uid}`;
  try {
    const ref = doc(db, 'employerProfiles', uid);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        displayName: input.displayName.slice(0, 120),
        phone: (input.phone || '').slice(0, 30),
        city: (input.city || '').slice(0, 80),
        subCity: (input.subCity || '').slice(0, 80),
        householdSize: (input.householdSize || '').slice(0, 40),
        preferredModel: input.preferredModel,
        notes: (input.notes || '').slice(0, 600),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        displayName: input.displayName.slice(0, 120),
        phone: (input.phone || '').slice(0, 30),
        city: (input.city || '').slice(0, 80),
        subCity: (input.subCity || '').slice(0, 80),
        householdSize: (input.householdSize || '').slice(0, 40),
        preferredModel: input.preferredModel,
        notes: (input.notes || '').slice(0, 600),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------- Worker Availability ----------------

export async function getWorkerAvailability(workerId: string): Promise<WorkerAvailabilityRecord | null> {
  const path = `workerAvailability/${workerId}`;
  try {
    const snap = await getDoc(doc(db, 'workerAvailability', workerId));
    if (!snap.exists()) return null;
    return snap.data() as WorkerAvailabilityRecord;
  } catch (error) {
    console.warn('Could not fetch worker availability:', error);
    return null;
  }
}

export async function saveWorkerAvailability(input: {
  workerId: string;
  status: WorkerAvailabilityStatus;
  days: string[];
  shiftWindow?: string;
  preferredStartDate?: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in first.');
  const path = `workerAvailability/${input.workerId}`;
  try {
    await setDoc(doc(db, 'workerAvailability', input.workerId), {
      workerId: input.workerId,
      userId: uid,
      status: input.status,
      days: input.days.slice(0, 7),
      shiftWindow: (input.shiftWindow || '').slice(0, 80),
      preferredStartDate: (input.preferredStartDate || '').slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------- Notifications ----------------

export async function createNotification(input: {
  recipientUid: string;
  titleEn: string;
  titleAm: string;
  bodyEn: string;
  bodyAm: string;
  kind: NotificationKind;
  linkRoute: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = 'notifications';
  try {
    await addDoc(collection(db, path), {
      recipientUid: input.recipientUid,
      senderUid: uid,
      titleEn: input.titleEn.slice(0, 120),
      titleAm: input.titleAm.slice(0, 150),
      bodyEn: input.bodyEn.slice(0, 400),
      bodyAm: input.bodyAm.slice(0, 500),
      kind: input.kind,
      linkRoute: input.linkRoute.startsWith('/') ? input.linkRoute.slice(0, 80) : '/',
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Non-blocking notification failure should not break primary flow
    console.warn('Could not create notification:', error);
  }
}

export async function fetchMyNotifications(uid: string): Promise<NotificationRecord[]> {
  const path = 'notifications';
  try {
    const q = query(collection(db, path), where('recipientUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return sortByTimestampDesc(
      snap.docs.map((d) => ({ ...(d.data() as NotificationRecord), id: d.id })),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(items: NotificationRecord[]): Promise<void> {
  const unread = items.filter((n) => !n.isRead && n.id);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const item of unread.slice(0, 50)) {
      if (item.id) {
        batch.update(doc(db, 'notifications', item.id), { isRead: true });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

// ---------------- Saved Favorites ----------------

export function favoriteDocId(employerUid: string, workerId: string): string {
  return `${employerUid}_${workerId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

export async function fetchMyFavorites(employerUid: string): Promise<WorkerFavoriteRecord[]> {
  const path = 'workerFavorites';
  try {
    const q = query(collection(db, path), where('employerUid', '==', employerUid), limit(50));
    const snap = await getDocs(q);
    return sortByTimestampDesc(
      snap.docs.map((d) => ({ ...(d.data() as WorkerFavoriteRecord), id: d.id })),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addWorkerFavorite(worker: PublicWorker): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in first.');
  const id = favoriteDocId(uid, worker.id);
  const path = `workerFavorites/${id}`;
  try {
    await setDoc(doc(db, 'workerFavorites', id), {
      employerUid: uid,
      workerId: worker.id,
      workerDisplayName: worker.displayName.slice(0, 120),
      profession: worker.profession.slice(0, 80),
      city: `${worker.subCity}, ${worker.city}`.slice(0, 80),
      employmentType: worker.employmentType,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeWorkerFavorite(workerId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in first.');
  const id = favoriteDocId(uid, workerId);
  const path = `workerFavorites/${id}`;
  try {
    await deleteDoc(doc(db, 'workerFavorites', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------- Hiring Requests ----------------

export async function createHiringRequest(input: {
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
  workSchedule: HiringRequestRecord['workSchedule'];
  accommodation?: string;
  additionalRequirements?: string;
  matchSummary?: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in first.');
  const path = 'hiringRequests';
  try {
    const payload: Record<string, unknown> = {
      employerUid: uid,
      employerName: input.employerName.slice(0, 120),
      serviceCategory: input.serviceCategory.slice(0, 100),
      workerType: input.workerType,
      workLocation: input.workLocation.slice(0, 150),
      jobDescription: input.jobDescription.slice(0, 1500),
      salaryRange: input.salaryRange.slice(0, 80),
      workSchedule: input.workSchedule,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.workerId) payload.workerId = input.workerId.slice(0, 128);
    if (input.workerOwnerUid) payload.workerOwnerUid = input.workerOwnerUid.slice(0, 128);
    if (input.workerDisplayName) payload.workerDisplayName = input.workerDisplayName.slice(0, 120);
    if (input.startDate) payload.startDate = input.startDate.slice(0, 40);
    if (input.accommodation) payload.accommodation = input.accommodation.slice(0, 200);
    if (input.additionalRequirements) payload.additionalRequirements = input.additionalRequirements.slice(0, 600);
    if (input.matchSummary) payload.matchSummary = input.matchSummary.slice(0, 500);

    const ref = await addDoc(collection(db, path), payload);

    if (input.workerOwnerUid) {
      await createNotification({
        recipientUid: input.workerOwnerUid,
        titleEn: 'New Hiring Request',
        titleAm: 'አዲስ የቅጥር ጥያቄ',
        bodyEn: `${input.employerName} sent a request for ${input.serviceCategory} in ${input.workLocation}.`,
        bodyAm: `${input.employerName} በ${input.workLocation} ለ${input.serviceCategory} የቅጥር ጥያቄ ልከዋል።`,
        kind: 'hiring_request',
        linkRoute: '/worker-dashboard',
      });
    }

    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchEmployerHiringRequests(employerUid: string): Promise<HiringRequestRecord[]> {
  const path = 'hiringRequests';
  try {
    const q = query(collection(db, path), where('employerUid', '==', employerUid), limit(50));
    const snap = await getDocs(q);
    return sortByTimestampDesc(
      snap.docs.map((d) => ({ ...(d.data() as HiringRequestRecord), id: d.id })),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchWorkerHiringRequests(workerOwnerUid: string): Promise<HiringRequestRecord[]> {
  const path = 'hiringRequests';
  try {
    const q = query(collection(db, path), where('workerOwnerUid', '==', workerOwnerUid), limit(50));
    const snap = await getDocs(q);
    return sortByTimestampDesc(
      snap.docs.map((d) => ({ ...(d.data() as HiringRequestRecord), id: d.id })),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateHiringRequestStatusByEmployer(
  requestId: string,
  status: 'cancelled' | 'interview_scheduled' | 'completed',
): Promise<void> {
  const path = `hiringRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'hiringRequests', requestId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateHiringRequestStatusByWorker(
  req: HiringRequestRecord,
  status: 'accepted' | 'rejected',
): Promise<void> {
  if (!req.id) return;
  const path = `hiringRequests/${req.id}`;
  try {
    await updateDoc(doc(db, 'hiringRequests', req.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientUid: req.employerUid,
      titleEn: status === 'accepted' ? 'Hiring Request Accepted' : 'Hiring Request Declined',
      titleAm: status === 'accepted' ? 'የቅጥር ጥያቄ ተቀባይነት አግኝቷል' : 'የቅጥር ጥያቄ ተቀባይነት አላገኘም',
      bodyEn: `${req.workerDisplayName || 'The worker'} ${status} your request for ${req.serviceCategory}.`,
      bodyAm: `${req.workerDisplayName || 'ሠራተኛው'} ለ${req.serviceCategory} ያቀረቡትን ጥያቄ ${status === 'accepted' ? 'ተቀብለዋል' : 'ውድቅ አድርገዋል'}።`,
      kind: 'hiring_request',
      linkRoute: '/employer-dashboard',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminFetchAllHiringRequests(): Promise<HiringRequestRecord[]> {
  const path = 'hiringRequests';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return sortByTimestampDesc(
      snap.docs.map((d) => ({ ...(d.data() as HiringRequestRecord), id: d.id })),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateHiringRequest(
  requestId: string,
  updates: {
    status: HiringRequestStatus;
    adminNotes?: string;
    workerId?: string;
    workerOwnerUid?: string;
    workerDisplayName?: string;
    matchSummary?: string;
  },
  notifyEmployerUid?: string,
): Promise<void> {
  const path = `hiringRequests/${requestId}`;
  try {
    const payload: Record<string, unknown> = {
      status: updates.status,
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.adminNotes === 'string') payload.adminNotes = updates.adminNotes.slice(0, 500);
    if (updates.workerId) payload.workerId = updates.workerId.slice(0, 128);
    if (updates.workerOwnerUid) payload.workerOwnerUid = updates.workerOwnerUid.slice(0, 128);
    if (updates.workerDisplayName) payload.workerDisplayName = updates.workerDisplayName.slice(0, 120);
    if (updates.matchSummary) payload.matchSummary = updates.matchSummary.slice(0, 500);

    await updateDoc(doc(db, 'hiringRequests', requestId), payload);

    if (notifyEmployerUid) {
      await createNotification({
        recipientUid: notifyEmployerUid,
        titleEn: 'Hiring Request Updated',
        titleAm: 'የቅጥር ጥያቄ ሁኔታ ተዘምኗል',
        bodyEn: `Your hiring request status is now ${updates.status.replace(/_/g, ' ')}.`,
        bodyAm: `የቅጥር ጥያቄዎ ሁኔታ ወደ ${updates.status.replace(/_/g, ' ')} ተዘምኗል።`,
        kind: 'hiring_request',
        linkRoute: '/employer-dashboard',
      });
    }
    if (updates.workerOwnerUid && updates.status === 'matched') {
      await createNotification({
        recipientUid: updates.workerOwnerUid,
        titleEn: 'You Were Matched to a Request',
        titleAm: 'ለአዲስ የቅጥር ጥያቄ ተመድበዋል',
        bodyEn: 'Maraki administration assigned you to a hiring request. Open your dashboard to review.',
        bodyAm: 'የማራኪ አስተዳደር ለአዲስ የቅጥር ጥያቄ መድቦዎታል። ለመመልከት ዳሽቦርድዎን ይክፈቱ።',
        kind: 'hiring_request',
        linkRoute: '/worker-dashboard',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------- Interviews ----------------

export async function createInterview(input: {
  hiringRequestId?: string;
  employerName: string;
  workerId: string;
  workerOwnerUid?: string;
  workerName: string;
  scheduledDate: string;
  scheduledTime: string;
  method: InterviewMethod;
  locationOrLink?: string;
  notes?: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in first.');
  const path = 'interviews';
  try {
    const payload: Record<string, unknown> = {
      employerUid: uid,
      employerName: input.employerName.slice(0, 120),
      workerId: input.workerId.slice(0, 128),
      workerName: input.workerName.slice(0, 120),
      scheduledDate: input.scheduledDate.slice(0, 30),
      scheduledTime: input.scheduledTime.slice(0, 20),
      method: input.method,
      status: 'requested',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.hiringRequestId) payload.hiringRequestId = input.hiringRequestId.slice(0, 128);
    if (input.workerOwnerUid) payload.workerOwnerUid = input.workerOwnerUid.slice(0, 128);
    if (input.locationOrLink) payload.locationOrLink = input.locationOrLink.slice(0, 300);
    if (input.notes) payload.notes = input.notes.slice(0, 600);

    const ref = await addDoc(collection(db, path), payload);

    if (input.hiringRequestId) {
      await updateHiringRequestStatusByEmployer(input.hiringRequestId, 'interview_scheduled').catch(() => {});
    }

    if (input.workerOwnerUid) {
      await createNotification({
        recipientUid: input.workerOwnerUid,
        titleEn: 'New Interview Invitation',
        titleAm: 'አዲስ የቃለ-መጠይቅ ግብዣ',
        bodyEn: `${input.employerName} requested an interview on ${input.scheduledDate} at ${input.scheduledTime}.`,
        bodyAm: `${input.employerName} በ${input.scheduledDate} ከ${input.scheduledTime} ቃለ-መጠይቅ ጠይቀዋል።`,
        kind: 'interview',
        linkRoute: '/worker-dashboard',
      });
    }

    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchEmployerInterviews(employerUid: string): Promise<InterviewScheduleRecord[]> {
  const path = 'interviews';
  try {
    const q = query(collection(db, path), where('employerUid', '==', employerUid), limit(50));
    const snap = await getDocs(q);
    return sortByTimestampDesc(
      snap.docs.map((d) => ({ ...(d.data() as InterviewScheduleRecord), id: d.id })),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchWorkerInterviews(workerOwnerUid: string): Promise<InterviewScheduleRecord[]> {
  const path = 'interviews';
  try {
    const q = query(collection(db, path), where('workerOwnerUid', '==', workerOwnerUid), limit(50));
    const snap = await getDocs(q);
    return sortByTimestampDesc(
      snap.docs.map((d) => ({ ...(d.data() as InterviewScheduleRecord), id: d.id })),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateInterviewByEmployer(
  interviewId: string,
  updates: Partial<Pick<InterviewScheduleRecord, 'scheduledDate' | 'scheduledTime' | 'method' | 'locationOrLink' | 'notes' | 'status'>>,
  notifyWorkerUid?: string,
): Promise<void> {
  const path = `interviews/${interviewId}`;
  try {
    await updateDoc(doc(db, 'interviews', interviewId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    if (notifyWorkerUid && updates.status) {
      await createNotification({
        recipientUid: notifyWorkerUid,
        titleEn: `Interview ${updates.status.replace(/_/g, ' ')}`,
        titleAm: 'የቃለ-መጠይቅ ሁኔታ ተዘምኗል',
        bodyEn: `The employer updated your interview status to ${updates.status.replace(/_/g, ' ')}.`,
        bodyAm: `አሠሪው የቃለ-መጠይቅ ሁኔታውን ወደ ${updates.status.replace(/_/g, ' ')} ዘምነዋል።`,
        kind: 'interview',
        linkRoute: '/worker-dashboard',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateInterviewByWorker(
  interview: InterviewScheduleRecord,
  status: 'confirmed' | 'declined' | 'reschedule_requested',
  notes?: string,
): Promise<void> {
  if (!interview.id) return;
  const path = `interviews/${interview.id}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (typeof notes === 'string') payload.notes = notes.slice(0, 600);
    await updateDoc(doc(db, 'interviews', interview.id), payload);

    await createNotification({
      recipientUid: interview.employerUid,
      titleEn: `Interview ${status.replace(/_/g, ' ')}`,
      titleAm: 'የቃለ-መጠይቅ ምላሽ',
      bodyEn: `${interview.workerName} updated the interview for ${interview.scheduledDate} (${status.replace(/_/g, ' ')}).`,
      bodyAm: `${interview.workerName} ለ${interview.scheduledDate} የተያዘውን ቃለ-መጠይቅ ሁኔታ ዘምነዋል።`,
      kind: 'interview',
      linkRoute: '/employer-dashboard',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminFetchAllInterviews(): Promise<InterviewScheduleRecord[]> {
  const path = 'interviews';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return sortByTimestampDesc(
      snap.docs.map((d) => ({ ...(d.data() as InterviewScheduleRecord), id: d.id })),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateInterview(
  interviewId: string,
  status: InterviewStatus,
  notes?: string,
): Promise<void> {
  const path = `interviews/${interviewId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (typeof notes === 'string') payload.notes = notes.slice(0, 600);
    await updateDoc(doc(db, 'interviews', interviewId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------- Conversations & Messages ----------------

export async function fetchMyConversations(uid: string): Promise<ConversationRecord[]> {
  const path = 'conversations';
  try {
    const q = query(collection(db, path), where('participants', 'array-contains', uid), limit(50));
    const snap = await getDocs(q);
    return sortByTimestampDesc(
      snap.docs.map((d) => ({ ...(d.data() as ConversationRecord), id: d.id })),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getOrCreateConversation(input: {
  employerUid: string;
  employerName: string;
  workerUid: string;
  workerName: string;
  subject: string;
}): Promise<string> {
  const existingList = await fetchMyConversations(auth.currentUser?.uid || input.employerUid);
  const found = existingList.find(
    (c) => c.employerUid === input.employerUid && c.workerUid === input.workerUid && c.id,
  );
  if (found?.id) return found.id;

  const path = 'conversations';
  try {
    const ref = await addDoc(collection(db, path), {
      participants: [input.employerUid, input.workerUid],
      employerUid: input.employerUid,
      employerName: input.employerName.slice(0, 120),
      workerUid: input.workerUid,
      workerName: input.workerName.slice(0, 120),
      subject: input.subject.slice(0, 120),
      lastMessagePreview: '',
      lastSenderUid: '',
      unreadForUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchConversationMessages(conversationId: string): Promise<ConversationMessageRecord[]> {
  const path = `conversations/${conversationId}/messages`;
  try {
    const q = query(collection(db, 'conversations', conversationId, 'messages'), orderBy('createdAt', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as ConversationMessageRecord), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function sendConversationMessage(
  conversation: ConversationRecord,
  senderName: string,
  body: string,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !conversation.id) throw new Error('Unable to send message.');
  const trimmed = body.trim().slice(0, 1500);
  if (!trimmed) return;
  const recipientUid = conversation.participants.find((p) => p !== uid) || '';

  const path = `conversations/${conversation.id}/messages`;
  try {
    await addDoc(collection(db, 'conversations', conversation.id, 'messages'), {
      senderUid: uid,
      senderName: senderName.slice(0, 120),
      body: trimmed,
      createdAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'conversations', conversation.id), {
      lastMessagePreview: trimmed.slice(0, 200),
      lastSenderUid: uid,
      unreadForUid: recipientUid,
      updatedAt: serverTimestamp(),
    });

    if (recipientUid) {
      await createNotification({
        recipientUid,
        titleEn: `New Message from ${senderName}`,
        titleAm: `ከ${senderName} አዲስ መልዕክት`,
        bodyEn: trimmed.slice(0, 160),
        bodyAm: trimmed.slice(0, 160),
        kind: 'message',
        linkRoute: recipientUid === conversation.employerUid ? '/employer-dashboard' : '/worker-dashboard',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markConversationRead(conversationId: string): Promise<void> {
  const path = `conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      unreadForUid: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Could not mark conversation read:', error);
  }
}

// ---------------- Profile Reports ----------------

export async function submitProfileReport(input: {
  workerId: string;
  workerDisplayName: string;
  reason: string;
  details: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in to report a profile.');
  const path = 'profileReports';
  try {
    const ref = await addDoc(collection(db, path), {
      reporterUid: uid,
      workerId: input.workerId.slice(0, 128),
      workerDisplayName: input.workerDisplayName.slice(0, 120),
      reason: input.reason.slice(0, 120),
      details: input.details.slice(0, 1000),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminFetchAllReports(): Promise<ProfileReportRecord[]> {
  const path = 'profileReports';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return sortByTimestampDesc(
      snap.docs.map((d) => ({ ...(d.data() as ProfileReportRecord), id: d.id })),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateReport(
  reportId: string,
  status: ReportStatus,
  adminNotes: string,
): Promise<void> {
  const path = `profileReports/${reportId}`;
  try {
    await updateDoc(doc(db, 'profileReports', reportId), {
      status,
      adminNotes: adminNotes.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------- Matching Results ----------------

export async function saveMatchingResult(input: {
  category?: string;
  city?: string;
  matchedCount: number;
  summary: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = 'matchingResults';
  try {
    await addDoc(collection(db, path), {
      employerUid: uid,
      category: (input.category || '').slice(0, 100),
      city: (input.city || '').slice(0, 80),
      matchedCount: Math.max(0, Math.min(500, Math.round(input.matchedCount))),
      summary: input.summary.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Could not log matching activity:', error);
  }
}

export async function adminFetchAllMatchingResults(): Promise<MatchingResultRecord[]> {
  const path = 'matchingResults';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return sortByTimestampDesc(
      snap.docs.map((d) => ({ ...(d.data() as MatchingResultRecord), id: d.id })),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
