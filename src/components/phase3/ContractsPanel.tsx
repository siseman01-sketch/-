import { useEffect, useState } from 'react';
import { CheckCircle2, FileText, Printer, Scale } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatEtb } from '../../lib/payments';
import {
  acceptContract,
  fetchContractHistory,
  fetchEmployerContracts,
  fetchWorkerContracts,
} from '../../lib/dbPhase3';
import { ETHIOPIA_ESIGN_NOTICE } from '../../lib/phase3Constants';
import type { ContractHistoryRecord, ContractRecord } from '../../lib/phase3Types';

interface ContractsPanelProps {
  role: 'employer' | 'worker';
  isSuspended?: boolean;
}

export function ContractsPanel({ role, isSuspended = false }: ContractsPanelProps) {
  const { lang, user } = useApp();
  const isAm = lang === 'am';
  const uid = user?.uid || '';

  const [contracts, setContracts] = useState<ContractRecord[]>([]);
  const [historyMap, setHistoryMap] = useState<Record<string, ContractHistoryRecord[]>>({});
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [disclaimerChecked, setDisclaimerChecked] = useState<Record<string, boolean>>({});

  const loadContracts = async () => {
    if (!uid) return;
    setLoading(true);
    try {
      const list =
        role === 'employer'
          ? await fetchEmployerContracts(uid).catch(() => [])
          : await fetchWorkerContracts(uid).catch(() => []);
      setContracts(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContracts();
  }, [uid, role]);

  const handleLoadHistory = async (contractId: string) => {
    const items = await fetchContractHistory(contractId);
    setHistoryMap((prev) => ({ ...prev, [contractId]: items }));
  };

  const handleAccept = async (c: ContractRecord) => {
    if (!c.id) return;
    if (!disclaimerChecked[c.id]) {
      setErr(
        isAm
          ? 'እባክዎ መጀመሪያ የሕግ ግምገማ ማሳሰቢያውን ያንብቡና ያረጋግጡ።'
          : 'Please acknowledge the Ethiopian legal review disclaimer before accepting.',
      );
      return;
    }
    setErr('');
    setMsg('');
    try {
      await acceptContract(c, role);
      setMsg(
        isAm
          ? `የውል ${c.contractNumber} ዲጂታል መቀበያ ተመዝግቧል።`
          : `Digital acceptance recorded for contract ${c.contractNumber}.`,
      );
      await loadContracts();
      await handleLoadHistory(c.id);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to record acceptance.');
    }
  };

  const handleDownloadText = (c: ContractRecord) => {
    const lines = [
      `MARAKI DOMESTIC & SECURITY SERVICES`,
      `CONTRACT NUMBER: ${c.contractNumber} (Version ${c.version})`,
      `TYPE: ${c.contractType === 'maraki_managed_employment' ? 'Maraki-Managed Employment Contract' : 'Independent Worker Service Agreement'}`,
      `STATUS: ${c.status}`,
      `--------------------------------------------------`,
      `Employer: ${c.employerName}`,
      `Worker: ${c.workerName || 'Assigned Pending'}`,
      `Service Category: ${c.serviceCategory}`,
      `Location: ${c.workLocation}`,
      `Schedule: ${c.workSchedule}`,
      `Agreed Compensation: ${formatEtb(c.salaryEtb)} (${c.paymentModel === 'maraki_collected' ? 'Maraki-Collected' : 'Direct Employer-to-Worker'})`,
      `Start Date: ${c.startDate}${c.endDate ? ` | End Date: ${c.endDate}` : ''}`,
      ``,
      `JOB DESCRIPTION:`,
      c.jobDescription,
      ``,
      `DUTIES & RESPONSIBILITIES:`,
      c.dutiesText,
      ``,
      `CANCELLATION TERMS:`,
      c.cancellationTerms,
      ``,
      `REPLACEMENT TERMS:`,
      c.replacementTerms,
      ``,
      `ACCEPTANCE HISTORY:`,
      `Employer Accepted: ${c.employerAcceptedAt || 'Pending'}`,
      `Worker Accepted: ${c.workerAcceptedAt || 'Pending'}`,
      ``,
      `LEGAL NOTICE:`,
      ETHIOPIA_ESIGN_NOTICE.en,
    ].join('\n');
    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${c.contractNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="bg-[#F7F8FA] border border-slate-200 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-700">
        <Scale className="w-4 h-4 text-[#9C751D] mt-0.5 shrink-0" />
        <p>{isAm ? ETHIOPIA_ESIGN_NOTICE.am : ETHIOPIA_ESIGN_NOTICE.en}</p>
      </div>

      {msg && (
        <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-lg flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          <span>{msg}</span>
        </p>
      )}
      {err && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-4 py-2 rounded-lg">{err}</p>}

      {loading ? (
        <p className="text-sm text-slate-500">{isAm ? 'በመጫን ላይ...' : 'Loading contracts...'}</p>
      ) : contracts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <FileText className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-[#0B1D3A]">
            {isAm ? 'እስካሁን ምንም ዲጂታል ውል የለም' : 'No Digital Contracts Yet'}
          </p>
          <p className="text-xs text-slate-600">
            {isAm
              ? 'የቅጥር ጥያቄዎች ሲጸድቁ አስተዳዳሪው ውሎችን እዚህ ይልካል።'
              : 'When an administrator generates a contract from an approved hiring request, it will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {contracts.map((c) => {
            const alreadyAccepted =
              role === 'employer' ? Boolean(c.employerAcceptedAt) : Boolean(c.workerAcceptedAt);
            const hist = c.id ? historyMap[c.id] : undefined;
            return (
              <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#9C751D]">
                      {c.contractType === 'maraki_managed_employment'
                        ? isAm
                          ? 'የማራኪ የቅጥር ውል'
                          : 'Maraki-Managed Employment Contract'
                        : isAm
                          ? 'የግል ሠራተኛ አገልግሎት ስምምነት'
                          : 'Independent Worker Service Agreement'}
                    </p>
                    <h4 className="text-base font-bold text-[#0B1D3A] mt-0.5 tabular-nums">
                      {c.contractNumber} · v{c.version}
                    </h4>
                    <p className="text-xs text-slate-600 mt-1">
                      {c.serviceCategory} · {c.workLocation} · {formatEtb(c.salaryEtb)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded border border-slate-200 bg-[#F7F8FA] text-[#0B1D3A]">
                      {c.status.replace('_', ' ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDownloadText(c)}
                      className="text-xs font-semibold text-[#0B1D3A] border border-slate-200 px-2.5 py-1 rounded hover:bg-slate-50 inline-flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{isAm ? 'አውርድ' : 'Download'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700 bg-[#F7F8FA] p-4 rounded-lg border border-slate-100">
                  <div>
                    <p className="font-semibold text-[#0B1D3A]">{isAm ? 'ተግባራትና ኃላፊነቶች' : 'Duties & Responsibilities'}</p>
                    <p className="mt-1 whitespace-pre-line">{c.dutiesText}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#0B1D3A]">{isAm ? 'መሰረዣና መተኪያ ውሎች' : 'Cancellation & Replacement'}</p>
                    <p className="mt-1">{c.cancellationTerms}</p>
                    <p className="mt-1 text-slate-600">{c.replacementTerms}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                  <p>
                    Employer: {c.employerAcceptedAt ? `Accepted (${c.employerAcceptedAt.slice(0, 10)})` : 'Pending'} · Worker:{' '}
                    {c.workerAcceptedAt ? `Accepted (${c.workerAcceptedAt.slice(0, 10)})` : 'Pending'}
                  </p>
                  {c.id && (
                    <button
                      type="button"
                      onClick={() => handleLoadHistory(c.id!)}
                      className="text-[#0B1D3A] font-semibold hover:text-[#9C751D]"
                    >
                      {isAm ? 'ታሪክ አሳይ' : 'View Version History'}
                    </button>
                  )}
                </div>

                {hist && (
                  <div className="border-t border-slate-100 pt-3 space-y-1 text-xs text-slate-600">
                    {hist.map((h) => (
                      <p key={h.id}>
                        · v{h.version} [{h.actorRole}] {h.action}: {h.summary}
                      </p>
                    ))}
                  </div>
                )}

                {!alreadyAccepted && c.id && (
                  <div className="border-t border-slate-100 pt-4 space-y-3">
                    <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(disclaimerChecked[c.id])}
                        onChange={(e) =>
                          setDisclaimerChecked((p) => ({ ...p, [c.id!]: e.target.checked }))
                        }
                        className="mt-0.5 accent-[#0B1D3A]"
                      />
                      <span>
                        {isAm
                          ? 'ይህ ዲጂታል መቀበያ ፍቃዴን እንደሚመዘግብና እንደ አስገዳጅ የሕግ ፊርማ ከመቆጠሩ በፊት የሕግ ግምገማ እንደሚመከር ተረድቻለሁ።'
                          : 'I acknowledge this records digital acceptance only and independent legal review is advised under Ethiopian law.'}
                      </span>
                    </label>
                    <button
                      type="button"
                      disabled={isSuspended}
                      onClick={() => handleAccept(c)}
                      className="px-4 py-2 bg-[#0B1D3A] hover:bg-[#16315B] disabled:opacity-50 text-white text-xs font-semibold rounded-md"
                    >
                      {isAm ? 'ውሉን እቀበላለሁ' : 'Record My Acceptance'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
