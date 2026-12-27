import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Download, Plus, Star } from 'lucide-react';
import { downloadCsv, formatEtb, summarizeTransactions, toCsv } from '../../lib/payments';
import {
  adminFetchAllContracts,
  adminFetchAllCourses,
  adminFetchAllEnrollments,
  adminFetchAllReplacements,
  adminFetchAllReviewReports,
  adminFetchAllReviews,
  adminFetchAllTransactions,
  adminIssueCertificate,
  adminModerateReview,
  adminSaveCourse,
  adminUpdateReplacementRequest,
  generateContractFromRequest,
} from '../../lib/dbPhase3';
import { TRAINING_CATEGORY_LABELS } from '../../lib/phase3Constants';
import type {
  ContractRecord,
  CourseEnrollmentRecord,
  PaymentTransactionRecord,
  ReplacementRequestRecord,
  ReviewRecord,
  ReviewReportRecord,
  TrainingCategory,
  TrainingCourseRecord,
} from '../../lib/phase3Types';
import type { HiringRequestRecord, UserAccount, WorkerProfilePrivate } from '../../lib/types';

export function AdminContractsTab({ requests }: { requests: HiringRequestRecord[] }) {
  const [contracts, setContracts] = useState<ContractRecord[]>([]);
  const [reqId, setReqId] = useState('');
  const [salaryEtb, setSalaryEtb] = useState('8000');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [duties, setDuties] = useState('Perform agreed domestic or residential security duties respectfully and on schedule.');
  const [cancelTerms, setCancelTerms] = useState('Either party may cancel with 14 days written notice.');
  const [replaceTerms, setReplaceTerms] = useState('Maraki-managed agreements follow contractual replacement policy; independent agreements use optional marketplace matching.');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    setContracts(await adminFetchAllContracts().catch(() => []));
  };
  useEffect(() => {
    load();
  }, []);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    const req = requests.find((r) => r.id === reqId);
    if (!req) {
      setErr('Select an approved/accepted hiring request.');
      return;
    }
    try {
      await generateContractFromRequest(req, {
        salaryEtb: Number(salaryEtb) || 0,
        paymentModel: req.workerType === 'maraki_managed' ? 'maraki_collected' : 'direct_worker',
        startDate,
        endDate: endDate || undefined,
        dutiesText: duties,
        cancellationTerms: cancelTerms,
        replacementTerms: replaceTerms,
      });
      setMsg('Digital contract generated and sent to both parties.');
      await load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Unable to generate contract.');
    }
  };

  return (
    <div className="space-y-6">
      {msg && <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-lg flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" />{msg}</p>}
      {err && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-4 py-2 rounded-lg">{err}</p>}

      <form onSubmit={handleGenerate} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-bold text-[#0B1D3A]">Generate Digital Contract from Hiring Request</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <select value={reqId} onChange={(e) => setReqId(e.target.value)} required className="px-3 py-2 border border-slate-300 rounded bg-white">
            <option value="">— Select hiring request —</option>
            {requests.map((r) => (
              <option key={r.id} value={r.id}>
                {r.employerName} · {r.serviceCategory} ({r.status} · {r.workerType})
              </option>
            ))}
          </select>
          <input type="number" min={1} value={salaryEtb} onChange={(e) => setSalaryEtb(e.target.value)} placeholder="Salary (ETB)" className="px-3 py-2 border border-slate-300 rounded" />
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-3 py-2 border border-slate-300 rounded" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-3 py-2 border border-slate-300 rounded" />
        </div>
        <textarea rows={2} value={duties} onChange={(e) => setDuties(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded text-xs" placeholder="Duties & responsibilities" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <textarea rows={2} value={cancelTerms} onChange={(e) => setCancelTerms(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded text-xs" placeholder="Cancellation terms" />
          <textarea rows={2} value={replaceTerms} onChange={(e) => setReplaceTerms(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded text-xs" placeholder="Replacement terms" />
        </div>
        <button type="submit" className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md">
          Generate & Send Contract
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h4 className="text-sm font-bold text-[#0B1D3A]">All Contracts ({contracts.length})</h4>
        {contracts.length === 0 ? (
          <p className="text-xs text-slate-500">No contracts generated yet.</p>
        ) : (
          contracts.map((c) => (
            <div key={c.id} className="p-3.5 border border-slate-200 rounded-lg text-xs flex flex-wrap justify-between gap-2">
              <div>
                <p className="font-bold text-[#0B1D3A]">{c.contractNumber} · {c.contractType === 'maraki_managed_employment' ? 'Managed Employment' : 'Independent Service'}</p>
                <p className="text-slate-600">{c.employerName} ↔ {c.workerName || 'Unassigned'} · {formatEtb(c.salaryEtb)}</p>
              </div>
              <span className="px-2.5 py-0.5 border border-slate-200 rounded bg-[#F7F8FA] font-semibold text-[#0B1D3A] self-center">
                {c.status}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AdminTrainingTab() {
  const [courses, setCourses] = useState<TrainingCourseRecord[]>([]);
  const [enrollments, setEnrollments] = useState<CourseEnrollmentRecord[]>([]);
  const [form, setForm] = useState({
    titleEn: '',
    titleAm: '',
    category: 'domestic' as TrainingCategory,
    descriptionEn: '',
    descriptionAm: '',
    durationHours: 8,
    totalModules: 4,
    level: 'beginner' as 'beginner' | 'intermediate' | 'advanced',
    modulesSummaryEn: '',
    modulesSummaryAm: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    const [c, e] = await Promise.all([
      adminFetchAllCourses().catch(() => []),
      adminFetchAllEnrollments().catch(() => []),
    ]);
    setCourses(c);
    setEnrollments(e);
  };
  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const slug = form.titleEn.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60);
      await adminSaveCourse({
        slug,
        category: form.category,
        titleEn: form.titleEn.trim(),
        titleAm: form.titleAm.trim() || form.titleEn.trim(),
        descriptionEn: form.descriptionEn.trim(),
        descriptionAm: form.descriptionAm.trim() || form.descriptionEn.trim(),
        durationHours: Number(form.durationHours) || 6,
        totalModules: Math.max(1, Number(form.totalModules) || 4),
        level: form.level,
        modulesSummaryEn: form.modulesSummaryEn.trim() || 'Practical modules & conduct review',
        modulesSummaryAm: form.modulesSummaryAm.trim() || 'ተግባራዊ ስልጠና እና ሥነ-ምግባር',
        active: true,
      });
      setMsg('Training course created.');
      setForm({ ...form, titleEn: '', titleAm: '', descriptionEn: '', descriptionAm: '', modulesSummaryEn: '', modulesSummaryAm: '' });
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save training course.');
    }
  };

  return (
    <div className="space-y-6">
      {msg && <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-lg">{msg}</p>}
      {err && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-4 py-2 rounded-lg">{err}</p>}

      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
        <h3 className="text-base font-bold text-[#0B1D3A] flex items-center gap-2"><Plus className="w-4 h-4" />Create Training Course</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} placeholder="Course title (English)" className="px-3 py-2 border border-slate-300 rounded" />
          <input value={form.titleAm} onChange={(e) => setForm({ ...form, titleAm: e.target.value })} placeholder="Course title (Amharic)" className="px-3 py-2 border border-slate-300 rounded" />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as TrainingCategory })} className="px-3 py-2 border border-slate-300 rounded bg-white">
            {(Object.keys(TRAINING_CATEGORY_LABELS) as TrainingCategory[]).map((k) => (
              <option key={k} value={k}>{TRAINING_CATEGORY_LABELS[k].en}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea required rows={2} value={form.descriptionEn} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })} placeholder="Description (English)" className="px-3 py-2 border border-slate-300 rounded" />
          <textarea rows={2} value={form.descriptionAm} onChange={(e) => setForm({ ...form, descriptionAm: e.target.value })} placeholder="Description (Amharic)" className="px-3 py-2 border border-slate-300 rounded" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <input type="number" min={1} value={form.durationHours} onChange={(e) => setForm({ ...form, durationHours: Number(e.target.value) })} placeholder="Hours" className="px-3 py-2 border border-slate-300 rounded" />
          <input type="number" min={1} value={form.totalModules} onChange={(e) => setForm({ ...form, totalModules: Number(e.target.value) })} placeholder="Modules" className="px-3 py-2 border border-slate-300 rounded" />
          <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as 'beginner' | 'intermediate' | 'advanced' })} className="px-3 py-2 border border-slate-300 rounded bg-white">
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
        <button type="submit" className="px-4 py-2 bg-[#0B1D3A] text-white font-semibold rounded-md">Save Course</button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 text-xs">
          <h4 className="text-sm font-bold text-[#0B1D3A]">Custom Courses ({courses.length})</h4>
          {courses.length === 0 ? <p className="text-slate-500">Default 7 curriculum courses are shown publicly until custom courses are added.</p> : courses.map((c) => (
            <div key={c.id} className="p-3 border border-slate-200 rounded-lg">
              <p className="font-semibold text-[#0B1D3A]">{c.titleEn}</p>
              <p className="text-slate-500">{c.category} · {c.durationHours}h · {c.totalModules} modules</p>
            </div>
          ))}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 text-xs">
          <h4 className="text-sm font-bold text-[#0B1D3A]">Enrollments & Completion Records ({enrollments.length})</h4>
          {enrollments.length === 0 ? <p className="text-slate-500">No enrollments yet.</p> : enrollments.map((enr) => (
            <div key={enr.id} className="p-3 border border-slate-200 rounded-lg flex flex-wrap justify-between items-center gap-2">
              <div>
                <p className="font-semibold text-[#0B1D3A]">{enr.userName} · {enr.courseTitleEn}</p>
                <p className="text-slate-500">{enr.progressPercent}% ({enr.status})</p>
              </div>
              {enr.status === 'completed' && (
                <button
                  type="button"
                  onClick={async () => {
                    setErr('');
                    setMsg('');
                    try {
                      await adminIssueCertificate(enr);
                      setMsg(`Internal completion record issued for ${enr.userName}.`);
                    } catch (error) {
                      setErr(error instanceof Error ? error.message : 'Unable to issue completion record.');
                    }
                  }}
                  className="px-2.5 py-1 bg-[#9C751D] text-white rounded font-semibold inline-flex items-center gap-1"
                >
                  <Award className="w-3.5 h-3.5" />
                  Issue Record
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminReviewsTab() {
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [reports, setReports] = useState<ReviewReportRecord[]>([]);
  const load = async () => {
    const [r, rp] = await Promise.all([
      adminFetchAllReviews().catch(() => []),
      adminFetchAllReviewReports().catch(() => []),
    ]);
    setReviews(r);
    setReports(rp);
  };
  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 className="text-base font-bold text-[#0B1D3A] flex items-center gap-2"><Star className="w-4 h-4 text-[#9C751D]" />Verified Reviews Moderation ({reviews.length})</h3>
        {reviews.length === 0 ? <p className="text-xs text-slate-500">No reviews submitted yet.</p> : reviews.map((r) => (
          <div key={r.id} className="p-3.5 border border-slate-200 rounded-lg text-xs space-y-2">
            <div className="flex flex-wrap justify-between gap-2">
              <span className="font-semibold text-[#0B1D3A]">{r.reviewerName} → {r.targetName} ({r.rating}/5 ★)</span>
              <span className="font-semibold">{r.status}</span>
            </div>
            <p className="text-slate-600">{r.comment}</p>
            {r.id && (
              <div className="flex gap-2">
                <button type="button" onClick={async () => { await adminModerateReview(r.id!, 'published'); await load(); }} className="px-2 py-1 border border-emerald-300 text-emerald-700 rounded">Publish</button>
                <button type="button" onClick={async () => { await adminModerateReview(r.id!, 'hidden'); await load(); }} className="px-2 py-1 border border-red-300 text-red-700 rounded">Hide</button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 text-xs">
        <h4 className="text-sm font-bold text-[#0B1D3A]">Review Reports ({reports.length})</h4>
        {reports.length === 0 ? <p className="text-slate-500">No reported reviews.</p> : reports.map((rp) => (
          <div key={rp.id} className="p-3 border border-slate-200 rounded-lg">
            <p className="font-semibold text-[#0B1D3A]">Review: {rp.reviewId} · {rp.reason}</p>
            <p className="text-slate-600">{rp.details}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminReplacementsTab() {
  const [items, setItems] = useState<ReplacementRequestRecord[]>([]);
  const [matchDraft, setMatchDraft] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const load = async () => setItems(await adminFetchAllReplacements().catch(() => []));
  useEffect(() => {
    load();
  }, []);

  const handleAction = async (
    item: ReplacementRequestRecord,
    patch: { status: 'approved' | 'matched' | 'rejected'; replacementWorkerName?: string },
    successText: string,
  ) => {
    setErr('');
    setMsg('');
    try {
      await adminUpdateReplacementRequest(item, patch);
      setMsg(successText);
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to update replacement request.');
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <h3 className="text-base font-bold text-[#0B1D3A]">Worker Replacement Queue ({items.length})</h3>
      {msg && <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg">{msg}</p>}
      {err && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">{err}</p>}
      {items.length === 0 ? <p className="text-xs text-slate-500">No replacement requests yet.</p> : items.map((item) => (
        <div key={item.id} className="p-4 border border-slate-200 rounded-lg bg-[#F7F8FA] text-xs space-y-2">
          <div className="flex flex-wrap justify-between gap-2">
            <div>
              <p className="font-bold text-[#0B1D3A]">{item.employerName} · Previous: {item.previousWorkerName}</p>
              <p className="text-[#9C751D] font-semibold">
                {item.obligationType === 'contractual_managed' ? 'Contractual Replacement Obligation (Managed)' : 'Optional Marketplace Matching (Independent)'}
              </p>
            </div>
            <span className="px-2 py-0.5 border border-slate-200 bg-white rounded font-semibold">{item.status}</span>
          </div>
          <p className="text-slate-700">{item.reason}: {item.description}</p>
          {item.id && (
            <div className="flex flex-wrap gap-2 pt-1">
              <input
                type="text"
                placeholder="Replacement worker name"
                value={matchDraft[item.id] || ''}
                onChange={(e) => setMatchDraft((p) => ({ ...p, [item.id!]: e.target.value }))}
                className="px-2.5 py-1 border border-slate-300 rounded bg-white"
              />
              <button type="button" onClick={() => handleAction(item, { status: 'approved' }, 'Replacement request approved.')} className="px-2.5 py-1 bg-emerald-700 text-white rounded font-semibold">Approve</button>
              <button type="button" onClick={() => handleAction(item, { status: 'matched', replacementWorkerName: matchDraft[item.id!] || 'Matched Worker' }, 'Replacement worker matched.')} className="px-2.5 py-1 bg-[#0B1D3A] text-white rounded font-semibold">Match Worker</button>
              <button type="button" onClick={() => handleAction(item, { status: 'rejected' }, 'Replacement request rejected.')} className="px-2.5 py-1 border border-red-300 text-red-700 rounded font-semibold">Reject</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function AdminAnalyticsTab({
  users,
  profiles,
  requests,
}: {
  users: UserAccount[];
  profiles: WorkerProfilePrivate[];
  requests: HiringRequestRecord[];
}) {
  const [txs, setTxs] = useState<PaymentTransactionRecord[]>([]);
  const [enrollments, setEnrollments] = useState<CourseEnrollmentRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [replacements, setReplacements] = useState<ReplacementRequestRecord[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  useEffect(() => {
    Promise.all([
      adminFetchAllTransactions().catch(() => []),
      adminFetchAllEnrollments().catch(() => []),
      adminFetchAllReviews().catch(() => []),
      adminFetchAllReplacements().catch(() => []),
    ]).then(([t, e, r, rp]) => {
      setTxs(t);
      setEnrollments(e);
      setReviews(r);
      setReplacements(rp);
    });
  }, []);

  const summary = useMemo(() => summarizeTransactions(txs, { from: from || undefined, to: to || undefined }), [txs, from, to]);
  const categoryStats = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of profiles) map.set(p.profession, (map.get(p.profession) || 0) + 1);
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [profiles]);

  const exportAnalytics = () => {
    const csv = toCsv(
      ['Metric', 'Value'],
      [
        ['Employers', users.filter((u) => u.role === 'employer').length],
        ['Workers (Accounts)', users.filter((u) => u.role === 'worker').length],
        ['Worker Profiles', profiles.length],
        ['Hiring Requests', requests.length],
        ['Total Revenue ETB', summary.totalRevenueEtb],
        ['Total Commissions ETB', summary.totalPlatformCommissionsEtb],
        ['Training Enrollments', enrollments.length],
        ['Reviews', reviews.length],
        ['Replacement Requests', replacements.length],
      ],
    );
    downloadCsv(`maraki-analytics-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-[#0B1D3A]">Expanded Business Analytics & Reports</h3>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="px-2.5 py-1.5 border border-slate-300 rounded" />
          <span>to</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="px-2.5 py-1.5 border border-slate-300 rounded" />
          <button type="button" onClick={exportAnalytics} className="px-3 py-1.5 border border-[#0B1D3A] text-[#0B1D3A] hover:bg-[#0B1D3A] hover:text-white rounded font-semibold inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" />
            Export Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { k: 'Employers', v: users.filter((u) => u.role === 'employer').length },
          { k: 'Workers', v: profiles.length },
          { k: 'Hiring Requests', v: requests.length },
          { k: 'Maraki Revenue', v: formatEtb(summary.totalRevenueEtb) },
          { k: 'Training Enrollments', v: enrollments.length },
          { k: 'Verified Reviews', v: reviews.length },
          { k: 'Avg Rating', v: reviews.length ? (reviews.reduce((a, b) => a + b.rating, 0) / reviews.length).toFixed(1) : '—' },
          { k: 'Replacements', v: replacements.length },
        ].map((card) => (
          <div key={card.k} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-[11px] text-slate-500">{card.k}</p>
            <p className="text-lg font-bold text-[#0B1D3A] mt-1 tabular-nums">{card.v}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h4 className="text-sm font-bold text-[#0B1D3A]">Workers by Category</h4>
          {categoryStats.length === 0 ? <p className="text-slate-500">No worker profiles yet.</p> : categoryStats.map(([cat, count]) => (
            <div key={cat} className="flex justify-between border-b border-slate-100 py-1.5">
              <span>{cat}</span>
              <span className="font-bold tabular-nums">{count}</span>
            </div>
          ))}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h4 className="text-sm font-bold text-[#0B1D3A]">Payments by Method & Model</h4>
          <div className="flex justify-between border-b border-slate-100 py-1.5">
            <span>Model A (Maraki-Collected)</span>
            <span className="font-bold tabular-nums">{summary.byModel.maraki_collected.count} · {formatEtb(summary.byModel.maraki_collected.volumeEtb)}</span>
          </div>
          <div className="flex justify-between border-b border-slate-100 py-1.5">
            <span>Model B (Direct Worker)</span>
            <span className="font-bold tabular-nums">{summary.byModel.direct_worker.count} · {formatEtb(summary.byModel.direct_worker.volumeEtb)}</span>
          </div>
          {Object.entries(summary.byProvider).map(([prov, stats]) => (
            <div key={prov} className="flex justify-between border-b border-slate-100 py-1.5">
              <span>{prov}</span>
              <span className="font-bold tabular-nums">{stats.count} · {formatEtb(stats.volumeEtb)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 text-xs">
        <h4 className="text-sm font-bold text-[#0B1D3A]">Monthly Revenue Trend</h4>
        {summary.monthlyRevenue.length === 0 ? (
          <p className="text-slate-500">No completed transactions yet.</p>
        ) : (
          summary.monthlyRevenue.map((m) => (
            <div key={m.month} className="flex justify-between border-b border-slate-100 py-1.5 tabular-nums">
              <span className="font-semibold">{m.month}</span>
              <span>Volume: {formatEtb(m.volumeEtb)} · Maraki Revenue: {formatEtb(m.marakiRevenueEtb)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
