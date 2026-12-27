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
  ApplicationStatus,
  ApprovalStatus,
  ContactInquiryRecord,
  InquiryStatus,
  JobApplicationRecord,
  PublicWorker,
  ServiceCategoryItem,
  SiteContentRecord,
  UserAccount,
  UserRole,
  VerificationCheckType,
  VerificationRecord,
  VerificationStatus,
  WorkerProfilePrivate,
} from './types';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'siseman01@gmail.com';

export async function checkIsAdminUser(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  if (emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function getUserAccount(uid: string): Promise<UserAccount | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserAccount;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertUserAccount(input: {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  location?: string;
  role?: Exclude<UserRole, 'admin'>;
}): Promise<UserAccount> {
  const path = `users/${input.uid}`;
  try {
    const existing = await getDoc(doc(db, 'users', input.uid));
    if (existing.exists()) {
      const updates: Record<string, unknown> = {
        fullName: input.fullName.slice(0, 120),
        updatedAt: serverTimestamp(),
      };
      if (typeof input.phone === 'string') updates.phone = input.phone.slice(0, 30);
      if (typeof input.location === 'string') updates.location = input.location.slice(0, 120);
      await updateDoc(doc(db, 'users', input.uid), updates);
      const updated = await getDoc(doc(db, 'users', input.uid));
      return updated.data() as UserAccount;
    }

    const payload = {
      uid: input.uid,
      fullName: input.fullName.slice(0, 120),
      email: input.email.slice(0, 200),
      phone: (input.phone || '').slice(0, 30),
      location: (input.location || '').slice(0, 120),
      role: input.role || 'employer',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', input.uid), payload);
    return { ...payload, role: payload.role };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublicWorkers(): Promise<PublicWorker[]> {
  const path = 'publicWorkers';
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<PublicWorker, 'id'>), id: d.id }));
  } catch (error) {
    console.warn('Could not fetch public workers yet:', error);
    return [];
  }
}

export async function fetchServiceCategories(): Promise<ServiceCategoryItem[]> {
  const path = 'serviceCategories';
  try {
    const q = query(collection(db, path), orderBy('sortOrder', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as ServiceCategoryItem), id: d.id }));
  } catch (error) {
    console.warn('Could not fetch service categories:', error);
    return [];
  }
}

export async function fetchSiteContent(): Promise<SiteContentRecord[]> {
  const path = 'siteContent';
  try {
    const q = query(collection(db, path), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as SiteContentRecord), id: d.id }));
  } catch (error) {
    console.warn('Could not fetch site content:', error);
    return [];
  }
}

export async function submitWorkerProfile(
  data: Omit<WorkerProfilePrivate, 'id' | 'userId' | 'approvalStatus' | 'verificationStatus' | 'adminNotes' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in first.');
  const path = 'workerProfiles';
  try {
    const payload: Record<string, unknown> = {
      userId: uid,
      fullName: data.fullName.slice(0, 120),
      photoUrl: (data.photoUrl || '').slice(0, 500),
      phone: data.phone.slice(0, 30),
      city: data.city.slice(0, 80),
      subCity: data.subCity.slice(0, 80),
      profession: data.profession.slice(0, 80),
      serviceGroup: data.serviceGroup,
      skills: data.skills.slice(0, 15),
      experienceYears: Number(data.experienceYears),
      languages: data.languages.slice(0, 10),
      availability: data.availability,
      expectedSalary: data.expectedSalary.slice(0, 80),
      bio: data.bio.slice(0, 1000),
      employmentType: data.employmentType,
      approvalStatus: 'pending',
      verificationStatus: 'unverified',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof data.expectedSalaryMin === 'number' && !Number.isNaN(data.expectedSalaryMin)) {
      payload.expectedSalaryMin = data.expectedSalaryMin;
    }
    if (typeof data.expectedSalaryMax === 'number' && !Number.isNaN(data.expectedSalaryMax)) {
      payload.expectedSalaryMax = data.expectedSalaryMax;
    }
    const ref = await addDoc(collection(db, path), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMyWorkerProfile(
  profileId: string,
  data: Omit<WorkerProfilePrivate, 'id' | 'userId' | 'approvalStatus' | 'verificationStatus' | 'adminNotes' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `workerProfiles/${profileId}`;
  try {
    const payload: Record<string, unknown> = {
      fullName: data.fullName.slice(0, 120),
      photoUrl: (data.photoUrl || '').slice(0, 500),
      phone: data.phone.slice(0, 30),
      city: data.city.slice(0, 80),
      subCity: data.subCity.slice(0, 80),
      profession: data.profession.slice(0, 80),
      serviceGroup: data.serviceGroup,
      skills: data.skills.slice(0, 15),
      experienceYears: Number(data.experienceYears),
      languages: data.languages.slice(0, 10),
      availability: data.availability,
      expectedSalary: data.expectedSalary.slice(0, 80),
      bio: data.bio.slice(0, 1000),
      employmentType: data.employmentType,
      approvalStatus: 'pending',
      verificationStatus: 'unverified',
      updatedAt: serverTimestamp(),
    };
    if (typeof data.expectedSalaryMin === 'number' && !Number.isNaN(data.expectedSalaryMin)) {
      payload.expectedSalaryMin = data.expectedSalaryMin;
    }
    if (typeof data.expectedSalaryMax === 'number' && !Number.isNaN(data.expectedSalaryMax)) {
      payload.expectedSalaryMax = data.expectedSalaryMax;
    }
    await updateDoc(doc(db, 'workerProfiles', profileId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchMyWorkerProfiles(uid: string): Promise<WorkerProfilePrivate[]> {
  const path = 'workerProfiles';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as WorkerProfilePrivate), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitJobApplication(
  data: Omit<JobApplicationRecord, 'id' | 'userId' | 'status' | 'adminNotes' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in first.');
  const path = 'jobApplications';
  try {
    const ref = await addDoc(collection(db, path), {
      userId: uid,
      fullName: data.fullName.slice(0, 120),
      phone: data.phone.slice(0, 30),
      email: (data.email || '').slice(0, 200),
      address: data.address.slice(0, 200),
      desiredCategory: data.desiredCategory.slice(0, 80),
      experience: data.experience.slice(0, 600),
      skills: data.skills.slice(0, 400),
      education: data.education.slice(0, 200),
      languages: data.languages.slice(0, 200),
      availability: data.availability,
      cvFileId: (data.cvFileId || '').slice(0, 200),
      cvFileName: (data.cvFileName || '').slice(0, 180),
      photoFileId: (data.photoFileId || '').slice(0, 200),
      photoFileName: (data.photoFileName || '').slice(0, 180),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchMyJobApplications(uid: string): Promise<JobApplicationRecord[]> {
  const path = 'jobApplications';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as JobApplicationRecord), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitContactInquiryFirestore(
  data: Omit<ContactInquiryRecord, 'id' | 'userId' | 'status' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required for direct account tracking.');
  const path = 'contactInquiries';
  try {
    const ref = await addDoc(collection(db, path), {
      userId: uid,
      inquiryType: data.inquiryType,
      fullName: data.fullName.slice(0, 120),
      phone: data.phone.slice(0, 30),
      email: (data.email || '').slice(0, 200),
      serviceCategory: (data.serviceCategory || '').slice(0, 100),
      employmentPreference: data.employmentPreference,
      location: (data.location || '').slice(0, 120),
      message: data.message.slice(0, 1500),
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------------- Admin Operations ----------------

export async function adminFetchAllUsers(): Promise<UserAccount[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserAccount);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFetchAllWorkerProfiles(): Promise<WorkerProfilePrivate[]> {
  const path = 'workerProfiles';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as WorkerProfilePrivate), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFetchAllApplications(): Promise<JobApplicationRecord[]> {
  const path = 'jobApplications';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as JobApplicationRecord), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFetchAllInquiries(): Promise<ContactInquiryRecord[]> {
  const path = 'contactInquiries';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as ContactInquiryRecord), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFetchVerificationRecords(): Promise<VerificationRecord[]> {
  const path = 'verificationRecords';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as VerificationRecord), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminReviewWorkerProfile(
  profile: WorkerProfilePrivate,
  decision: ApprovalStatus,
  verificationStatus: VerificationStatus,
  adminNotes: string,
): Promise<void> {
  if (!profile.id) return;
  const path = `workerProfiles/${profile.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'workerProfiles', profile.id), {
      approvalStatus: decision,
      verificationStatus,
      adminNotes: adminNotes.slice(0, 500),
      updatedAt: serverTimestamp(),
    });

    const publicRef = doc(db, 'publicWorkers', profile.id);
    if (decision === 'approved') {
      // Publish sanitized projection ONLY — zero phone, zero private notes
      const publicPayload: Record<string, unknown> = {
        sourceProfileId: profile.id,
        ownerUid: profile.userId,
        displayName: profile.fullName.slice(0, 120),
        photoUrl: (profile.photoUrl || '').slice(0, 500),
        city: profile.city.slice(0, 80),
        subCity: profile.subCity.slice(0, 80),
        profession: profile.profession.slice(0, 80),
        serviceGroup: profile.serviceGroup,
        skills: profile.skills.slice(0, 15),
        experienceYears: Number(profile.experienceYears),
        languages: profile.languages.slice(0, 10),
        availability: profile.availability,
        expectedSalary: profile.expectedSalary.slice(0, 80),
        bio: profile.bio.slice(0, 1000),
        employmentType: profile.employmentType,
        verificationStatus,
        isDemo: false,
        updatedAt: serverTimestamp(),
      };
      if (typeof profile.expectedSalaryMin === 'number' && !Number.isNaN(profile.expectedSalaryMin)) {
        publicPayload.expectedSalaryMin = profile.expectedSalaryMin;
      }
      if (typeof profile.expectedSalaryMax === 'number' && !Number.isNaN(profile.expectedSalaryMax)) {
        publicPayload.expectedSalaryMax = profile.expectedSalaryMax;
      }
      batch.set(publicRef, publicPayload);
    } else {
      batch.delete(publicRef);
    }

    await batch.commit();

    // Non-blocking profile approval notification to worker owner
    const adminUid = auth.currentUser?.uid;
    if (adminUid && profile.userId) {
      const labelEn =
        decision === 'approved'
          ? 'approved and published'
          : decision === 'suspended'
            ? 'temporarily suspended'
            : 'rejected';
      const labelAm =
        decision === 'approved'
          ? 'ጸድቆ ታትሟል'
          : decision === 'suspended'
            ? 'ለጊዜው ታግዷል'
            : 'ውድቅ ተደርጓል';
      addDoc(collection(db, 'notifications'), {
        recipientUid: profile.userId,
        senderUid: adminUid,
        titleEn: `Worker Profile ${decision.charAt(0).toUpperCase() + decision.slice(1)}`,
        titleAm: 'የሠራተኛ መገለጫ ውሳኔ',
        bodyEn: `Your worker profile (${profile.profession}) has been ${labelEn}.`,
        bodyAm: `የሠራተኛ መገለጫዎ (${profile.profession}) ${labelAm}።`,
        kind: 'profile_approval',
        linkRoute: '/worker-dashboard',
        isRead: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminUpdateApplicationStatus(
  applicationId: string,
  status: ApplicationStatus,
  adminNotes: string,
): Promise<void> {
  const path = `jobApplications/${applicationId}`;
  try {
    await updateDoc(doc(db, 'jobApplications', applicationId), {
      status,
      adminNotes: adminNotes.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateInquiryStatus(
  inquiryId: string,
  status: InquiryStatus,
): Promise<void> {
  const path = `contactInquiries/${inquiryId}`;
  try {
    await updateDoc(doc(db, 'contactInquiries', inquiryId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSaveServiceCategory(item: ServiceCategoryItem): Promise<void> {
  const id = item.id || item.slug;
  const path = `serviceCategories/${id}`;
  try {
    await setDoc(doc(db, 'serviceCategories', id), {
      slug: item.slug.slice(0, 80),
      group: item.group,
      titleEn: item.titleEn.slice(0, 100),
      titleAm: item.titleAm.slice(0, 120),
      descriptionEn: item.descriptionEn.slice(0, 400),
      descriptionAm: item.descriptionAm.slice(0, 500),
      sortOrder: Number(item.sortOrder),
      active: Boolean(item.active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteServiceCategory(id: string): Promise<void> {
  const path = `serviceCategories/${id}`;
  try {
    await deleteDoc(doc(db, 'serviceCategories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminSaveSiteContent(key: string, valueEn: string, valueAm: string): Promise<void> {
  const path = `siteContent/${key}`;
  try {
    await setDoc(doc(db, 'siteContent', key), {
      key: key.slice(0, 80),
      valueEn: valueEn.slice(0, 1500),
      valueAm: valueAm.slice(0, 1500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminAddVerificationRecord(input: {
  workerId: string;
  checkType: VerificationCheckType;
  status: 'pending' | 'verified' | 'rejected';
  notes: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin authentication required.');
  const path = 'verificationRecords';
  try {
    const ref = await addDoc(collection(db, path), {
      workerId: input.workerId,
      checkType: input.checkType,
      status: input.status,
      verifiedByUid: uid,
      notes: input.notes.slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminUpdateUserRole(uid: string, role: UserRole): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateUserSuspended(uid: string, suspended: boolean): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      suspended,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
