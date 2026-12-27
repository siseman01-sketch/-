import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Printer,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  DEFAULT_PAYMENT_SETTINGS,
  calculatePaymentBreakdown,
  formatEtb,
  getAllowedPaymentModels,
} from '../../lib/payments';
import {
  createPaymentTransaction,
  fetchEmployerTransactions,
  fetchPaymentSettings,
  fetchWorkerPayouts,
  fetchWorkerTransactions,
  requestRefund,
  submitPaymentEvidence,
} from '../../lib/dbPhase3';
import { PAYMENT_PROVIDER_LABELS } from '../../lib/phase3Constants';
import type {
  PaymentModel,
  PaymentProviderId,
  PaymentSettingsRecord,
  PaymentTransactionRecord,
  ProviderAvailabilityInfo,
  WorkerPayoutRecord,
} from '../../lib/phase3Types';
import type { HiringRequestRecord } from '../../lib/types';

interface PaymentsPanelProps {
  role: 'employer' | 'worker';
  requests: HiringRequestRecord[];
  isSuspended?: boolean;
}

export function PaymentsPanel({ role, requests, isSuspended = false }: PaymentsPanelProps) {
  const { lang, user, account } = useApp();
  const isAm = lang === 'am';
  const uid = user?.uid || '';

  const [settings, setSettings] = useState<PaymentSettingsRecord>(DEFAULT_PAYMENT_SETTINGS);
  const [providers, setProviders] = useState<ProviderAvailabilityInfo[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransactionRecord[]>([]);
  const [payouts, setPayouts] = useState<WorkerPayoutRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Employer payment initiation form
  const [selectedReqId, setSelectedReqId] = useState('');
  const [paymentModel, setPaymentModel] = useState<PaymentModel>('maraki_collected');
  const [grossAmount, setGrossAmount] = useState('5000');
  const [provider, setProvider] = useState<PaymentProviderId>('sandbox');
  const [providerRef, setProviderRef] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Evidence / refund inline drawers
  const [refDraft, setRefDraft] = useState<Record<string, string>>({});
  const [noteDraft, setNoteDraft] = useState<Record<string, string>>({});
  const [refundReason, setRefundReason] = useState<Record<string, string>>({});

  const selectedReq = useMemo(
    () => requests.find((r) => r.id === selectedReqId) || null,
    [requests, selectedReqId],
  );

  const allowedModels = useMemo(() => {
    const empType = selectedReq?.workerType || 'maraki_managed';
    return getAllowedPaymentModels(empType, settings);
  }, [selectedReq, settings]);

  useEffect(() => {
    if (allowedModels.length > 0 && !allowedModels.includes(paymentModel)) {
      setPaymentModel(allowedModels[0]);
    }
  }, [allowedModels, paymentModel]);

  const loadData = async () => {
    if (!uid) return;
    setLoading(true);
    try {
      const [s, txs, payList, provRes] = await Promise.all([
        fetchPaymentSettings(),
        role === 'employer'
          ? fetchEmployerTransactions(uid).catch(() => [])
          : fetchWorkerTransactions(uid).catch(() => []),
        role === 'worker' ? fetchWorkerPayouts(uid).catch(() => []) : Promise.resolve([]),
        fetch('/api/payments/providers')
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      setSettings(s);
      setTransactions(txs);
      setPayouts(payList);
      if (provRes?.providers) setProviders(provRes.providers);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [uid, role]);

  const amountNum = Number(grossAmount) || 0;
  const previewBreakdown = useMemo(
    () =>
      calculatePaymentBreakdown(
        amountNum,
        paymentModel,
        selectedReq?.serviceCategory || 'Domestic',
        settings,
      ),
    [amountNum, paymentModel, selectedReq, settings],
  );

  const handleCreatePayment = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!selectedReq) {
      setErr(isAm ? 'እባክዎ መጀመሪያ የቅጥር ጥያቄ ይምረጡ።' : 'Please select a hiring request first.');
      return;
    }
    if (allowedModels.length === 0) {
      setErr(
        isAm
          ? 'ለዚህ የቅጥር አይነት የተፈቀደ የክፍያ ዘዴ በአስተዳዳሪው ተዘግቷል።'
          : 'The payment model for this employment type is currently deactivated by an administrator.',
      );
      return;
    }
    if (amountNum <= 0) {
      setErr(isAm ? 'እባክዎ ትክክለኛ መጠን (ETB) ያስገቡ።' : 'Please enter a valid ETB amount.');
      return;
    }
    setSubmitting(true);
    try {
      const selectedProvInfo = providers.find((p) => p.id === provider);
      const mode: 'sandbox' | 'manual_evidence' =
        provider === 'sandbox' ? 'sandbox' : 'manual_evidence';
      if (mode === 'manual_evidence' && providerRef.trim().length < 3 && selectedProvInfo?.mode !== 'live') {
        throw new Error(
          isAm
            ? 'ለባንክ ወይም ለግል ክፍያ የግብይት ማጣቀሻ ቁጥር ያስፈልጋል።'
            : 'Please enter a transaction reference number for manual verification.',
        );
      }
      const res = await createPaymentTransaction({
        paymentModel,
        employmentType: selectedReq.workerType,
        hiringRequestId: selectedReq.id,
        serviceCategory: selectedReq.serviceCategory,
        employerName: account?.fullName || user?.displayName || 'Employer',
        workerId: selectedReq.workerId,
        workerOwnerUid: selectedReq.workerOwnerUid,
        workerName: selectedReq.workerDisplayName,
        grossAmountEtb: amountNum,
        provider,
        providerMode: mode,
        providerReference: providerRef.trim() || undefined,
        evidenceNote: evidenceNote.trim() || undefined,
        settings,
      });
      if (res.duplicate) {
        setMsg(
          isAm
            ? `ተደጋጋሚ ክፍያ ተከልክሏል። የነበረው ማጣቀሻ፡ ${res.referenceCode}`
            : `Duplicate payment prevented by idempotency guard. Existing reference: ${res.referenceCode}`,
        );
      } else {
        setMsg(
          isAm
            ? `የክፍያ መዝገብ ${res.referenceCode} ተፈጥሯል (${mode === 'sandbox' ? 'የሙከራ ሁኔታ' : 'የአስተዳዳሪ ማረጋገጫ በመጠባበቅ ላይ'})።`
            : `Payment record ${res.referenceCode} created (${mode === 'sandbox' ? 'Sandbox — not real money' : 'Awaiting admin verification'}).`,
        );
      }
      setProviderRef('');
      setEvidenceNote('');
      await loadData();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEvidenceSubmit = async (txId: string) => {
    setErr('');
    setMsg('');
    try {
      await submitPaymentEvidence(txId, refDraft[txId] || '', noteDraft[txId] || '');
      setMsg(
        isAm
          ? 'የክፍያ ማስረጃ ለአስተዳዳሪ ግምገማ ተልኳል።'
          : 'Payment reference submitted for administrator verification.',
      );
      await loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not submit evidence.');
    }
  };

  const handleRefundReq = async (tx: PaymentTransactionRecord) => {
    if (!tx.id) return;
    const reason = (refundReason[tx.id] || '').trim();
    if (reason.length < 3) {
      setErr(isAm ? 'እባክዎ የተመላሽ ክፍያ ምክንያት ይግለጹ።' : 'Please enter a brief refund reason.');
      return;
    }
    setErr('');
    setMsg('');
    try {
      await requestRefund(tx, reason);
      setMsg(isAm ? 'የተመላሽ ክፍያ ጥያቄዎ ተልኳል።' : 'Refund request submitted for admin review.');
      setRefundReason((p) => ({ ...p, [tx.id!]: '' }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not request refund.');
    }
  };

  const printReceipt = (tx: PaymentTransactionRecord) => {
    const win = document.createElement('div');
    win.className = 'hidden';
    window.print();
    void win;
    void tx;
  };

  const statusBadge = (status: PaymentTransactionRecord['status']) => {
    switch (status) {
      case 'completed':
      case 'paid':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'awaiting_verification':
      case 'pending':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'failed':
      case 'overdue':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'refunded':
      case 'cancelled':
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Honest system status banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#9C751D]" />
            <h3 className="text-base font-semibold text-[#0B1D3A]">
              {role === 'employer'
                ? isAm
                  ? 'ክፍያዎችና ደረሰኞች (ETB)'
                  : 'Payments & Receipts (ETB)'
                : isAm
                  ? 'ገቢዎችና የክፍያ መዝገቦች (ETB)'
                  : 'Earnings & Payout Records (ETB)'}
            </h3>
          </div>
          <p className="text-xs text-slate-600">
            {isAm
              ? 'ሁሉም የውጭ ክፍያ አቅራቢዎች (Telebirr / CBE Birr) የነጋዴ ቁልፍ እስኪገባ ድረስ በሙከራ ወይም በማስረጃ ማረጋገጫ ሁኔታ ይሰራሉ።'
              : 'Live merchant charges are disabled until server credentials are configured. Transactions run honestly in Sandbox or Manual Evidence Verification mode.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
          <span
            className={`px-2.5 py-1 rounded border ${
              settings.marakiManagedEnabled
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
          >
            Model A (Maraki): {settings.marakiManagedEnabled ? 'ON' : 'OFF'}
          </span>
          <span
            className={`px-2.5 py-1 rounded border ${
              settings.directWorkerEnabled
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
          >
            Model B (Direct): {settings.directWorkerEnabled ? 'ON' : 'OFF'}
          </span>
        </div>
      </div>

      {msg && (
        <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-2.5 rounded-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </p>
      )}
      {err && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-4 py-2.5 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{err}</span>
        </p>
      )}

      {/* Employer: Initiate Payment / Record Direct Payment */}
      {role === 'employer' && (
        <form onSubmit={handleCreatePayment} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h4 className="text-sm font-semibold text-[#0B1D3A]">
            {isAm ? 'አዲስ ክፍያ ይመዝግቡ (ETB)' : 'Record or Initiate a Payment (ETB)'}
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1 text-xs font-medium text-slate-700">
              <span>{isAm ? 'የቅጥር ጥያቄ' : 'Hiring Request'}</span>
              <select
                value={selectedReqId}
                onChange={(e) => setSelectedReqId(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
              >
                <option value="">{isAm ? '— የቅጥር ጥያቄ ይምረጡ —' : '— Select hiring request —'}</option>
                {requests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.serviceCategory} · {r.workerDisplayName || 'Unassigned'} (
                    {r.workerType === 'maraki_managed' ? 'Maraki-Managed' : 'Independent'})
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs font-medium text-slate-700">
              <span>{isAm ? 'የክፍያ ሞዴል' : 'Payment Model'}</span>
              <select
                value={paymentModel}
                onChange={(e) => setPaymentModel(e.target.value as PaymentModel)}
                disabled={allowedModels.length <= 1}
                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white disabled:bg-slate-100"
              >
                {allowedModels.length === 0 ? (
                  <option value="">{isAm ? 'ምንም የተፈቀደ ሞዴል የለም' : 'Deactivated by Admin'}</option>
                ) : (
                  allowedModels.map((m) => (
                    <option key={m} value={m}>
                      {m === 'maraki_collected'
                        ? isAm
                          ? 'ሞዴል A፡ በማራኪ የሚሰበሰብ ክፍያ'
                          : 'Model A: Maraki-Collected (Employer → Maraki → Worker)'
                        : isAm
                          ? 'ሞዴል B፡ ቀጥተኛ ለሠራተኛ ክፍያ'
                          : 'Model B: Direct Worker Payment (Employer → Independent Worker)'}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="block space-y-1 text-xs font-medium text-slate-700">
              <span>{isAm ? 'ጠቅላላ መጠን (ETB)' : 'Agreed Gross Amount (ETB)'}</span>
              <input
                type="number"
                min={1}
                step="0.01"
                value={grossAmount}
                onChange={(e) => setGrossAmount(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm tabular-nums"
              />
            </label>

            <label className="block space-y-1 text-xs font-medium text-slate-700">
              <span>{isAm ? 'የክፍያ ዘዴ / አቅራቢ' : 'Payment Provider / Method'}</span>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as PaymentProviderId)}
                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
              >
                {(Object.keys(PAYMENT_PROVIDER_LABELS) as PaymentProviderId[]).map((pid) => {
                  const info = providers.find((p) => p.id === pid);
                  return (
                    <option key={pid} value={pid}>
                      {isAm ? PAYMENT_PROVIDER_LABELS[pid].am : PAYMENT_PROVIDER_LABELS[pid].en}
                      {info?.mode === 'live' ? ' (Live Configured)' : ''}
                    </option>
                  );
                })}
              </select>
            </label>

            {provider !== 'sandbox' && (
              <>
                <label className="block space-y-1 text-xs font-medium text-slate-700">
                  <span>{isAm ? 'የግብይት ማጣቀሻ ቁጥር' : 'Transaction Reference Number'}</span>
                  <input
                    type="text"
                    value={providerRef}
                    onChange={(e) => setProviderRef(e.target.value)}
                    placeholder="e.g., FT26123456 / Telebirr Ref"
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                  />
                </label>
                <label className="block space-y-1 text-xs font-medium text-slate-700">
                  <span>{isAm ? 'ማስረጃ / ማስታወሻ' : 'Payment Evidence Note'}</span>
                  <input
                    type="text"
                    value={evidenceNote}
                    onChange={(e) => setEvidenceNote(e.target.value)}
                    placeholder="Bank branch, sender name, or transfer note"
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                  />
                </label>
              </>
            )}
          </div>

          {/* Transparent ETB calculation preview */}
          <div className="p-4 bg-[#F7F8FA] border border-slate-200 rounded-lg space-y-2 text-xs">
            <p className="font-semibold text-[#0B1D3A] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#9C751D]" />
              <span>{isAm ? 'ግልጽ የETB ስሌት ማሳያ (ከማረጋገጫ በፊት)' : 'Transparent ETB Calculation Preview'}</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <p className="text-slate-500">{isAm ? 'ጠቅላላ መጠን' : 'Gross Amount'}</p>
                <p className="font-semibold text-[#0B1D3A] text-sm tabular-nums">
                  {formatEtb(previewBreakdown.grossAmountEtb)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">
                  {paymentModel === 'maraki_collected'
                    ? isAm
                      ? 'የማራኪ አገልግሎት ክፍያ'
                      : `Maraki Service Fee (${previewBreakdown.feeType === 'percentage' ? `${previewBreakdown.feeValue}%` : 'Fixed'})`
                    : isAm
                      ? 'የመድረክ ኮሚሽን (በተለየ)'
                      : `Platform Commission (${previewBreakdown.feeType === 'percentage' ? `${previewBreakdown.feeValue}%` : 'Fixed'}, tracked separately)`}
                </p>
                <p className="font-semibold text-[#9C751D] text-sm tabular-nums">
                  {formatEtb(
                    paymentModel === 'maraki_collected'
                      ? previewBreakdown.marakiFeeEtb
                      : previewBreakdown.platformCommissionEtb,
                  )}
                </p>
              </div>
              <div>
                <p className="text-slate-500">
                  {paymentModel === 'maraki_collected'
                    ? isAm
                      ? 'ለሠራተኛ የሚከፈል'
                      : 'Net Worker Payable'
                    : isAm
                      ? 'ቀጥታ ለሠራተኛ የሚደርስ'
                      : 'Direct Worker Earnings'}
                </p>
                <p className="font-semibold text-emerald-700 text-sm tabular-nums">
                  {formatEtb(previewBreakdown.workerPayableEtb)}
                </p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || isSuspended || allowedModels.length === 0 || !selectedReq}
            className="px-5 py-2.5 bg-[#0B1D3A] hover:bg-[#16315B] disabled:opacity-50 text-white text-sm font-semibold rounded-md"
          >
            {submitting
              ? isAm
                ? 'በመመዝገብ ላይ...'
                : 'Recording...'
              : provider === 'sandbox'
                ? isAm
                  ? 'የሙከራ ክፍያ ፍጠር'
                  : 'Create Sandbox Payment Record'
                : isAm
                  ? 'ማስረጃ አስገባና ለማረጋገጫ ላክ'
                  : 'Submit Payment for Admin Verification'}
          </button>
        </form>
      )}

      {/* Transaction History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h4 className="text-sm font-semibold text-[#0B1D3A]">
            {isAm ? 'የክፍያ ታሪክ' : 'Transaction History'}
          </h4>
          <span className="text-xs text-slate-500 tabular-nums">{transactions.length} records</span>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-slate-500">{isAm ? 'በመጫን ላይ...' : 'Loading...'}</p>
        ) : transactions.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">
            {isAm ? 'እስካሁን ምንም የክፍያ መዝገብ የለም።' : 'No payment transactions recorded yet.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {transactions.map((tx) => (
              <div key={tx.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#0B1D3A] tabular-nums">
                      {tx.referenceCode} · {formatEtb(tx.grossAmountEtb)}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {tx.serviceCategory} ·{' '}
                      {tx.paymentModel === 'maraki_collected' ? 'Maraki-Collected (Model A)' : 'Direct Worker (Model B)'}{' '}
                      · {PAYMENT_PROVIDER_LABELS[tx.provider]?.en || tx.provider}
                      {tx.providerMode === 'sandbox' ? ' [SANDBOX]' : ''}
                    </p>
                    {tx.providerReference && (
                      <p className="text-xs text-slate-500 mt-0.5">Ref: {tx.providerReference}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded border ${statusBadge(tx.status)}`}>
                      {tx.status.replace('_', ' ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => printReceipt(tx)}
                      className="text-xs text-[#0B1D3A] hover:text-[#9C751D] inline-flex items-center gap-1 border border-slate-200 px-2 py-1 rounded"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{isAm ? 'ደረሰኝ' : 'Receipt'}</span>
                    </button>
                  </div>
                </div>

                {/* Submit evidence if pending/awaiting verification */}
                {(tx.status === 'pending' || tx.status === 'awaiting_verification') && tx.id && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <input
                      type="text"
                      placeholder={isAm ? 'አዲስ ማጣቀሻ ቁጥር' : 'Update reference #'}
                      value={refDraft[tx.id] || ''}
                      onChange={(e) => setRefDraft((p) => ({ ...p, [tx.id!]: e.target.value }))}
                      className="px-3 py-1.5 border border-slate-300 rounded text-xs"
                    />
                    <input
                      type="text"
                      placeholder={isAm ? 'ማስታወሻ' : 'Evidence note'}
                      value={noteDraft[tx.id] || ''}
                      onChange={(e) => setNoteDraft((p) => ({ ...p, [tx.id!]: e.target.value }))}
                      className="px-3 py-1.5 border border-slate-300 rounded text-xs"
                    />
                    <button
                      type="button"
                      disabled={isSuspended}
                      onClick={() => handleEvidenceSubmit(tx.id!)}
                      className="px-3 py-1.5 border border-[#0B1D3A] text-[#0B1D3A] hover:bg-[#0B1D3A] hover:text-white rounded text-xs font-semibold disabled:opacity-50"
                    >
                      {isAm ? 'ማስረጃ አስገባ' : 'Submit Evidence'}
                    </button>
                  </div>
                )}

                {/* Employer refund request for completed/paid */}
                {role === 'employer' && (tx.status === 'completed' || tx.status === 'paid') && tx.id && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      placeholder={isAm ? 'የተመላሽ ክፍያ ምክንያት...' : 'Reason for refund request...'}
                      value={refundReason[tx.id] || ''}
                      onChange={(e) => setRefundReason((p) => ({ ...p, [tx.id!]: e.target.value }))}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded text-xs"
                    />
                    <button
                      type="button"
                      disabled={isSuspended}
                      onClick={() => handleRefundReq(tx)}
                      className="px-3 py-1.5 border border-red-300 text-red-700 hover:bg-red-50 rounded text-xs font-semibold disabled:opacity-50"
                    >
                      {isAm ? 'ተመላሽ ጠይቅ' : 'Request Refund'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Worker: Maraki-Collected Payout Records */}
      {role === 'worker' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h4 className="text-sm font-semibold text-[#0B1D3A]">
              {isAm ? 'የማራኪ የሠራተኛ ክፍያ መዝገቦች (Payouts)' : 'Maraki-Managed Payouts'}
            </h4>
          </div>
          {payouts.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              {isAm ? 'ምንም የክፍያ ማስተላለፊያ መዝገብ የለም።' : 'No worker payout records yet.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {payouts.map((po) => (
                <div key={po.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-[#0B1D3A] tabular-nums">{formatEtb(po.amountEtb)}</p>
                    <p className="text-slate-500">
                      Method: {po.method} {po.payoutReference ? `· Ref: ${po.payoutReference}` : ''}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded border border-slate-200 bg-[#F7F8FA] font-semibold text-[#0B1D3A]">
                    {po.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
