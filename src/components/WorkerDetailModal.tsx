import { FormEvent, useState } from 'react';
import {
  X,
  MapPin,
  Clock,
  ShieldCheck,
  Heart,
  Flag,
  MessageSquare,
  Calendar,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { signInWithGoogle } from '../lib/firebase';
import { submitProfileReport, getOrCreateConversation } from '../lib/dbPhase2';
import { reportProfileSchema } from '../lib/matching';
import { getDisplayInitials } from '../lib/validation';
import type { PublicWorker } from '../lib/types';
import { SafeImage } from './SafeImage';

interface WorkerDetailModalProps {
  worker: PublicWorker | null;
  onClose: () => void;
  isFavorite: boolean;
  onToggleFavorite: (worker: PublicWorker) => void;
  onRequestHiring: (worker: PublicWorker) => void;
  onScheduleInterview?: (worker: PublicWorker) => void;
}

export function WorkerDetailModal({
  worker,
  onClose,
  isFavorite,
  onToggleFavorite,
  onRequestHiring,
  onScheduleInterview,
}: WorkerDetailModalProps) {
  const { lang, t, user: firebaseUser, account: userAccount, navigate } = useApp();
  const isAm = lang === 'am';

  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState('Inaccurate profile information');
  const [reportDetails, setReportDetails] = useState('');
  const [reportError, setReportError] = useState('');
  const [reportSuccess, setReportSuccess] = useState(false);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [msgError, setMsgError] = useState('');

  if (!worker) return null;

  const availabilityLabel = {
    full_time: t.common.fullTime,
    part_time: t.common.partTime,
    live_in: t.common.liveIn,
    shift_based: t.common.shiftBased,
  }[worker.availability];

  const verificationLabel = {
    verified: t.common.verified,
    pending_review: t.common.pendingReview,
    unverified: t.common.unverified,
  }[worker.verificationStatus];

  const handleMessageClick = async () => {
    setMsgError('');
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    if (!worker.ownerUid || worker.isDemo) {
      setMsgError(
        isAm
          ? 'ይህ የማሳያ መገለጫ ስለሆነ ቀጥታ መልዕክት የለውም። እባክዎ የቅጥር ጥያቄ ይላኩ።'
          : 'Direct messaging is available for approved marketplace accounts. Send a hiring request instead.',
      );
      return;
    }
    try {
      await getOrCreateConversation({
        employerUid: firebaseUser.uid,
        employerName: userAccount?.fullName || firebaseUser.displayName || 'Employer',
        workerUid: worker.ownerUid,
        workerName: worker.displayName,
        subject: `Inquiry: ${worker.profession}`,
      });
      onClose();
      navigate('/employer-dashboard');
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : 'Unable to start conversation.');
    }
  };

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setReportError('');
    if (!firebaseUser) {
      setReportError(isAm ? 'መገለጫ ሪፖርት ለማድረግ እባክዎ ይግቡ።' : 'Please sign in to submit a report.');
      return;
    }
    const parsed = reportProfileSchema.safeParse({
      reason: reportReason,
      details: reportDetails,
    });
    if (!parsed.success) {
      setReportError(parsed.error.issues[0]?.message || 'Check your report details.');
      return;
    }
    setReportSubmitting(true);
    try {
      await submitProfileReport({
        workerId: worker.id,
        workerDisplayName: worker.displayName,
        reason: parsed.data.reason,
        details: parsed.data.details,
      });
      setReportSuccess(true);
      setReportDetails('');
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Could not submit report.');
    } finally {
      setReportSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1D3A]/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="worker-detail-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 z-10">
          <div className="min-w-0">
            <p
              className={`text-xs font-semibold ${
                worker.employmentType === 'maraki_managed' ? 'text-[#0B1D3A]' : 'text-[#9C751D]'
              }`}
            >
              {worker.employmentType === 'maraki_managed'
                ? t.common.managedBadge
                : t.common.independentBadge}
              {worker.isDemo ? ` · ${t.common.demoLabel}` : ''}
            </p>
            <h2 id="worker-detail-title" className="text-xl font-semibold text-[#0B1D3A] truncate">
              {worker.profession} — {worker.displayName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-[#0B1D3A] rounded-md shrink-0"
            aria-label={isAm ? 'ዝጋ' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid sm:grid-cols-12 gap-6 items-start">
            <div className="sm:col-span-5 aspect-[4/3] bg-[#0B1D3A] rounded-lg overflow-hidden">
              {worker.photoUrl ? (
                <SafeImage
                  src={worker.photoUrl}
                  alt={worker.displayName}
                  fallbackTitle={getDisplayInitials(worker.displayName)}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#D9B45B] text-3xl font-semibold">
                  {getDisplayInitials(worker.displayName)}
                </div>
              )}
            </div>

            <div className="sm:col-span-7 space-y-3">
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  {worker.subCity}, {worker.city}
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="w-4 h-4 text-slate-400" />
                  {worker.experienceYears} {t.common.yearsExp}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <p className="text-slate-500">{isAm ? 'መገኘት' : 'Availability'}</p>
                  <p className="font-semibold text-[#0B1D3A] mt-0.5">{availabilityLabel}</p>
                </div>
                <div>
                  <p className="text-slate-500">{isAm ? 'የሚጠበቅ ደመወዝ' : 'Expected Salary'}</p>
                  <p className="font-semibold text-[#0B1D3A] mt-0.5">{worker.expectedSalary}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-slate-500">{isAm ? 'የማረጋገጫ ሁኔታ' : 'Verification Status'}</p>
                  <p className="inline-flex items-center gap-1.5 font-semibold text-slate-800 mt-0.5">
                    <ShieldCheck
                      className={`w-4 h-4 ${
                        worker.verificationStatus === 'verified' ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    />
                    {verificationLabel}
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-500 pt-1">
                {worker.employmentType === 'maraki_managed'
                  ? isAm
                    ? 'ይህ መገለጫ በማራኪ የሚተዳደር የሥራ ምድብን ይወክላል። የግል ስልክ ቁጥር፣ ትክክለኛ አድራሻና ሰነዶች አይታዩም።'
                    : 'Managed staffing model coordinated directly through Maraki. Private phone numbers, exact addresses, and documents remain confidential.'
                  : isAm
                    ? 'ይህ ሠራተኛ የግል የገበያ መድረክ አባል ነው፤ የማራኪ ሠራተኛ አይደለም። የግል አድራሻና ሰነዶች በይፋ አይታዩም።'
                    : 'Independent marketplace worker — not a Maraki employee. Private phone numbers, exact addresses, and identity documents remain confidential.'}
              </p>
            </div>
          </div>

          <div className="space-y-4 border-t border-slate-100 pt-5">
            <div>
              <h3 className="text-sm font-semibold text-[#0B1D3A] mb-1.5">
                {isAm ? 'ስለ ሠራተኛው' : 'Professional Bio'}
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed">{worker.bio}</p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div>
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                  {isAm ? 'ክህሎቶች' : 'Skills'}
                </h3>
                <p className="text-slate-800">{worker.skills.join(' · ')}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                  {isAm ? 'ቋንቋዎች' : 'Languages'}
                </h3>
                <p className="text-slate-800">{worker.languages.join(' · ')}</p>
              </div>
            </div>
          </div>

          {msgError && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
              {msgError}
            </p>
          )}

          {/* Primary actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestHiring(worker);
              }}
              className="px-4 py-2 bg-[#0B1D3A] hover:bg-[#16315B] text-white text-xs font-semibold rounded-md transition-colors maraki-focus whitespace-nowrap"
            >
              {isAm ? 'የቅጥር ጥያቄ ላክ' : 'Send Hiring Request'}
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(worker)}
              className={`px-3.5 py-2 border text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 maraki-focus whitespace-nowrap ${
                isFavorite
                  ? 'border-[#C49A3A] bg-[#C49A3A]/10 text-[#0B1D3A]'
                  : 'border-slate-300 text-slate-700 hover:border-[#0B1D3A]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#C49A3A] text-[#C49A3A]' : ''}`} />
              <span>{isFavorite ? (isAm ? 'ተቀምጧል' : 'Saved') : isAm ? 'አስቀምጥ' : 'Save Worker'}</span>
            </button>

            {onScheduleInterview && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onScheduleInterview(worker);
                }}
                className="px-3.5 py-2 border border-slate-300 text-slate-700 hover:border-[#0B1D3A] text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 maraki-focus whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{isAm ? 'ቃለ-መጠይቅ' : 'Schedule Interview'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleMessageClick}
              className="px-3.5 py-2 border border-slate-300 text-slate-700 hover:border-[#0B1D3A] text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 maraki-focus whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{isAm ? 'መልዕክት' : 'Message'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowReport((prev) => !prev);
                setReportSuccess(false);
              }}
              className="sm:ml-auto px-2 py-2 text-xs font-medium text-slate-500 hover:text-red-700 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{isAm ? 'መገለጫ ሪፖርት' : 'Report Profile'}</span>
            </button>
          </div>

          {showReport && (
            <div className="border-t border-slate-200 pt-4">
              {reportSuccess ? (
                <div className="flex items-center gap-2 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3.5 py-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isAm
                      ? 'ሪፖርትዎ ለአስተዳዳሪ ግምገማ ተልኳል።'
                      : 'Thank you. Your report has been submitted for administrator review.'}
                  </span>
                </div>
              ) : (
                <form onSubmit={handleReportSubmit} className="space-y-3 bg-[#F7F8FA] border border-slate-200 rounded-lg p-4">
                  <p className="text-xs font-semibold text-[#0B1D3A]">
                    {isAm ? 'መገለጫ ሪፖርት ማድረጊያ' : 'Report a Concern About This Profile'}
                  </p>
                  {reportError && (
                    <div className="flex items-center gap-2 text-xs text-red-700">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{reportError}</span>
                    </div>
                  )}
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Inaccurate profile information">
                      {isAm ? 'የተሳሳተ መረጃ' : 'Inaccurate profile information'}
                    </option>
                    <option value="Unprofessional conduct">
                      {isAm ? 'ተገቢ ያልሆነ ሥነ-ምግባር' : 'Unprofessional conduct'}
                    </option>
                    <option value="Suspected impersonation or scam">
                      {isAm ? 'የማጭበርበር ጥርጣሬ' : 'Suspected impersonation or scam'}
                    </option>
                    <option value="Other concern">{isAm ? 'ሌላ ምክንያት' : 'Other concern'}</option>
                  </select>
                  <textarea
                    rows={2}
                    required
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder={isAm ? 'ችግሩን በዝርዝር ይግለጹ...' : 'Describe the concern clearly (at least 10 characters)...'}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowReport(false)}
                      className="px-3 py-1.5 text-xs text-slate-600"
                    >
                      {isAm ? 'ሰርዝ' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={reportSubmitting}
                      className="px-4 py-1.5 bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white text-xs font-semibold rounded-md"
                    >
                      {reportSubmitting ? (isAm ? 'በመላክ ላይ...' : 'Sending...') : isAm ? 'ሪፖርት ላክ' : 'Submit Report'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
