import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Copy, Gift, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  fetchMyReferralRecords,
  fetchReferralCodeByCode,
  fetchReferralSettings,
  getOrCreateMyReferralCode,
  submitReferralRecord,
} from '../../lib/dbPhase4';
import { DEFAULT_REFERRAL_SETTINGS } from '../../lib/phase4Constants';
import { validateReferralSubmission } from '../../lib/phase4Logic';
import type {
  ReferralCodeRecord,
  ReferralRecord,
  ReferralSettings,
} from '../../lib/phase4Types';

interface ReferralsPanelProps {
  role: 'employer' | 'worker';
  displayName: string;
  isSuspended?: boolean;
}

export function ReferralsPanel({ role, displayName, isSuspended }: ReferralsPanelProps) {
  const { lang, user } = useApp();
  const isAm = lang === 'am';

  const [settings, setSettings] = useState<ReferralSettings>(DEFAULT_REFERRAL_SETTINGS);
  const [myCode, setMyCode] = useState<ReferralCodeRecord | null>(null);
  const [records, setRecords] = useState<ReferralRecord[]>([]);
  const [inputCode, setInputCode] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const loadAll = useCallback(async () => {
    if (!user) return;
    try {
      const [s, r] = await Promise.all([
        fetchReferralSettings(),
        fetchMyReferralRecords(user.uid).catch(() => []),
      ]);
      setSettings(s);
      setRecords(r);
      if (s.enabled) {
        const code = await getOrCreateMyReferralCode(displayName, role);
        setMyCode(code);
      }
    } catch {
      setError(isAm ? 'የማስተዋወቂያ መረጃን መጫን አልተቻለም።' : 'Could not load referral details.');
    }
  }, [user, displayName, role, isAm]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const shareUrl = myCode
    ? `${window.location.origin}/register?ref=${encodeURIComponent(myCode.code)}`
    : '';

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMsg(shareUrl);
    }
  };

  const handleSubmitCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setMsg('');
    setError('');
    try {
      const codeRecord = await fetchReferralCodeByCode(inputCode);
      const check = validateReferralSubmission({
        settings,
        codeRecord,
        referredUid: user.uid,
        existingReferrals: records,
      });
      if (!check.allowed || !codeRecord) {
        setError(check.reason || 'Referral code cannot be applied.');
        return;
      }
      await submitReferralRecord({
        referralCode: codeRecord.code,
        referrerUid: codeRecord.ownerUid,
        referrerName: codeRecord.ownerName,
        referrerRole: codeRecord.ownerRole,
        referredName: displayName,
        referredRole: role,
        rewardAmountEtb: check.rewardAmountEtb,
      });
      setInputCode('');
      setMsg(
        isAm
          ? 'የማስተዋወቂያ ኮድዎ ተመዝግቧል። ሽልማቱ በአስተዳዳሪ ከተረጋገጠ በኋላ ይጸድቃል።'
          : 'Referral code submitted! Rewards require administrator verification before issuance.',
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit referral code.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#0B1D3A] inline-flex items-center gap-2">
              <Gift className="w-5 h-5 text-[#9C751D]" />
              {isAm ? 'የማስተዋወቂያና ሽልማት ፕሮግራም' : 'Referral & Loyalty Program'}
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              {isAm ? settings.eligibilityNoteAm : settings.eligibilityNoteEn}
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded bg-[#F7F8FA] border border-slate-200 text-[#0B1D3A] tabular-nums shrink-0">
            {(role === 'employer' ? settings.employerRewardEtb : settings.workerRewardEtb).toLocaleString()} ETB
          </span>
        </div>

        {!settings.enabled ? (
          <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3.5 py-2.5">
            {isAm ? 'ፕሮግራሙ በጊዜያዊነት ቆሟል።' : 'The referral program is currently paused by administrators.'}
          </p>
        ) : myCode ? (
          <div className="bg-[#F7F8FA] border border-slate-200 rounded-lg p-4 space-y-2">
            <p className="text-[11px] font-semibold text-slate-500">
              {isAm ? 'የእርስዎ ልዩ የማስተዋወቂያ ኮድ' : 'Your Unique Referral Code'}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-lg font-bold font-mono text-[#0B1D3A] tracking-wider">
                {myCode.code}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 text-xs font-semibold bg-[#0B1D3A] text-white rounded-md inline-flex items-center gap-1.5"
              >
                {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-[#D9B45B]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? (isAm ? 'ተቀድቷል' : 'Copied') : isAm ? 'ሊንኩን ቅዳ' : 'Copy Link'}</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 break-all">{shareUrl}</p>
          </div>
        ) : null}

        {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{msg}</div>}
        {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

        {settings.enabled && (
          <form onSubmit={handleSubmitCode} className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
            <input
              type="text"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder={isAm ? 'የጋበዘዎትን ሰው ኮድ ያስገቡ (MRK-...)' : 'Enter referrer code (MRK-...)'}
              className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-slate-300 rounded-md font-mono uppercase"
            />
            <button
              type="submit"
              disabled={isSuspended || !inputCode.trim()}
              className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md disabled:opacity-50"
            >
              {isAm ? 'ኮድ አስገባ' : 'Apply Code'}
            </button>
          </form>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#0B1D3A]">
          {isAm ? 'የማስተዋወቂያ ታሪክ' : 'Referral History'} ({records.length})
        </h3>
        {records.length === 0 ? (
          <p className="text-xs text-slate-500">
            {isAm ? 'እስካሁን ምንም ማስተዋወቂያ አልተመዘገበም።' : 'No referrals tracked yet.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {records.map((r) => (
              <div key={r.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#0B1D3A]">{r.referredName} ← {r.referrerName}</p>
                  <p className="text-[11px] text-slate-500 font-mono">{r.referralCode}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-[#0B1D3A] tabular-nums">{r.rewardAmountEtb.toLocaleString()} ETB</p>
                  <p className="text-[11px] capitalize text-slate-600">{r.status.replace('_', ' ')}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
