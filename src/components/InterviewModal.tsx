import { FormEvent, useState } from 'react';
import { X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { createInterview } from '../lib/dbPhase2';
import { interviewSchema } from '../lib/matching';
import type { InterviewMethod } from '../lib/types';

interface InterviewModalProps {
  open: boolean;
  onClose: () => void;
  workerId: string;
  workerOwnerUid?: string;
  workerName: string;
  hiringRequestId?: string;
  onSuccess?: () => void;
}

export function InterviewModal({
  open,
  onClose,
  workerId,
  workerOwnerUid,
  workerName,
  hiringRequestId,
  onSuccess,
}: InterviewModalProps) {
  const { lang, account: userAccount, user: firebaseUser } = useApp();
  const isAm = lang === 'am';

  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('10:00');
  const [method, setMethod] = useState<InterviewMethod>('in_person');
  const [locationOrLink, setLocationOrLink] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const parsed = interviewSchema.safeParse({
      scheduledDate,
      scheduledTime,
      method,
      locationOrLink,
      notes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || (isAm ? 'መረጃዎን ያረጋግጡ።' : 'Please check all required fields.'));
      return;
    }

    setSubmitting(true);
    try {
      await createInterview({
        hiringRequestId,
        employerName: userAccount?.fullName || firebaseUser?.displayName || 'Employer',
        workerId,
        workerOwnerUid,
        workerName,
        ...parsed.data,
      });
      setDone(true);
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : isAm ? 'ቃለ-መጠይቁን መያዝ አልተቻለም።' : 'Could not schedule interview.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1D3A]/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="interview-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full">
        <div className="border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#9C751D]">
              {isAm ? 'የቃለ-መጠይቅ ቀጠሮ' : 'Interview Scheduling'}
            </p>
            <h2 id="interview-modal-title" className="text-lg font-semibold text-[#0B1D3A]">
              {workerName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-[#0B1D3A] rounded-md"
            aria-label={isAm ? 'ዝጋ' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {done ? (
            <div className="py-4 text-center space-y-3">
              <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
              <h3 className="text-base font-semibold text-[#0B1D3A]">
                {isAm ? 'የቃለ-መጠይቅ ጥያቄ ተልኳል' : 'Interview Request Sent'}
              </h3>
              <p className="text-sm text-slate-600">
                {isAm
                  ? 'ሁኔታውን በዳሽቦርድዎ የቃለ-መጠይቆች ክፍል መከታተል ይችላሉ።'
                  : 'You can track confirmation or reschedule updates in your Interviews tab.'}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 bg-[#0B1D3A] text-white text-sm font-semibold rounded-md"
              >
                {isAm ? 'ተመለስ' : 'Done'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error && (
                <div className="flex items-start gap-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md px-3 py-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAm ? 'ቀን *' : 'Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md maraki-focus"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAm ? 'ሰዓት *' : 'Time *'}
                  </label>
                  <input
                    type="time"
                    required
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md maraki-focus"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isAm ? 'ዘዴ *' : 'Method *'}
                </label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as InterviewMethod)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                >
                  <option value="in_person">{isAm ? 'በአካል' : 'In Person'}</option>
                  <option value="online">{isAm ? 'በመስመር / ስልክ' : 'Online / Video'}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {method === 'in_person'
                    ? isAm
                      ? 'የስብሰባ ቦታ'
                      : 'Meeting Location (avoid sharing exact private address prematurely)'
                    : isAm
                      ? 'የመስመር ሊንክ ወይም መረጃ'
                      : 'Meeting Link or Call Instructions'}
                </label>
                <input
                  type="text"
                  value={locationOrLink}
                  onChange={(e) => setLocationOrLink(e.target.value)}
                  placeholder={method === 'in_person' ? 'e.g., Maraki Office / Public landmark' : 'e.g., Video call link shared prior'}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isAm ? 'ማስታወሻዎች' : 'Notes (optional)'}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm text-slate-600 hover:text-[#0B1D3A]"
                >
                  {isAm ? 'ሰርዝ' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#0B1D3A] hover:bg-[#16315B] disabled:opacity-60 text-white text-sm font-semibold rounded-md"
                >
                  {submitting ? (isAm ? 'በመላክ ላይ...' : 'Sending...') : isAm ? 'ቀጠሮ ላክ' : 'Request Interview'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
