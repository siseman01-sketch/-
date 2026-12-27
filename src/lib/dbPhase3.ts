import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { DEFAULT_PAYMENT_SETTINGS, buildIdempotencyKey, calculatePaymentBreakdown, generateReferenceCode, isPaymentModelAllowed } from './payments';
import type {
  CommissionRecord,
  ContractHistoryRecord,
  ContractRecord,
  ContractStatus,
  CourseEnrollmentRecord,
  FinancialAuditLogRecord,
  NotificationPreferencesRecord,
  PaymentAttemptRecord,
  PaymentModel,
  PaymentProviderId,
  PaymentSettingsRecord,
  PaymentTransactionRecord,
  PayoutStatus,
  RefundRecord,
  RefundStatus,
  ReplacementObligationType,
  ReplacementRequestRecord,
  ReplacementStatus,
  ReviewRecord,
  ReviewReportRecord,
  TrainingCertificateRecord,
  TrainingCourseRecord,
  WorkerPayoutRecord,
} from './phase3Types';
import type { EmploymentType, HiringRequestRecord } from './types';

function requireVerifiedUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('You must be signed in.');
  return uid;
}

function cleanStr(val: string | undefined, max: number): string {
  return (val || '').trim().slice(0, max);
}

// =========================================================================
// 1. PAYMENT SETTINGS & IMMUTABLE AUDIT LOGS
// =========================================================================
export async function fetchPaymentSettings(): Promise<PaymentSettingsRecord> {
  try {
    const snap = await getDoc(doc(db, 'paymentSettings', 'global'));
    if (!snap.exists()) return DEFAULT_PAYMENT_SETTINGS;
    return {
      ...DEFAULT_PAYMENT_SETTINGS,
      ...(snap.data() as Partial<PaymentSettingsRecord>),
    };
  } catch {
    return DEFAULT_PAYMENT_SETTINGS;
  }
}

export async function adminSavePaymentSettings(
  next: Omit<PaymentSettingsRecord, 'updatedAt' | 'updatedByUid' | 'currency'>,
  previous: PaymentSettingsRecord,
  notes = '',
): Promise<void> {
  const uid = requireVerifiedUid();
  const email = auth.currentUser?.email || 'admin';
  try {
    const batch = writeBatch(db);
    const settingsRef = doc(db, 'paymentSettings', 'global');
    const nextPayload = {
      ...next,
      currency: 'ETB' as const,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    };
    batch.set(settingsRef, nextPayload);

    const logRef = doc(collection(db, 'financialAuditLogs'));
    batch.set(logRef, {
      actorUid: uid,
      actorEmail: cleanStr(email, 200),
      action: 'payment_settings_updated',
      entityType: 'paymentSettings',
      entityId: 'global',
      previousValue: JSON.stringify({
        marakiManagedEnabled: previous.marakiManagedEnabled,
        directWorkerEnabled: previous.directWorkerEnabled,
        allowIndependentOnMarakiModel: previous.allowIndependentOnMarakiModel,
        defaultMarakiFeeType: previous.defaultMarakiFeeType,
        defaultMarakiFeeValue: previous.defaultMarakiFeeValue,
        defaultDirectCommissionType: previous.defaultDirectCommissionType,
        defaultDirectCommissionValue: previous.defaultDirectCommissionValue,
        sandboxMode: previous.sandboxMode,
        categoryRatesJson: previous.categoryRatesJson,
      }).slice(0, 1500),
      newValue: JSON.stringify({
        marakiManagedEnabled: next.marakiManagedEnabled,
        directWorkerEnabled: next.directWorkerEnabled,
        allowIndependentOnMarakiModel: next.allowIndependentOnMarakiModel,
        defaultMarakiFeeType: next.defaultMarakiFeeType,
        defaultMarakiFeeValue: next.defaultMarakiFeeValue,
        defaultDirectCommissionType: next.defaultDirectCommissionType,
        defaultDirectCommissionValue: next.defaultDirectCommissionValue,
        sandboxMode: next.sandboxMode,
        categoryRatesJson: next.categoryRatesJson,
      }).slice(0, 1500),
      notes: cleanStr(notes, 400),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'paymentSettings/global');
  }
}

export async function adminFetchAuditLogs(maxCount = 60): Promise<FinancialAuditLogRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'financialAuditLogs'), limit(maxCount)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FinancialAuditLogRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'financialAuditLogs');
  }
}

async function writeAuditLog(
  action: string,
  entityType: string,
  entityId: string,
  previousValue: Record<string, unknown>,
  newValue: Record<string, unknown>,
  notes = '',
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await addDoc(collection(db, 'financialAuditLogs'), {
      actorUid: uid,
      actorEmail: cleanStr(auth.currentUser?.email || '', 200),
      action: cleanStr(action, 80),
      entityType: cleanStr(entityType, 60),
      entityId: cleanStr(entityId, 128),
      previousValue: JSON.stringify(previousValue).slice(0, 1500),
      newValue: JSON.stringify(newValue).slice(0, 1500),
      notes: cleanStr(notes, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Non-blocking audit log skipped:', err);
  }
}

async function emitNotification(
  recipientUid: string | undefined,
  kind: 'payment' | 'contract' | 'training' | 'review' | 'replacement' | 'security',
  titleEn: string,
  titleAm: string,
  bodyEn: string,
  bodyAm: string,
  linkRoute: string,
): Promise<void> {
  const senderUid = auth.currentUser?.uid;
  if (!recipientUid || !senderUid) return;
  if (!linkRoute.startsWith('/')) return;
  try {
    await addDoc(collection(db, 'notifications'), {
      recipientUid,
      senderUid,
      titleEn: cleanStr(titleEn, 120),
      titleAm: cleanStr(titleAm, 150),
      bodyEn: cleanStr(bodyEn, 400),
      bodyAm: cleanStr(bodyAm, 500),
      kind,
      linkRoute: cleanStr(linkRoute, 80),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Non-blocking Phase 3 notification skipped:', err);
  }
}

// =========================================================================
// 2. PAYMENT TRANSACTIONS, ATTEMPTS, REFUNDS, COMMISSIONS, PAYOUTS
// =========================================================================
export async function createPaymentTransaction(input: {
  paymentModel: PaymentModel;
  employmentType: EmploymentType;
  hiringRequestId?: string;
  contractId?: string;
  serviceCategory: string;
  employerName: string;
  workerId?: string;
  workerOwnerUid?: string;
  workerName?: string;
  grossAmountEtb: number;
  provider: PaymentProviderId;
  providerMode: 'sandbox' | 'manual_evidence';
  providerReference?: string;
  evidenceNote?: string;
  idempotencyBucket?: string;
  settings: PaymentSettingsRecord;
}): Promise<{ id: string; referenceCode: string; duplicate: boolean }> {
  const uid = requireVerifiedUid();
  const check = isPaymentModelAllowed(input.employmentType, input.paymentModel, input.settings);
  if (!check.allowed) {
    throw new Error(check.reason || 'Selected payment model is not permitted.');
  }
  if (!Number.isFinite(input.grossAmountEtb) || input.grossAmountEtb <= 0) {
    throw new Error('Payment amount must be greater than 0 ETB.');
  }

  const bucket = input.idempotencyBucket || new Date().toISOString().slice(0, 10);
  const idempotencyKey = buildIdempotencyKey(
    uid,
    input.hiringRequestId,
    input.paymentModel,
    input.grossAmountEtb,
    bucket,
  );
  // Deterministic doc ID enforces duplicate payment prevention at Firestore level
  const txRef = doc(db, 'paymentTransactions', idempotencyKey);
  const existing = await getDoc(txRef);
  if (existing.exists()) {
    // Record blocked duplicate attempt for auditability
    await addDoc(collection(db, 'paymentAttempts'), {
      transactionId: idempotencyKey,
      idempotencyKey,
      userUid: uid,
      provider: input.provider,
      amountEtb: input.grossAmountEtb,
      status: 'duplicate_blocked',
      message: 'Duplicate transaction blocked by idempotency key.',
      createdAt: serverTimestamp(),
    }).catch(() => {});
    return {
      id: idempotencyKey,
      referenceCode: String(existing.data().referenceCode || idempotencyKey),
      duplicate: true,
    };
  }

  const breakdown = calculatePaymentBreakdown(
    input.grossAmountEtb,
    input.paymentModel,
    input.serviceCategory,
    input.settings,
  );
  const referenceCode = generateReferenceCode('MRK-TX');

  const initialStatus =
    input.providerMode === 'manual_evidence' && input.providerReference?.trim()
      ? 'awaiting_verification'
      : 'pending';

  const payload: Record<string, unknown> = {
    idempotencyKey,
    referenceCode,
    paymentModel: input.paymentModel,
    employmentType: input.employmentType,
    serviceCategory: cleanStr(input.serviceCategory, 100),
    employerUid: uid,
    employerName: cleanStr(input.employerName, 120) || 'Employer',
    grossAmountEtb: breakdown.grossAmountEtb,
    feeType: breakdown.feeType,
    feeValue: breakdown.feeValue,
    marakiFeeEtb: breakdown.marakiFeeEtb,
    platformCommissionEtb: breakdown.platformCommissionEtb,
    workerPayableEtb: breakdown.workerPayableEtb,
    provider: input.provider,
    providerMode: input.providerMode,
    status: initialStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.hiringRequestId) payload.hiringRequestId = cleanStr(input.hiringRequestId, 128);
  if (input.contractId) payload.contractId = cleanStr(input.contractId, 128);
  if (input.workerId) payload.workerId = cleanStr(input.workerId, 128);
  if (input.workerOwnerUid) payload.workerOwnerUid = cleanStr(input.workerOwnerUid, 128);
  if (input.workerName) payload.workerName = cleanStr(input.workerName, 120);
  if (input.providerReference) payload.providerReference = cleanStr(input.providerReference, 120);
  if (input.evidenceNote) payload.evidenceNote = cleanStr(input.evidenceNote, 400);

  try {
    await setDoc(txRef, payload);
    await addDoc(collection(db, 'paymentAttempts'), {
      transactionId: idempotencyKey,
      idempotencyKey,
      userUid: uid,
      provider: input.provider,
      amountEtb: breakdown.grossAmountEtb,
      status: 'initiated',
      message:
        input.providerMode === 'sandbox'
          ? 'Sandbox payment initiated (no real money moved).'
          : 'Manual payment reference submitted awaiting admin verification.',
      createdAt: serverTimestamp(),
    }).catch(() => {});

    if (input.workerOwnerUid) {
      await emitNotification(
        input.workerOwnerUid,
        'payment',
        'Payment record created',
        'የክፍያ መዝገብ ተፈጥሯል',
        `A ${input.paymentModel === 'maraki_collected' ? 'Maraki-managed' : 'direct'} payment of ETB ${breakdown.grossAmountEtb} (${referenceCode}) is pending verification.`,
        `የብር ${breakdown.grossAmountEtb} (${referenceCode}) ክፍያ መዝገብ ማረጋገጫ በመጠባበቅ ላይ ነው።`,
        '/worker-dashboard',
      );
    }

    return { id: idempotencyKey, referenceCode, duplicate: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `paymentTransactions/${idempotencyKey}`);
  }
}

export async function submitPaymentEvidence(
  transactionId: string,
  providerReference: string,
  evidenceNote: string,
): Promise<void> {
  requireVerifiedUid();
  if (providerReference.trim().length < 3) {
    throw new Error('Please enter a valid transaction reference number.');
  }
  try {
    await updateDoc(doc(db, 'paymentTransactions', transactionId), {
      providerReference: cleanStr(providerReference, 120),
      evidenceNote: cleanStr(evidenceNote, 400),
      status: 'awaiting_verification',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `paymentTransactions/${transactionId}`);
  }
}

export async function fetchEmployerTransactions(uid: string): Promise<PaymentTransactionRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'paymentTransactions'), where('employerUid', '==', uid), limit(80)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentTransactionRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'paymentTransactions');
  }
}

export async function fetchWorkerTransactions(uid: string): Promise<PaymentTransactionRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'paymentTransactions'), where('workerOwnerUid', '==', uid), limit(80)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentTransactionRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'paymentTransactions');
  }
}

export async function fetchWorkerPayouts(uid: string): Promise<WorkerPayoutRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'workerPayoutRecords'), where('workerOwnerUid', '==', uid), limit(60)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkerPayoutRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'workerPayoutRecords');
  }
}

export async function adminFetchAllTransactions(): Promise<PaymentTransactionRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'paymentTransactions'), limit(200)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentTransactionRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'paymentTransactions');
  }
}

export async function adminFetchAllCommissions(): Promise<CommissionRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'commissionRecords'), limit(200)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommissionRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'commissionRecords');
  }
}

export async function adminFetchAllPayouts(): Promise<WorkerPayoutRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'workerPayoutRecords'), limit(200)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkerPayoutRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'workerPayoutRecords');
  }
}

export async function adminFetchAllRefunds(): Promise<RefundRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'refundRecords'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RefundRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'refundRecords');
  }
}

export async function adminVerifyOrUpdateTransaction(
  tx: PaymentTransactionRecord,
  newStatus: 'completed' | 'paid' | 'overdue' | 'failed' | 'refunded',
  reason = '',
): Promise<void> {
  const adminUid = requireVerifiedUid();
  if (!tx.id) throw new Error('Missing transaction ID.');
  // Guard invalid transitions so completed/refunded ledger states cannot be silently rolled back or wiped
  if (tx.status === 'refunded') {
    throw new Error('Refunded transactions cannot be modified.');
  }
  if ((tx.status === 'completed' || tx.status === 'paid') && (newStatus === 'completed' || newStatus === 'paid')) {
    throw new Error('This transaction is already verified as paid.');
  }
  try {
    const batch = writeBatch(db);
    const txRef = doc(db, 'paymentTransactions', tx.id);
    const patch: Record<string, unknown> = {
      status: newStatus,
      verifiedByUid: adminUid,
      updatedAt: serverTimestamp(),
    };
    if (reason.trim()) patch.failureReason = cleanStr(reason, 300);
    batch.update(txRef, patch);

    if (newStatus === 'completed' || newStatus === 'paid') {
      // Automatically create commission ledger record only if not already created
      const commRef = doc(db, 'commissionRecords', tx.id);
      const existingComm = await getDoc(commRef);
      if (!existingComm.exists()) {
        const commAmount =
          tx.paymentModel === 'maraki_collected' ? tx.marakiFeeEtb : tx.platformCommissionEtb;
        batch.set(commRef, {
          transactionId: tx.id,
          paymentModel: tx.paymentModel,
          serviceCategory: tx.serviceCategory,
          grossAmountEtb: tx.grossAmountEtb,
          commissionEtb: commAmount,
          collectionStatus: tx.paymentModel === 'maraki_collected' ? 'collected' : 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Automatically prepare worker payout record for Model A without overwriting existing payouts
      if (tx.paymentModel === 'maraki_collected' && tx.workerOwnerUid) {
        const payoutRef = doc(db, 'workerPayoutRecords', tx.id);
        const existingPayout = await getDoc(payoutRef);
        if (!existingPayout.exists()) {
          batch.set(payoutRef, {
            transactionId: tx.id,
            workerOwnerUid: tx.workerOwnerUid,
            workerName: tx.workerName || 'Worker',
            amountEtb: tx.workerPayableEtb,
            method: tx.provider,
            status: 'pending',
            processedByUid: adminUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    await batch.commit();

    await writeAuditLog(
      `transaction_${newStatus}`,
      'paymentTransactions',
      tx.id,
      { status: tx.status },
      { status: newStatus, reason: cleanStr(reason, 200) },
    );

    await emitNotification(
      tx.employerUid,
      'payment',
      `Payment ${newStatus.replace('_', ' ')}`,
      `የክፍያ ሁኔታ፡ ${newStatus}`,
      `Transaction ${tx.referenceCode} (ETB ${tx.grossAmountEtb}) is now marked ${newStatus}.`,
      `ግብይት ${tx.referenceCode} (ብር ${tx.grossAmountEtb}) አሁን ${newStatus} ተብሏል።`,
      '/employer-dashboard',
    );
    if (tx.workerOwnerUid) {
      await emitNotification(
        tx.workerOwnerUid,
        'payment',
        `Payment ${newStatus.replace('_', ' ')}`,
        `የክፍያ ሁኔታ፡ ${newStatus}`,
        `Transaction ${tx.referenceCode} (ETB ${tx.workerPayableEtb} payable) is now ${newStatus}.`,
        `ግብይት ${tx.referenceCode} አሁን ${newStatus} ተብሏል።`,
        '/worker-dashboard',
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `paymentTransactions/${tx.id}`);
  }
}

export async function adminUpdatePayoutStatus(
  payout: WorkerPayoutRecord,
  status: PayoutStatus,
  payoutReference = '',
): Promise<void> {
  const adminUid = requireVerifiedUid();
  if (!payout.id) return;
  try {
    await updateDoc(doc(db, 'workerPayoutRecords', payout.id), {
      status,
      payoutReference: cleanStr(payoutReference, 120),
      processedByUid: adminUid,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      `payout_${status}`,
      'workerPayoutRecords',
      payout.id,
      { status: payout.status },
      { status, payoutReference: cleanStr(payoutReference, 120) },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workerPayoutRecords/${payout.id}`);
  }
}

export async function requestRefund(
  tx: PaymentTransactionRecord,
  reason: string,
): Promise<void> {
  const uid = requireVerifiedUid();
  if (!tx.id) throw new Error('Missing transaction ID.');
  try {
    await addDoc(collection(db, 'refundRecords'), {
      transactionId: tx.id,
      referenceCode: tx.referenceCode,
      employerUid: uid,
      amountEtb: tx.grossAmountEtb,
      reason: cleanStr(reason, 400),
      status: 'requested',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'refundRecords');
  }
}

export async function adminProcessRefund(
  refund: RefundRecord,
  status: RefundStatus,
): Promise<void> {
  const adminUid = requireVerifiedUid();
  if (!refund.id) return;
  if (refund.status === 'completed' || refund.status === 'rejected') {
    throw new Error(`This refund request is already ${refund.status}.`);
  }
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'refundRecords', refund.id), {
      status,
      processedByUid: adminUid,
      updatedAt: serverTimestamp(),
    });
    if (status === 'completed') {
      batch.update(doc(db, 'paymentTransactions', refund.transactionId), {
        status: 'refunded',
        verifiedByUid: adminUid,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await writeAuditLog(
      `refund_${status}`,
      'refundRecords',
      refund.id,
      { status: refund.status },
      { status, transactionId: refund.transactionId, amountEtb: refund.amountEtb },
    );
    await emitNotification(
      refund.employerUid,
      'payment',
      `Refund ${status}`,
      `ተመላሽ ክፍያ፡ ${status}`,
      `Your refund request for ${refund.referenceCode} (ETB ${refund.amountEtb}) is ${status}.`,
      `ለግብይት ${refund.referenceCode} የጠየቁት ተመላሽ ክፍያ ${status} ተብሏል።`,
      '/employer-dashboard',
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `refundRecords/${refund.id}`);
  }
}

// =========================================================================
// 3. DIGITAL CONTRACTS & IMMUTABLE VERSION HISTORY
// =========================================================================
export async function generateContractFromRequest(
  req: HiringRequestRecord,
  opts: {
    salaryEtb: number;
    paymentModel: PaymentModel;
    startDate: string;
    endDate?: string;
    dutiesText: string;
    cancellationTerms: string;
    replacementTerms: string;
  },
): Promise<string> {
  const uid = requireVerifiedUid();
  if (!req.id) throw new Error('Hiring request ID is required.');
  const contractType =
    req.workerType === 'maraki_managed'
      ? 'maraki_managed_employment'
      : 'independent_service_agreement';
  const contractNumber = generateReferenceCode('MRK-CNT');

  try {
    const ref = doc(collection(db, 'contracts'));
    const batch = writeBatch(db);
    const payload: Record<string, unknown> = {
      contractNumber,
      version: 1,
      hiringRequestId: req.id,
      contractType,
      employerUid: req.employerUid,
      employerName: cleanStr(req.employerName, 120),
      serviceCategory: cleanStr(req.serviceCategory, 100),
      jobDescription: cleanStr(req.jobDescription, 1500),
      workLocation: cleanStr(req.workLocation, 150),
      workSchedule: req.workSchedule,
      salaryEtb: Math.max(0, Number(opts.salaryEtb) || 0),
      paymentModel: opts.paymentModel,
      startDate: cleanStr(opts.startDate, 40),
      dutiesText: cleanStr(opts.dutiesText, 1200),
      cancellationTerms: cleanStr(opts.cancellationTerms, 800),
      replacementTerms: cleanStr(opts.replacementTerms, 800),
      status: 'sent',
      legalDisclaimerAccepted: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (req.workerId) payload.workerId = req.workerId;
    if (req.workerOwnerUid) payload.workerOwnerUid = req.workerOwnerUid;
    if (req.workerDisplayName) payload.workerName = req.workerDisplayName;
    if (opts.endDate) payload.endDate = cleanStr(opts.endDate, 40);

    batch.set(ref, payload);
    batch.set(doc(collection(db, 'contracts', ref.id, 'history')), {
      version: 1,
      actorUid: uid,
      actorRole: 'admin',
      action: 'created_and_sent',
      summary: `Contract ${contractNumber} generated from hiring request ${req.id}.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    await emitNotification(
      req.employerUid,
      'contract',
      'New contract ready for review',
      'አዲስ ውል ለግምገማ ዝግጁ ነው',
      `Contract ${contractNumber} (${req.serviceCategory}) has been generated and awaits your acceptance.`,
      `ውል ${contractNumber} (${req.serviceCategory}) ተዘጋጅቶ የእርስዎን ማረጋገጫ ይጠብቃል።`,
      '/employer-dashboard',
    );
    if (req.workerOwnerUid) {
      await emitNotification(
        req.workerOwnerUid,
        'contract',
        'New contract ready for review',
        'አዲስ ውል ለግምገማ ዝግጁ ነው',
        `Contract ${contractNumber} (${req.serviceCategory}) has been sent for your review.`,
        `ውል ${contractNumber} ለእርስዎ ግምገማ ተልኳል።`,
        '/worker-dashboard',
      );
    }
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'contracts');
  }
}

export async function acceptContract(
  contract: ContractRecord,
  role: 'employer' | 'worker',
): Promise<void> {
  const uid = requireVerifiedUid();
  if (!contract.id) return;
  const nowIso = new Date().toISOString();
  const employerDone = role === 'employer' ? true : Boolean(contract.employerAcceptedAt);
  const workerDone = role === 'worker' ? true : Boolean(contract.workerAcceptedAt);
  const nextStatus: ContractStatus =
    employerDone && workerDone
      ? 'active'
      : role === 'employer'
        ? 'employer_accepted'
        : 'worker_accepted';

  try {
    const patch: Record<string, unknown> = {
      status: nextStatus,
      legalDisclaimerAccepted: true,
      updatedAt: serverTimestamp(),
    };
    if (role === 'employer') patch.employerAcceptedAt = nowIso;
    if (role === 'worker') patch.workerAcceptedAt = nowIso;

    await updateDoc(doc(db, 'contracts', contract.id), patch);
    await addDoc(collection(db, 'contracts', contract.id, 'history'), {
      version: contract.version,
      actorUid: uid,
      actorRole: role,
      action: `${role}_accepted`,
      summary: `${role} recorded digital acceptance (legal review disclaimer acknowledged).`,
      createdAt: serverTimestamp(),
    }).catch(() => {});

    const notifyUid = role === 'employer' ? contract.workerOwnerUid : contract.employerUid;
    await emitNotification(
      notifyUid,
      'contract',
      `Contract accepted by ${role}`,
      `ውሉ በ${role === 'employer' ? 'አሠሪው' : 'ሠራተኛው'} ተቀባይነት አግኝቷል`,
      `Contract ${contract.contractNumber} is now ${nextStatus.replace('_', ' ')}.`,
      `ውል ${contract.contractNumber} አሁን ${nextStatus} ሁኔታ ላይ ነው።`,
      role === 'employer' ? '/worker-dashboard' : '/employer-dashboard',
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `contracts/${contract.id}`);
  }
}

export async function fetchEmployerContracts(uid: string): Promise<ContractRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'contracts'), where('employerUid', '==', uid), limit(60)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContractRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'contracts');
  }
}

export async function fetchWorkerContracts(uid: string): Promise<ContractRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'contracts'), where('workerOwnerUid', '==', uid), limit(60)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContractRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'contracts');
  }
}

export async function adminFetchAllContracts(): Promise<ContractRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'contracts'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContractRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'contracts');
  }
}

export async function fetchContractHistory(contractId: string): Promise<ContractHistoryRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'contracts', contractId, 'history'), limit(40)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContractHistoryRecord, 'id'>) }));
  } catch {
    return [];
  }
}

// =========================================================================
// 4. TRAINING CENTER (COURSES, ENROLLMENTS, CERTIFICATES)
// =========================================================================
export async function fetchTrainingCourses(): Promise<TrainingCourseRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'trainingCourses'), where('active', '==', true), limit(50)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TrainingCourseRecord, 'id'>) }));
  } catch {
    return [];
  }
}

export async function adminFetchAllCourses(): Promise<TrainingCourseRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'trainingCourses'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TrainingCourseRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'trainingCourses');
  }
}

export async function adminSaveCourse(
  course: Omit<TrainingCourseRecord, 'id' | 'createdByUid' | 'createdAt' | 'updatedAt'>,
  id?: string,
): Promise<void> {
  const uid = requireVerifiedUid();
  try {
    const target = id ? doc(db, 'trainingCourses', id) : doc(collection(db, 'trainingCourses'));
    await setDoc(target, {
      ...course,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'trainingCourses');
  }
}

export async function enrollInCourse(
  courseId: string,
  courseTitleEn: string,
  totalModules: number,
  userName: string,
): Promise<string> {
  const uid = requireVerifiedUid();
  const enrollId = `${courseId}_${uid}`.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  try {
    const ref = doc(db, 'courseEnrollments', enrollId);
    const existing = await getDoc(ref);
    if (existing.exists()) return enrollId;
    await setDoc(ref, {
      courseId: cleanStr(courseId, 100),
      courseTitleEn: cleanStr(courseTitleEn, 150),
      userId: uid,
      userName: cleanStr(userName, 120) || 'Learner',
      progressPercent: 0,
      completedModules: 0,
      totalModules: Math.max(1, totalModules),
      status: 'enrolled',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await emitNotification(
      uid,
      'training',
      'Course enrollment confirmed',
      'የስልጠና ምዝገባ ተረጋግጧል',
      `You are enrolled in ${courseTitleEn}. Track your progress in your dashboard.`,
      `በ${courseTitleEn} ስልጠና ተመዝግበዋል።`,
      '/worker-dashboard',
    );
    return enrollId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `courseEnrollments/${enrollId}`);
  }
}

export async function updateCourseProgress(
  enrollment: CourseEnrollmentRecord,
  completedModules: number,
): Promise<void> {
  const uid = requireVerifiedUid();
  if (!enrollment.id) return;
  const clamped = Math.min(enrollment.totalModules, Math.max(0, completedModules));
  const pct = Math.round((clamped / Math.max(1, enrollment.totalModules)) * 100);
  const status = pct >= 100 ? 'completed' : pct > 0 ? 'in_progress' : 'enrolled';
  try {
    const patch: Record<string, unknown> = {
      completedModules: clamped,
      progressPercent: pct,
      status,
      updatedAt: serverTimestamp(),
    };
    if (status === 'completed') patch.completedAt = new Date().toISOString();
    await updateDoc(doc(db, 'courseEnrollments', enrollment.id), patch);
    if (status === 'completed') {
      await emitNotification(
        uid,
        'training',
        'Training course completed',
        'የስልጠና ኮርስ ተጠናቋል',
        `You finished ${enrollment.courseTitleEn}. An administrator will review your completion record before issuing any certificate.`,
        `${enrollment.courseTitleEn} አጠናቀዋል። የምስክር ወረቀት የሚሰጠው ከአስተዳዳሪ ግምገማ በኋላ ነው።`,
        '/worker-dashboard',
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `courseEnrollments/${enrollment.id}`);
  }
}

export async function fetchMyEnrollments(uid: string): Promise<CourseEnrollmentRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'courseEnrollments'), where('userId', '==', uid), limit(50)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CourseEnrollmentRecord, 'id'>) }));
  } catch {
    return [];
  }
}

export async function fetchMyCertificates(uid: string): Promise<TrainingCertificateRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'trainingCertificates'), where('userId', '==', uid), limit(50)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TrainingCertificateRecord, 'id'>) }));
  } catch {
    return [];
  }
}

export async function adminFetchAllEnrollments(): Promise<CourseEnrollmentRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'courseEnrollments'), limit(200)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CourseEnrollmentRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'courseEnrollments');
  }
}

export async function adminIssueCertificate(enrollment: CourseEnrollmentRecord): Promise<void> {
  const adminUid = requireVerifiedUid();
  if (!enrollment.id || enrollment.status !== 'completed') {
    throw new Error('Certificates can only be issued for completed enrollments.');
  }
  const certId = `cert_${enrollment.id}`.slice(0, 120);
  const existingCert = await getDoc(doc(db, 'trainingCertificates', certId));
  if (existingCert.exists()) {
    throw new Error('An internal completion record has already been issued for this enrollment.');
  }
  const code = generateReferenceCode('MRK-CERT');
  try {
    await setDoc(doc(db, 'trainingCertificates', certId), {
      enrollmentId: enrollment.id,
      courseId: enrollment.courseId,
      courseTitleEn: enrollment.courseTitleEn,
      userId: enrollment.userId,
      recipientName: enrollment.userName,
      certificateCode: code,
      issuedByUid: adminUid,
      accreditationNote:
        'Internal Maraki Domestic & Security Services training completion record. Not an externally accredited government or academic diploma.',
      issuedAt: serverTimestamp(),
    });
    await emitNotification(
      enrollment.userId,
      'training',
      'Completion certificate issued',
      'የማጠናቀቂያ የምስክር ወረቀት ተሰጥቷል',
      `Internal completion record ${code} issued for ${enrollment.courseTitleEn}.`,
      `የውስጥ ማጠናቀቂያ ምስክር ወረቀት ${code} ለ${enrollment.courseTitleEn} ተሰጥቷል።`,
      '/worker-dashboard',
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `trainingCertificates/${certId}`);
  }
}

// =========================================================================
// 5. REVIEWS & RATINGS (DUPLICATE-PROOF BY DETERMINISTIC ID)
// =========================================================================
export async function submitEngagementReview(input: {
  hiringRequestId: string;
  reviewerName: string;
  reviewerRole: 'employer' | 'worker';
  targetUid: string;
  targetWorkerId?: string;
  targetName: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const uid = requireVerifiedUid();
  const reviewId = `${input.hiringRequestId}_${uid}`.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  try {
    const existing = await getDoc(doc(db, 'reviews', reviewId));
    if (existing.exists()) {
      throw new Error('You have already submitted a review for this engagement.');
    }
    const payload: Record<string, unknown> = {
      hiringRequestId: cleanStr(input.hiringRequestId, 128),
      reviewerUid: uid,
      reviewerName: cleanStr(input.reviewerName, 120),
      reviewerRole: input.reviewerRole,
      targetUid: cleanStr(input.targetUid, 128),
      targetName: cleanStr(input.targetName, 120),
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      comment: cleanStr(input.comment, 1000),
      verifiedEngagement: true,
      status: 'published',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.targetWorkerId) payload.targetWorkerId = cleanStr(input.targetWorkerId, 128);
    await setDoc(doc(db, 'reviews', reviewId), payload);

    await emitNotification(
      input.targetUid,
      'review',
      'New verified engagement review',
      'አዲስ የተረጋገጠ ግምገማ',
      `${input.reviewerName} left a ${Math.round(input.rating)}/5 star review.`,
      `${input.reviewerName} የ${Math.round(input.rating)}/5 ኮከብ ግምገማ ሰጥተዋል።`,
      input.reviewerRole === 'employer' ? '/worker-dashboard' : '/employer-dashboard',
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${reviewId}`);
  }
}

export async function fetchReviewsByTarget(targetUid: string): Promise<ReviewRecord[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'reviews'),
        where('targetUid', '==', targetUid),
        where('status', '==', 'published'),
        limit(50),
      ),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewRecord, 'id'>) }));
  } catch {
    return [];
  }
}

export async function fetchReviewsByReviewer(uid: string): Promise<ReviewRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'reviews'), where('reviewerUid', '==', uid), limit(50)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewRecord, 'id'>) }));
  } catch {
    return [];
  }
}

export async function submitReviewReport(
  reviewId: string,
  reason: string,
  details: string,
): Promise<void> {
  const uid = requireVerifiedUid();
  try {
    await addDoc(collection(db, 'reviewReports'), {
      reviewId: cleanStr(reviewId, 128),
      reporterUid: uid,
      reason: cleanStr(reason, 120),
      details: cleanStr(details, 800),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'reviewReports');
  }
}

export async function adminFetchAllReviews(): Promise<ReviewRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reviews'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function adminFetchAllReviewReports(): Promise<ReviewReportRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reviewReports'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewReportRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviewReports');
  }
}

export async function adminModerateReview(
  reviewId: string,
  status: 'published' | 'flagged' | 'hidden',
  adminNotes = '',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {
      status,
      adminNotes: cleanStr(adminNotes, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

// =========================================================================
// 6. WORKER REPLACEMENT MANAGEMENT
// =========================================================================
export async function submitReplacementRequest(input: {
  hiringRequestId?: string;
  contractId?: string;
  employerName: string;
  previousWorkerId?: string;
  previousWorkerName: string;
  obligationType: ReplacementObligationType;
  reason: string;
  description: string;
  supportingFileId?: string;
  supportingFileName?: string;
}): Promise<void> {
  const uid = requireVerifiedUid();
  try {
    const payload: Record<string, unknown> = {
      employerUid: uid,
      employerName: cleanStr(input.employerName, 120),
      previousWorkerName: cleanStr(input.previousWorkerName, 120),
      obligationType: input.obligationType,
      reason: cleanStr(input.reason, 120),
      description: cleanStr(input.description, 1200),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.hiringRequestId) payload.hiringRequestId = cleanStr(input.hiringRequestId, 128);
    if (input.contractId) payload.contractId = cleanStr(input.contractId, 128);
    if (input.previousWorkerId) payload.previousWorkerId = cleanStr(input.previousWorkerId, 128);
    if (input.supportingFileId) payload.supportingFileId = cleanStr(input.supportingFileId, 200);
    if (input.supportingFileName) payload.supportingFileName = cleanStr(input.supportingFileName, 180);
    await addDoc(collection(db, 'replacementRequests'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'replacementRequests');
  }
}

export async function fetchMyReplacementRequests(uid: string): Promise<ReplacementRequestRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'replacementRequests'), where('employerUid', '==', uid), limit(50)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReplacementRequestRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'replacementRequests');
  }
}

export async function adminFetchAllReplacements(): Promise<ReplacementRequestRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'replacementRequests'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReplacementRequestRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'replacementRequests');
  }
}

export async function adminUpdateReplacementRequest(
  req: ReplacementRequestRecord,
  patch: {
    status: ReplacementStatus;
    replacementWorkerName?: string;
    replacementWorkerId?: string;
    adminNotes?: string;
  },
): Promise<void> {
  if (!req.id) return;
  try {
    const data: Record<string, unknown> = {
      status: patch.status,
      updatedAt: serverTimestamp(),
    };
    if (patch.replacementWorkerName !== undefined) {
      data.replacementWorkerName = cleanStr(patch.replacementWorkerName, 120);
    }
    if (patch.replacementWorkerId !== undefined) {
      data.replacementWorkerId = cleanStr(patch.replacementWorkerId, 128);
    }
    if (patch.adminNotes !== undefined) {
      data.adminNotes = cleanStr(patch.adminNotes, 500);
    }
    await updateDoc(doc(db, 'replacementRequests', req.id), data);

    await emitNotification(
      req.employerUid,
      'replacement',
      `Replacement request ${patch.status.replace('_', ' ')}`,
      `የመተኪያ ጥያቄ፡ ${patch.status}`,
      `Replacement request for ${req.previousWorkerName} is now ${patch.status.replace('_', ' ')}.`,
      `ለ${req.previousWorkerName} ያቀረቡት የመተኪያ ጥያቄ አሁን ${patch.status} ሁኔታ ላይ ነው።`,
      '/employer-dashboard',
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `replacementRequests/${req.id}`);
  }
}

// =========================================================================
// 7. NOTIFICATION PREFERENCES
// =========================================================================
export const DEFAULT_NOTIFICATION_PREFS: Omit<NotificationPreferencesRecord, 'userId' | 'updatedAt'> = {
  inApp: true,
  email: false,
  sms: false,
  push: false,
  hiringUpdates: true,
  interviewReminders: true,
  paymentAlerts: true,
  contractAlerts: true,
  trainingUpdates: true,
  reviewAlerts: true,
  securityAlerts: true,
};

export async function fetchNotificationPreferences(uid: string): Promise<NotificationPreferencesRecord> {
  try {
    const snap = await getDoc(doc(db, 'notificationPreferences', uid));
    if (!snap.exists()) return { userId: uid, ...DEFAULT_NOTIFICATION_PREFS };
    return {
      userId: uid,
      ...DEFAULT_NOTIFICATION_PREFS,
      ...(snap.data() as Partial<NotificationPreferencesRecord>),
    };
  } catch {
    return { userId: uid, ...DEFAULT_NOTIFICATION_PREFS };
  }
}

export async function saveNotificationPreferences(
  prefs: Omit<NotificationPreferencesRecord, 'userId' | 'updatedAt'>,
): Promise<void> {
  const uid = requireVerifiedUid();
  try {
    await setDoc(doc(db, 'notificationPreferences', uid), {
      userId: uid,
      ...prefs,
      inApp: true, // Always keep in-app security & workflow notices active
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `notificationPreferences/${uid}`);
  }
}
