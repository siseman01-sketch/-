import { X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { PublicWorker } from '../lib/types';

interface CompareWorkersModalProps {
  open: boolean;
  onClose: () => void;
  workers: PublicWorker[];
  onRemove: (workerId: string) => void;
  onRequest: (worker: PublicWorker) => void;
}

export function CompareWorkersModal({
  open,
  onClose,
  workers,
  onRemove,
  onRequest,
}: CompareWorkersModalProps) {
  const { lang, t } = useApp();
  const isAm = lang === 'am';

  if (!open || workers.length === 0) return null;

  const formatAvailability = (avail: PublicWorker['availability']) =>
    ({
      full_time: t.common.fullTime,
      part_time: t.common.partTime,
      live_in: t.common.liveIn,
      shift_based: t.common.shiftBased,
    })[avail];

  const formatVerification = (v: PublicWorker['verificationStatus']) =>
    ({
      verified: t.common.verified,
      pending_review: t.common.pendingReview,
      unverified: t.common.unverified,
    })[v];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1D3A]/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 max-w-5xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 z-10">
          <div>
            <p className="text-xs font-semibold text-[#9C751D]">
              {isAm ? 'የጎን-ለጎን ንጽጽር' : 'Side-by-Side Comparison'}
            </p>
            <h2 id="compare-modal-title" className="text-xl font-semibold text-[#0B1D3A]">
              {isAm ? `የተመረጡ ሠራተኞች (${workers.length})` : `Compare Selected Profiles (${workers.length})`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-[#0B1D3A] rounded-md"
            aria-label={isAm ? 'ዝጋ' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="text-left py-3 pr-4 text-xs font-semibold text-slate-500 w-36 align-top">
                  {isAm ? 'መለኪያ' : 'Attribute'}
                </th>
                {workers.map((w) => (
                  <th key={w.id} className="text-left py-3 px-4 align-top">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#9C751D]">
                          {w.employmentType === 'maraki_managed'
                            ? t.common.managedBadge
                            : t.common.independentBadge}
                        </p>
                        <p className="text-base font-semibold text-[#0B1D3A] mt-0.5">{w.profession}</p>
                        <p className="text-xs font-normal text-slate-500">{w.displayName}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(w.id)}
                        className="text-xs text-slate-400 hover:text-red-700"
                        aria-label="Remove from comparison"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500">{isAm ? 'አካባቢ' : 'Area'}</td>
                {workers.map((w) => (
                  <td key={w.id} className="py-3 px-4 text-slate-800">
                    {w.subCity}, {w.city}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500">{isAm ? 'ልምድ' : 'Experience'}</td>
                {workers.map((w) => (
                  <td key={w.id} className="py-3 px-4 text-slate-800 tabular-nums">
                    {w.experienceYears} {t.common.yearsExp}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500">{isAm ? 'መገኘት' : 'Availability'}</td>
                {workers.map((w) => (
                  <td key={w.id} className="py-3 px-4 text-slate-800">
                    {formatAvailability(w.availability)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500">{isAm ? 'የሚጠበቅ ደመወዝ' : 'Expected Salary'}</td>
                {workers.map((w) => (
                  <td key={w.id} className="py-3 px-4 text-slate-800">
                    {w.expectedSalary}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500">{isAm ? 'ቋንቋዎች' : 'Languages'}</td>
                {workers.map((w) => (
                  <td key={w.id} className="py-3 px-4 text-slate-800">
                    {w.languages.join(' · ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500">{isAm ? 'ክህሎቶች' : 'Skills'}</td>
                {workers.map((w) => (
                  <td key={w.id} className="py-3 px-4 text-slate-700 leading-relaxed">
                    {w.skills.join(', ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500">{isAm ? 'ማረጋገጫ' : 'Verification'}</td>
                {workers.map((w) => (
                  <td
                    key={w.id}
                    className={`py-3 px-4 font-medium ${
                      w.verificationStatus === 'verified' ? 'text-emerald-700' : 'text-slate-600'
                    }`}
                  >
                    {formatVerification(w.verificationStatus)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-4 pr-4" />
                {workers.map((w) => (
                  <td key={w.id} className="py-4 px-4">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRequest(w);
                      }}
                      className="w-full py-2 px-3 bg-[#0B1D3A] hover:bg-[#16315B] text-white text-xs font-semibold rounded-md transition-colors"
                    >
                      {isAm ? 'የቅጥር ጥያቄ' : 'Send Hiring Request'}
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
