import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  History,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import {
  DEFAULT_PAYMENT_SETTINGS,
  downloadCsv,
  formatEtb,
  summarizeTransactions,
  toCsv,
  toIsoDate,
} from '../../lib/payments';
import {
  adminFetchAllCommissions,
  adminFetchAllPayouts,
  adminFetchAllRefunds,
  adminFetchAllTransactions,
  adminFetchAuditLogs,
  adminProcessRefund,
  adminSavePaymentSettings,
  adminUpdatePayoutStatus,
  adminVerifyOrUpdateTransaction,
  fetchPaymentSettings,
} from '../../lib/dbPhase3';
import type {
  CommissionRecord,
  FeeCalculationType,
  FinancialAuditLogRecord,
  PaymentSettingsRecord,
  PaymentTransactionRecord,
  ProviderAvailabilityInfo,
  RefundRecord,
  WorkerPayoutRecord,
} from '../../lib/phase3Types';

export function AdminPaymentsTab() {
  const [settings, setSettings] = useState<PaymentSettingsRecord>(DEFAULT_PAYMENT_SETTINGS);
  const [draft, setDraft] = useState<PaymentSettingsRecord>(DEFAULT_PAYMENT_SETTINGS);
  const [settingsNotes, setSettingsNotes] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const [providers, setProviders] = useState<ProviderAvailabilityInfo[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransactionRecord[]>([]);
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [payouts, setPayouts] = useState<WorkerPayoutRecord[]>([]);
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<FinancialAuditLogRecord[]>([]);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [payoutRefDraft, setPayoutRefDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setErr('');
    try {
      const [s, txs, comms, pays, refs, logs, provRes] = await Promise.all([
        fetchPaymentSettings(),
        adminFetchAllTransactions().catch(() => []),
        adminFetchAllCommissions().catch(() => []),
        adminFetchAllPayouts().catch(() => []),
        adminFetchAllRefunds().catch(() => []),
        adminFetchAuditLogs(60).catch(() => []),
        fetch('/api/payments/providers')
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      setSettings(s);
      setDraft(s);
      setTransactions(txs);
      setCommissions(comms);
      setPayouts(pays);
      setRefunds(refs);
      setAuditLogs(logs);
      if (provRes?.providers) setProviders(provRes.providers);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load payment records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const summary = useMemo(
    () => summarizeTransactions(transactions, { from: dateFrom || undefined, to: dateTo || undefined }),
    [transactions, dateFrom, dateTo],
  );

  const handleSaveSettings = async () => {
    setErr('');
    setMsg('');
    try {
      JSON.parse(draft.categoryRatesJson || '{}');
    } catch {
      setErr('Category fee overrides must be valid JSON.');
      return;
    }
    setSavingSettings(true);
    try {
      await adminSavePaymentSettings(
        {
          marakiManagedEnabled: draft.marakiManagedEnabled,
          directWorkerEnabled: draft.directWorkerEnabled,
          allowIndependentOnMarakiModel: draft.allowIndependentOnMarakiModel,
          defaultMarakiFeeType: draft.defaultMarakiFeeType,
          defaultMarakiFeeValue: Number(draft.defaultMarakiFeeValue) || 0,
          defaultDirectCommissionType: draft.defaultDirectCommissionType,
          defaultDirectCommissionValue: Number(draft.defaultDirectCommissionValue) || 0,
          categoryRatesJson: draft.categoryRatesJson || '{}',
          sandboxMode: draft.sandboxMode,
        },
        settings,
        settingsNotes || 'Updated via Admin Payment Management Settings',
      );
      setMsg('Payment Management Settings saved and recorded in immutable audit log.');
      setSettingsNotes('');
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to save payment settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Reference',
      'Model',
      'Employment Type',
      'Category',
      'Employer',
      'Worker',
      'Gross ETB',
      'Maraki Fee ETB',
      'Commission ETB',
      'Worker Payable ETB',
      'Provider',
      'Mode',
      'Status',
      'Date',
    ];
    const rows = transactions.map((t) => [
      t.referenceCode,
      t.paymentModel,
      t.employmentType,
      t.serviceCategory,
      t.employerName,
      t.workerName || '',
      t.grossAmountEtb,
      t.marakiFeeEtb,
      t.platformCommissionEtb,
      t.workerPayableEtb,
      t.provider,
      t.providerMode,
      t.status,
      toIsoDate(t.createdAt),
    ]);
    downloadCsv(`maraki-financial-report-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(headers, rows));
  };

  return (
    <div className="space-y-8">
      {msg && (
        <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-2.5 rounded-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </p>
      )}
      {err && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-4 py-2.5 rounded-lg">{err}</p>}

      {/* 1. PAYMENT MANAGEMENT SETTINGS (TWO INDEPENDENT SWITCHES) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#9C751D] uppercase tracking-wide">
              Payment Management Settings
            </p>
            <h2 className="text-xl font-bold text-[#0B1D3A] mt-1">
              Independent Payment Model Controls
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-2xl">
              Both payment systems can run simultaneously or be switched off independently. Disabling a model blocks only new transactions—existing histories, refunds, and contracts remain intact. Every change is logged immutably.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveSettings}
            disabled={savingSettings}
            className="px-4 py-2 bg-[#0B1D3A] hover:bg-[#16315B] disabled:opacity-50 text-white text-xs font-semibold rounded-md"
          >
            {savingSettings ? 'Saving...' : 'Save Settings & Log Change'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Switch A */}
          <div className="p-5 rounded-xl border border-slate-200 bg-[#F7F8FA] space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#0B1D3A]">A. Maraki-Managed Payment System</p>
                <p className="text-xs text-slate-600 mt-0.5">Employer → Maraki → Worker (Model A)</p>
              </div>
              <button
                type="button"
                aria-label="Toggle Maraki-Managed Payment System"
                onClick={() => setDraft((d) => ({ ...d, marakiManagedEnabled: !d.marakiManagedEnabled }))}
                className="shrink-0"
              >
                {draft.marakiManagedEnabled ? (
                  <ToggleRight className="w-9 h-9 text-emerald-600" />
                ) : (
                  <ToggleLeft className="w-9 h-9 text-slate-400" />
                )}
              </button>
            </div>
            <p className={`text-xs font-semibold ${draft.marakiManagedEnabled ? 'text-emerald-700' : 'text-slate-500'}`}>
              Status: {draft.marakiManagedEnabled ? 'ACTIVE' : 'DEACTIVATED (new transactions blocked)'}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <select
                value={draft.defaultMarakiFeeType}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, defaultMarakiFeeType: e.target.value as FeeCalculationType }))
                }
                className="px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed (ETB)</option>
              </select>
              <input
                type="number"
                min={0}
                step="0.1"
                value={draft.defaultMarakiFeeValue}
                onChange={(e) => setDraft((d) => ({ ...d, defaultMarakiFeeValue: Number(e.target.value) }))}
                className="px-2.5 py-1.5 border border-slate-300 rounded text-xs tabular-nums"
              />
            </div>
          </div>

          {/* Switch B */}
          <div className="p-5 rounded-xl border border-slate-200 bg-[#F7F8FA] space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#0B1D3A]">B. Direct Worker Payment System</p>
                <p className="text-xs text-slate-600 mt-0.5">Employer → Independent Worker (Model B)</p>
              </div>
              <button
                type="button"
                aria-label="Toggle Direct Worker Payment System"
                onClick={() => setDraft((d) => ({ ...d, directWorkerEnabled: !d.directWorkerEnabled }))}
                className="shrink-0"
              >
                {draft.directWorkerEnabled ? (
                  <ToggleRight className="w-9 h-9 text-emerald-600" />
                ) : (
                  <ToggleLeft className="w-9 h-9 text-slate-400" />
                )}
              </button>
            </div>
            <p className={`text-xs font-semibold ${draft.directWorkerEnabled ? 'text-emerald-700' : 'text-slate-500'}`}>
              Status: {draft.directWorkerEnabled ? 'ACTIVE' : 'DEACTIVATED (new transactions blocked)'}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <select
                value={draft.defaultDirectCommissionType}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, defaultDirectCommissionType: e.target.value as FeeCalculationType }))
                }
                className="px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed (ETB)</option>
              </select>
              <input
                type="number"
                min={0}
                step="0.1"
                value={draft.defaultDirectCommissionValue}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, defaultDirectCommissionValue: Number(e.target.value) }))
                }
                className="px-2.5 py-1.5 border border-slate-300 rounded text-xs tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.allowIndependentOnMarakiModel}
              onChange={(e) =>
                setDraft((d) => ({ ...d, allowIndependentOnMarakiModel: e.target.checked }))
              }
              className="accent-[#0B1D3A]"
            />
            <span>Permit independent marketplace agreements to opt into Maraki-Collected Model A</span>
          </label>
          <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.sandboxMode}
              onChange={(e) => setDraft((d) => ({ ...d, sandboxMode: e.target.checked }))}
              className="accent-[#0B1D3A]"
            />
            <span>Keep Sandbox Simulation enabled (no real funds moved)</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold text-slate-700">Category Fee Overrides (JSON)</span>
            <textarea
              rows={2}
              value={draft.categoryRatesJson}
              onChange={(e) => setDraft((d) => ({ ...d, categoryRatesJson: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-300 rounded font-mono text-[11px]"
              placeholder='{"residential guard":{"modelA":{"type":"percentage","value":18}}}'
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold text-slate-700">Audit Note for This Change</span>
            <input
              type="text"
              value={settingsNotes}
              onChange={(e) => setSettingsNotes(e.target.value)}
              placeholder="e.g., Adjusted security guard commission rate"
              className="w-full px-3 py-2 border border-slate-300 rounded text-xs"
            />
          </label>
        </div>
      </section>

      {/* 2. PROVIDER AVAILABILITY STATUS */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#9C751D]" />
          <h3 className="text-base font-bold text-[#0B1D3A]">Payment Gateway Configuration Status</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {providers.map((p) => (
            <div key={p.id} className="p-3.5 border border-slate-200 rounded-lg bg-[#F7F8FA] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-[#0B1D3A]">{p.label}</p>
                <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${p.mode === 'live' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                  {p.mode.replace('_', ' ')}
                </span>
              </div>
              <p className="text-slate-600">{p.note}</p>
              {p.missingEnvVars.length > 0 && (
                <p className="text-[10px] text-slate-500 font-mono">Missing: {p.missingEnvVars.join(', ')}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 3. FINANCIAL MANAGEMENT DASHBOARD KPIs */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-[#0B1D3A]">Financial Management Dashboard (ETB)</h3>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-2.5 py-1.5 border border-slate-300 rounded" />
            <span className="text-slate-500">to</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-2.5 py-1.5 border border-slate-300 rounded" />
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 border border-[#0B1D3A] text-[#0B1D3A] hover:bg-[#0B1D3A] hover:text-white rounded font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Maraki Revenue', val: formatEtb(summary.totalRevenueEtb) },
            { label: 'Total Worker Payments', val: formatEtb(summary.totalWorkerPaymentsEtb) },
            { label: 'Maraki Service Fees (Model A)', val: formatEtb(summary.totalMarakiFeesEtb) },
            { label: 'Platform Commissions (Model B)', val: formatEtb(summary.totalPlatformCommissionsEtb) },
            { label: 'Completed Volume', val: `${formatEtb(summary.completedEtb)} (${summary.completedCount})` },
            { label: 'Pending / Verification', val: `${formatEtb(summary.pendingEtb)} (${summary.pendingCount})` },
            { label: 'Failed', val: `${formatEtb(summary.failedEtb)} (${summary.failedCount})` },
            { label: 'Refunds', val: `${formatEtb(summary.refundedEtb)} (${summary.refundedCount})` },
          ].map((kpi) => (
            <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-[11px] text-slate-500">{kpi.label}</p>
              <p className="text-base font-bold text-[#0B1D3A] mt-1 tabular-nums">{kpi.val}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. TRANSACTIONS TABLE */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h4 className="text-sm font-bold text-[#0B1D3A]">All Transactions ({transactions.length})</h4>
          {loading && <span className="text-xs text-slate-500">Refreshing...</span>}
        </div>
        {transactions.length === 0 ? (
          <p className="p-6 text-xs text-slate-500">No transactions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F7F8FA] border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Ref / Model</th>
                  <th className="px-4 py-2.5">Parties</th>
                  <th className="px-4 py-2.5">Amounts (ETB)</th>
                  <th className="px-4 py-2.5">Provider / Evidence</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Admin Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-4 py-3 font-medium text-[#0B1D3A]">
                      {tx.referenceCode}
                      <div className="text-[11px] text-slate-500">
                        {tx.paymentModel === 'maraki_collected' ? 'Model A' : 'Model B'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {tx.employerName} → {tx.workerName || 'Unassigned'}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <div>Gross: {formatEtb(tx.grossAmountEtb)}</div>
                      <div className="text-[11px] text-[#9C751D]">
                        Fee/Comm: {formatEtb(tx.marakiFeeEtb + tx.platformCommissionEtb)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {tx.provider} ({tx.providerMode})
                      {tx.providerReference && <div className="text-[11px]">Ref: {tx.providerReference}</div>}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0B1D3A]">{tx.status}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {(tx.status === 'pending' || tx.status === 'awaiting_verification' || tx.status === 'overdue') && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                setErr('');
                                try {
                                  await adminVerifyOrUpdateTransaction(tx, 'completed');
                                  setMsg(`Transaction ${tx.referenceCode} verified as paid.`);
                                  await loadAll();
                                } catch (e) {
                                  setErr(e instanceof Error ? e.message : 'Unable to verify transaction.');
                                }
                              }}
                              className="px-2 py-1 bg-emerald-700 text-white rounded text-[11px]"
                            >
                              Verify Paid
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setErr('');
                                try {
                                  await adminVerifyOrUpdateTransaction(tx, 'overdue');
                                  setMsg(`Transaction ${tx.referenceCode} marked overdue.`);
                                  await loadAll();
                                } catch (e) {
                                  setErr(e instanceof Error ? e.message : 'Unable to update transaction.');
                                }
                              }}
                              className="px-2 py-1 border border-amber-400 text-amber-800 rounded text-[11px]"
                            >
                              Overdue
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setErr('');
                                try {
                                  await adminVerifyOrUpdateTransaction(tx, 'failed', 'Verification failed');
                                  setMsg(`Transaction ${tx.referenceCode} marked failed.`);
                                  await loadAll();
                                } catch (e) {
                                  setErr(e instanceof Error ? e.message : 'Unable to update transaction.');
                                }
                              }}
                              className="px-2 py-1 border border-red-300 text-red-700 rounded text-[11px]"
                            >
                              Fail
                            </button>
                          </>
                        )}
                        {(tx.status === 'completed' || tx.status === 'paid') && (
                          <button
                            type="button"
                            onClick={async () => {
                              setErr('');
                              try {
                                await adminVerifyOrUpdateTransaction(tx, 'refunded', 'Admin refund');
                                setMsg(`Transaction ${tx.referenceCode} marked refunded.`);
                                await loadAll();
                              } catch (e) {
                                setErr(e instanceof Error ? e.message : 'Unable to refund transaction.');
                              }
                            }}
                            className="px-2 py-1 border border-slate-300 text-slate-700 rounded text-[11px]"
                          >
                            Mark Refunded
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 5. WORKER PAYOUTS & REFUNDS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h4 className="text-sm font-bold text-[#0B1D3A]">Worker Payouts ({payouts.length})</h4>
          {payouts.length === 0 ? (
            <p className="text-xs text-slate-500">No worker payouts queued yet.</p>
          ) : (
            payouts.map((po) => (
              <div key={po.id} className="p-3 border border-slate-200 rounded-lg text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="font-semibold text-[#0B1D3A]">{po.workerName}</span>
                  <span className="font-bold tabular-nums">{formatEtb(po.amountEtb)} · {po.status}</span>
                </div>
                {po.id && po.status !== 'paid' && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Payout ref #"
                      value={payoutRefDraft[po.id] || ''}
                      onChange={(e) => setPayoutRefDraft((p) => ({ ...p, [po.id!]: e.target.value }))}
                      className="flex-1 px-2 py-1 border border-slate-300 rounded text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        setErr('');
                        try {
                          await adminUpdatePayoutStatus(po, 'paid', payoutRefDraft[po.id!] || '');
                          setMsg(`Payout for ${po.workerName} marked paid.`);
                          await loadAll();
                        } catch (e) {
                          setErr(e instanceof Error ? e.message : 'Unable to update payout.');
                        }
                      }}
                      className="px-2.5 py-1 bg-[#0B1D3A] text-white rounded font-semibold"
                    >
                      Mark Paid
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h4 className="text-sm font-bold text-[#0B1D3A]">
            Refund Requests ({refunds.length}) · Commissions ({commissions.length})
          </h4>
          {refunds.length === 0 ? (
            <p className="text-xs text-slate-500">No refund requests submitted.</p>
          ) : (
            refunds.map((rf) => (
              <div key={rf.id} className="p-3 border border-slate-200 rounded-lg text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="font-semibold text-[#0B1D3A]">{rf.referenceCode}</span>
                  <span className="tabular-nums font-bold">{formatEtb(rf.amountEtb)} · {rf.status}</span>
                </div>
                <p className="text-slate-600">{rf.reason}</p>
                {rf.status === 'requested' && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setErr('');
                        try {
                          await adminProcessRefund(rf, 'completed');
                          setMsg(`Refund ${rf.referenceCode} completed.`);
                          await loadAll();
                        } catch (e) {
                          setErr(e instanceof Error ? e.message : 'Unable to approve refund.');
                        }
                      }}
                      className="px-2.5 py-1 bg-emerald-700 text-white rounded font-semibold"
                    >
                      Approve & Refund
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setErr('');
                        try {
                          await adminProcessRefund(rf, 'rejected');
                          setMsg(`Refund ${rf.referenceCode} rejected.`);
                          await loadAll();
                        } catch (e) {
                          setErr(e instanceof Error ? e.message : 'Unable to reject refund.');
                        }
                      }}
                      className="px-2.5 py-1 border border-red-300 text-red-700 rounded font-semibold"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </section>
      </div>

      {/* 6. IMMUTABLE FINANCIAL AUDIT LOG */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h4 className="text-sm font-bold text-[#0B1D3A] flex items-center gap-2">
          <History className="w-4 h-4 text-[#9C751D]" />
          <span>Immutable Financial Audit Log ({auditLogs.length})</span>
        </h4>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500">No audit log events recorded yet.</p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="p-3 border border-slate-200 rounded-lg bg-[#F7F8FA] text-[11px] space-y-1">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-bold text-[#0B1D3A]">{log.action} ({log.entityType}:{log.entityId})</span>
                  <span className="text-slate-500">{log.actorEmail} · {toIsoDate(log.createdAt).slice(0, 19).replace('T', ' ')}</span>
                </div>
                <p className="text-slate-600 font-mono break-all">Prev: {log.previousValue}</p>
                <p className="text-slate-800 font-mono break-all">New: {log.newValue}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
