import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Flag, ShieldCheck, Star } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  fetchReviewsByReviewer,
  fetchReviewsByTarget,
  submitEngagementReview,
  submitReviewReport,
} from '../../lib/dbPhase3';
import type { ReviewRecord } from '../../lib/phase3Types';
import type { HiringRequestRecord } from '../../lib/types';

interface ReviewsPanelProps {
  role: 'employer' | 'worker';
  requests: HiringRequestRecord[];
  isSuspended?: boolean;
}

export function ReviewsPanel({ role, requests, isSuspended = false }: ReviewsPanelProps) {
  const { lang, user, account } = useApp();
  const isAm = lang === 'am';
  const uid = user?.uid || '';

  const [submitted, setSubmitted] = useState<ReviewRecord[]>([]);
  const [received, setReceived] = useState<ReviewRecord[]>([]);
  const [selectedReqId, setSelectedReqId] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');

  const completedRequests = requests.filter((r) => r.status === 'completed');

  const loadAll = async () => {
    if (!uid) return;
    const [mine, forMe] = await Promise.all([
      fetchReviewsByReviewer(uid).catch(() => []),
      fetchReviewsByTarget(uid).catch(() => []),
    ]);
    setSubmitted(mine);
    setReceived(forMe);
  };

  useEffect(() => {
    loadAll();
  }, [uid]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const req = completedRequests.find((r) => r.id === selectedReqId);
    if (!req || !req.id) {
      setErr(isAm ? 'እባክዎ የተጠናቀቀ የቅጥር ስራ ይምረጡ።' : 'Please select a completed engagement.');
      return;
    }
    const targetUid = role === 'employer' ? req.workerOwnerUid : req.employerUid;
    if (!targetUid) {
      setErr(isAm ? 'የተቃራኒው ወገን መለያ አልተገኘም።' : 'Counterparty account ID is unavailable.');
      return;
    }
    if (comment.trim().length < 5) {
      setErr(isAm ? 'እባክዎ ቢያንስ 5 ፊደላት ያለው አስተያየት ይጻፉ።' : 'Please write at least 5 characters of feedback.');
      return;
    }
    setSaving(true);
    try {
      await submitEngagementReview({
        hiringRequestId: req.id,
        reviewerName: account?.fullName || user?.displayName || (role === 'employer' ? 'Employer' : 'Worker'),
        reviewerRole: role,
        targetUid,
        targetWorkerId: role === 'employer' ? req.workerId : undefined,
        targetName: role === 'employer' ? req.workerDisplayName || 'Worker' : req.employerName,
        rating,
        comment: comment.trim(),
      });
      setMsg(isAm ? 'ግምገማዎ በተሳካ ሁኔታ ተልኳል።' : 'Verified engagement review submitted.');
      setComment('');
      setSelectedReqId('');
      await loadAll();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to submit review.');
    } finally {
      setSaving(false);
    }
  };

  const handleReport = async (reviewId: string) => {
    if (reportReason.trim().length < 5) return;
    try {
      await submitReviewReport(reviewId, 'Inappropriate content', reportReason.trim());
      setMsg(isAm ? 'ሪፖርትዎ ለአስተዳዳሪ ግምገማ ተልኳል።' : 'Review reported for admin moderation.');
      setReportingId(null);
      setReportReason('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not report review.');
    }
  };

  const avgRating =
    received.length > 0
      ? (received.reduce((acc, r) => acc + r.rating, 0) / received.length).toFixed(1)
      : null;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-[#0B1D3A]">
            {isAm ? 'የተረጋገጡ ግምገማዎች እና ደረጃዎች' : 'Verified Reviews & Ratings'}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            {isAm
              ? 'ግምገማ መስጠት የሚቻለው በተጠናቀቁ እና በተሳተፉባቸው ቅጥሮች ላይ ብቻ ነው።'
              : 'Reviews are restricted to completed engagements you participated in. Duplicate reviews are blocked.'}
          </p>
        </div>
        {avgRating && (
          <div className="flex items-center gap-1.5 text-sm font-bold text-[#0B1D3A]">
            <Star className="w-4 h-4 fill-[#C8A24A] text-[#C8A24A]" />
            <span className="tabular-nums">{avgRating} / 5 ({received.length})</span>
          </div>
        )}
      </div>

      {msg && (
        <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-lg flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          <span>{msg}</span>
        </p>
      )}
      {err && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-4 py-2 rounded-lg">{err}</p>}

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h4 className="text-sm font-semibold text-[#0B1D3A]">
          {isAm ? 'አዲስ ግምገማ ያስገቡ' : 'Submit a Review for a Completed Engagement'}
        </h4>
        {completedRequests.length === 0 ? (
          <p className="text-xs text-slate-500">
            {isAm
              ? 'ግምገማ ለመስጠት ቢያንስ አንድ የተጠናቀቀ የቅጥር ስራ ያስፈልጋል።'
              : 'You have no completed engagements eligible for review yet.'}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs font-medium text-slate-700 space-y-1">
                <span>{isAm ? 'የተጠናቀቀ ቅጥር' : 'Completed Engagement'}</span>
                <select
                  value={selectedReqId}
                  onChange={(e) => setSelectedReqId(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
                >
                  <option value="">{isAm ? '— ይምረጡ —' : '— Select —'}</option>
                  {completedRequests.map((r) => {
                    const already = submitted.some((s) => s.hiringRequestId === r.id);
                    return (
                      <option key={r.id} value={r.id} disabled={already}>
                        {r.serviceCategory} · {role === 'employer' ? r.workerDisplayName || 'Worker' : r.employerName}
                        {already ? ' (Reviewed)' : ''}
                      </option>
                    );
                  })}
                </select>
              </label>

              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-700">{isAm ? 'ደረጃ (1–5)' : 'Star Rating'}</p>
                <div className="flex items-center gap-1.5 pt-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className="p-1"
                      aria-label={`Rate ${n} stars`}
                    >
                      <Star
                        className={`w-6 h-6 ${n <= rating ? 'fill-[#C8A24A] text-[#C8A24A]' : 'text-slate-300'}`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <label className="block text-xs font-medium text-slate-700 space-y-1">
              <span>{isAm ? 'የእርስዎ ግብረመልስ' : 'Written Feedback'}</span>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                required
                minLength={5}
                maxLength={1000}
                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                placeholder={isAm ? 'ስለ አገልግሎቱ ወይም የሥራ ግንኙነቱ ያጋሩ...' : 'Share factual feedback about the engagement...'}
              />
            </label>

            <button
              type="submit"
              disabled={saving || isSuspended}
              className="px-4 py-2 bg-[#0B1D3A] hover:bg-[#16315B] disabled:opacity-50 text-white text-xs font-semibold rounded-md"
            >
              {saving ? (isAm ? 'በመላክ ላይ...' : 'Submitting...') : isAm ? 'ግምገማ ላክ' : 'Submit Verified Review'}
            </button>
          </>
        )}
      </form>

      {/* Received reviews */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h4 className="text-sm font-semibold text-[#0B1D3A]">
          {isAm ? 'የተቀበሉ ግምገማዎች' : 'Reviews Received'}
        </h4>
        {received.length === 0 ? (
          <p className="text-xs text-slate-500">{isAm ? 'ምንም ግምገማ አልተቀበሉም።' : 'No reviews received yet.'}</p>
        ) : (
          received.map((r) => (
            <div key={r.id} className="p-4 border border-slate-200 rounded-lg bg-[#F7F8FA] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#0B1D3A]">{r.reviewerName}</span>
                  <span className="text-[11px] text-emerald-700 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verified Engagement
                  </span>
                </div>
                <span className="text-xs font-bold text-[#9C751D] tabular-nums">{r.rating} / 5 ★</span>
              </div>
              <p className="text-xs text-slate-700">{r.comment}</p>
              {r.id && reportingId !== r.id && (
                <button
                  type="button"
                  onClick={() => setReportingId(r.id!)}
                  className="text-[11px] text-slate-500 hover:text-red-700 inline-flex items-center gap-1"
                >
                  <Flag className="w-3 h-3" />
                  <span>{isAm ? 'ሪፖርት አድርግ' : 'Report'}</span>
                </button>
              )}
              {reportingId === r.id && r.id && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="Reason for reporting..."
                    className="flex-1 px-2.5 py-1 border border-slate-300 rounded text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleReport(r.id!)}
                    className="px-2.5 py-1 bg-red-700 text-white rounded text-xs font-semibold"
                  >
                    Send
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
