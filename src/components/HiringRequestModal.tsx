import { FormEvent, useState } from 'react';
import { X, CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { signInWithGoogle } from '../lib/firebase';
import { DEFAULT_SERVICE_CATEGORIES, ETHIOPIAN_CITIES } from '../lib/constants';
import { createHiringRequest } from '../lib/dbPhase2';
import { hiringRequestSchema } from '../lib/matching';
import type { AvailabilityType, EmploymentType, PublicWorker } from '../lib/types';

interface HiringRequestModalProps {
  open: boolean;
  onClose: () => void;
  worker?: PublicWorker | null;
  onSuccess?: () => void;
}

export function HiringRequestModal({ open, onClose, worker, onSuccess }: HiringRequestModalProps) {
  const { lang, user: firebaseUser, account: userAccount, navigate } = useApp();

  const [employerName, setEmployerName] = useState(userAccount?.fullName || firebaseUser?.displayName || '');
  const [serviceCategory, setServiceCategory] = useState(worker?.profession || 'Housekeeper');
  const [workerType, setWorkerType] = useState<EmploymentType>(worker?.employmentType || 'maraki_managed');
  const [workLocation, setWorkLocation] = useState(
    worker ? `${worker.subCity}, ${worker.city}` : 'Bole, Addis Ababa',
  );
  const [jobDescription, setJobDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [salaryRange, setSalaryRange] = useState(worker?.expectedSalary || 'Negotiable (ETB)');
  const [workSchedule, setWorkSchedule] = useState<AvailabilityType>(worker?.availability || 'full_time');
  const [accommodation, setAccommodation] = useState('');
  const [additionalRequirements, setAdditionalRequirements] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdId, setCreatedId] = useState('');

  if (!open) return null;

  const isAm = lang === 'am';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const parsed = hiringRequestSchema.safeParse({
      employerName,
      serviceCategory,
      workerType,
      workLocation,
      jobDescription,
      startDate,
      salaryRange,
      workSchedule,
      accommodation,
      additionalRequirements,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || (isAm ? 'እባክዎ መረጃዎን ያረጋግጡ።' : 'Please check your input.'));
      return;
    }

    setSubmitting(true);
    try {
      const id = await createHiringRequest({
        ...parsed.data,
        workerId: worker && !worker.isDemo ? worker.id : undefined,
        workerOwnerUid: worker?.ownerUid || undefined,
        workerDisplayName: worker?.displayName || undefined,
        matchSummary: worker
          ? `Requested ${worker.displayName} (${worker.employmentType === 'maraki_managed' ? 'Maraki-Managed' : 'Independent'})`
          : undefined,
      });
      setCreatedId(id);
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : isAm ? 'ጥያቄውን መላክ አልተቻለም።' : 'Could not submit hiring request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1D3A]/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hiring-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-4 z-10">
          <div>
            <p className="text-xs font-semibold text-[#9C751D]">
              {isAm ? 'የቅጥር ጥያቄ' : 'Hiring Request'}
            </p>
            <h2 id="hiring-modal-title" className="text-xl font-semibold text-[#0B1D3A]">
              {worker
                ? `${isAm ? 'ጥያቄ ለ' : 'Request for '} ${worker.displayName}`
                : isAm
                  ? 'አዲስ የቅጥር ጥያቄ ይላኩ'
                  : 'Submit a Hiring Request'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-[#0B1D3A] rounded-md maraki-focus"
            aria-label={isAm ? 'ዝጋ' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {!firebaseUser ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">
                {isAm
                  ? 'የቅጥር ጥያቄ ለመላክ፣ ሁኔታውን ለመከታተል እና ከሠራተኞች ጋር በደህንነት ለመገናኘት እባክዎ ይግቡ።'
                  : 'Sign in to submit hiring requests, track their status in your Employer Dashboard, and communicate securely.'}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => signInWithGoogle()}
                  className="px-5 py-2.5 bg-[#0B1D3A] hover:bg-[#16315B] text-white text-sm font-semibold rounded-md transition-colors maraki-focus"
                >
                  {isAm ? 'በGoogle ይግቡ' : 'Continue with Google'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/hire-staff');
                  }}
                  className="px-5 py-2.5 border border-slate-300 text-slate-800 hover:border-[#0B1D3A] text-sm font-semibold rounded-md transition-colors maraki-focus"
                >
                  {isAm ? 'በቅጥር ቅጽ ይቀጥሉ' : 'Use Public Inquiry Form'}
                </button>
              </div>
            </div>
          ) : createdId ? (
            <div className="py-6 text-center space-y-4">
              <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
              <h3 className="text-lg font-semibold text-[#0B1D3A]">
                {isAm ? 'የቅጥር ጥያቄዎ ተልኳል' : 'Hiring Request Submitted'}
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                {isAm
                  ? 'ጥያቄዎ በአሠሪ ዳሽቦርድዎ ውስጥ ተቀምጧል። አስተዳዳሪዎቻችን ወይም የተመረጠው ሠራተኛ ሁኔታውን ሲያዘምኑ ማሳወቂያ ይደርስዎታል።'
                  : 'Your request is saved in your Employer Dashboard. You will receive updates there as it is reviewed or answered.'}
              </p>
              <p className="text-xs text-slate-500 font-mono">Ref: {createdId.slice(0, 12)}</p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/employer-dashboard');
                  }}
                  className="px-5 py-2.5 bg-[#0B1D3A] hover:bg-[#16315B] text-white text-sm font-semibold rounded-md transition-colors maraki-focus"
                >
                  {isAm ? 'የአሠሪ ዳሽቦርድ ይክፈቱ' : 'Open Employer Dashboard'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 border border-slate-300 text-slate-700 text-sm font-medium rounded-md hover:border-slate-500"
                >
                  {isAm ? 'ዝጋ' : 'Close'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {worker?.isDemo && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3.5 py-2.5">
                  {isAm
                    ? 'ማሳሰቢያ፡ ይህ የማሳያ መገለጫ ነው። ጥያቄዎ እንደ አጠቃላይ የቅጥር ጥያቄ ለማራኪ ይላካል።'
                    : 'Note: This is an illustrative demo listing. Your request will be logged as a general staffing request for review.'}
                </p>
              )}

              {error && (
                <div className="flex items-start gap-2 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md px-3.5 py-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAm ? 'የአሠሪ ስም *' : 'Employer Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={employerName}
                    onChange={(e) => setEmployerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAm ? 'የአገልግሎት ዘርፍ *' : 'Service Category *'}
                  </label>
                  <select
                    value={serviceCategory}
                    onChange={(e) => setServiceCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                  >
                    {worker && !DEFAULT_SERVICE_CATEGORIES.some((c) => c.titleEn === worker.profession) && (
                      <option value={worker.profession}>{worker.profession}</option>
                    )}
                    {DEFAULT_SERVICE_CATEGORIES.map((cat) => (
                      <option key={cat.slug} value={cat.titleEn}>
                        {isAm ? cat.titleAm : cat.titleEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAm ? 'የቅጥር ሞዴል *' : 'Employment Model *'}
                  </label>
                  <select
                    value={workerType}
                    onChange={(e) => setWorkerType(e.target.value as EmploymentType)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                  >
                    <option value="maraki_managed">
                      {isAm ? 'በማራኪ የሚተዳደር' : 'Maraki-Managed Employee'}
                    </option>
                    <option value="independent">
                      {isAm ? 'የግል ሠራተኛ (ገበያ)' : 'Independent Marketplace Worker'}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAm ? 'የሥራ ቦታ (ከተማ / ክፍለ ከተማ) *' : 'Work Location (Area, City) *'}
                  </label>
                  <input
                    type="text"
                    required
                    list="maraki-hr-cities"
                    value={workLocation}
                    onChange={(e) => setWorkLocation(e.target.value)}
                    placeholder={isAm ? 'ምሳሌ፡ ቦሌ፣ አዲስ አበባ' : 'e.g., Bole, Addis Ababa'}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                  />
                  <datalist id="maraki-hr-cities">
                    {ETHIOPIAN_CITIES.map((city) => (
                      <option key={city} value={city} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAm ? 'የሥራ መርሐግብር *' : 'Schedule *'}
                  </label>
                  <select
                    value={workSchedule}
                    onChange={(e) => setWorkSchedule(e.target.value as AvailabilityType)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                  >
                    <option value="full_time">{isAm ? 'ሙሉ ጊዜ' : 'Full-Time'}</option>
                    <option value="part_time">{isAm ? 'ትርፍ ጊዜ' : 'Part-Time'}</option>
                    <option value="live_in">{isAm ? 'አዳሪ' : 'Live-In'}</option>
                    <option value="shift_based">{isAm ? 'በፈረቃ' : 'Shift-Based'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAm ? 'የሚጀመርበት ቀን' : 'Preferred Start Date'}
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAm ? 'የደመወዝ ግምት *' : 'Salary Range *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={salaryRange}
                    onChange={(e) => setSalaryRange(e.target.value)}
                    placeholder="e.g., 8,000–12,000 ETB"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isAm ? 'የሥራ ዝርዝር *' : 'Job Description & Responsibilities *'}
                </label>
                <textarea
                  rows={3}
                  required
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder={
                    isAm
                      ? 'የዕለት ተዕለት ሥራዎችን፣ የቤተሰብ ብዛትን እና የሚፈልጉትን ልምድ ይግለጹ...'
                      : 'Describe duties, household context, and key expectations...'
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAm ? 'የመኖሪያ ሁኔታ (ካለ)' : 'Accommodation Details (optional)'}
                  </label>
                  <input
                    type="text"
                    value={accommodation}
                    onChange={(e) => setAccommodation(e.target.value)}
                    placeholder={isAm ? 'ምሳሌ፡ የግል ክፍል ይቀርባል' : 'e.g., Private room provided'}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAm ? 'ተጨማሪ መስፈርቶች' : 'Additional Requirements (optional)'}
                  </label>
                  <input
                    type="text"
                    value={additionalRequirements}
                    onChange={(e) => setAdditionalRequirements(e.target.value)}
                    placeholder={isAm ? 'ምሳሌ፡ የቋንቋ ወይም የማብሰል ችሎታ' : 'e.g., Languages, driving license'}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-[#0B1D3A]"
                >
                  {isAm ? 'ሰርዝ' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-[#0B1D3A] hover:bg-[#16315B] disabled:opacity-60 text-white text-sm font-semibold rounded-md transition-colors maraki-focus"
                >
                  {submitting
                    ? isAm
                      ? 'በመላክ ላይ...'
                      : 'Submitting...'
                    : isAm
                      ? 'የቅጥር ጥያቄ ላክ'
                      : 'Submit Request'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
