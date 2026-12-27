import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Gift, CheckCircle2 } from 'lucide-react';
import {
  adminUpdateReferralRecord,
  fetchAllReferralRecords,
  fetchReferralSettings,
  saveReferralSettings,
} from '../../lib/dbPhase4';
import { DEFAULT_REFERRAL_SETTINGS } from '../../lib/phase4Constants';
import type { ReferralRecord, ReferralSettings } from '../../lib/phase4Types';

export function AdminReferralsTab() {
  const [settings, setSettings] = useState<ReferralSettings>(DEFAULT_REFERRAL_SETTINGS);
  const [records, setRecords] = useState<ReferralRecord[]>([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [s, r] = await Promise.all([
        fetchReferralSettings(),
        fetchAllReferralRecords().catch(() => []),
      ]);
      setSettings(s);
      setRecords(r);
    } catch {
      setError('Could not load referral records.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      await saveReferralSettings(settings);
      setMsg('Referral ETB reward settings saved.');
    } catch {
      setError('Could not save referral settings.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[#0B1D3A] inline-flex items-center gap-2">
          <Gift className="w-5 h-5 text-[#9C751D]" />
          Referral &amp; Loyalty Program Management
        </h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Self-referrals and duplicate referred accounts are blocked. Rewards are never disbursed automatically without administrator approval.
        </p>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="flex items-center gap-2 text-xs font-semibold text-[#0B1D3A] cursor-pointer pt-4">
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked }))}
            />
            <span>Program Enabled</span>
          </label>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Employer Reward (ETB)</label>
            <input
              type="number"
              min={0}
              value={settings.employerRewardEtb}
              onChange={(e) => setSettings((s) => ({ ...s, employerRewardEtb: Number(e.target.value) }))}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Worker Reward (ETB)</label>
            <input
              type="number"
              min={0}
              value={settings.workerRewardEtb}
              onChange={(e) => setSettings((s) => ({ ...s, workerRewardEtb: Number(e.target.value) }))}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Max Rewards / User</label>
            <input
              type="number"
              min={1}
              max={100}
              value={settings.maxRewardsPerUser}
              onChange={(e) => setSettings((s) => ({ ...s, maxRewardsPerUser: Number(e.target.value) }))}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md tabular-nums"
            />
          </div>
        </div>
        <button type="submit" className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md">
          Save Referral Rules
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">Code</th>
              <th className="py-3 px-4">Referrer</th>
              <th className="py-3 px-4">Referred User</th>
              <th className="py-3 px-4">Reward (ETB)</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {records.length === 0 ? (
              <tr><td colSpan={5} className="py-6 text-center text-slate-500">No referral submissions yet.</td></tr>
            ) : (
              records.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4 font-mono text-[#0B1D3A]">{r.referralCode}</td>
                  <td className="py-3 px-4">{r.referrerName} ({r.referrerRole})</td>
                  <td className="py-3 px-4">{r.referredName} ({r.referredRole})</td>
                  <td className="py-3 px-4 tabular-nums font-semibold">{r.rewardAmountEtb.toLocaleString()} ETB</td>
                  <td className="py-3 px-4">
                    <select
                      value={r.status}
                      onChange={async (e) => {
                        if (!r.id) return;
                        await adminUpdateReferralRecord(
                          r.id,
                          e.target.value as ReferralRecord['status'],
                          `Updated by admin`,
                        );
                        await loadAll();
                      }}
                      className="px-2 py-1 text-[11px] bg-white border border-slate-300 rounded"
                    >
                      {['submitted', 'verified', 'approved', 'rejected', 'paid_manual'].map((s) => (
                        <option key={s} value={s}>{s.replace('_', ' ')}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
