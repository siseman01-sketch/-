import { useEffect, useState } from 'react';
import { Award, BookOpen, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  enrollInCourse,
  fetchMyCertificates,
  fetchMyEnrollments,
  fetchTrainingCourses,
  updateCourseProgress,
} from '../../lib/dbPhase3';
import { DEFAULT_TRAINING_COURSES, TRAINING_CATEGORY_LABELS } from '../../lib/phase3Constants';
import type {
  CourseEnrollmentRecord,
  TrainingCertificateRecord,
  TrainingCourseRecord,
} from '../../lib/phase3Types';

interface TrainingPanelProps {
  isSuspended?: boolean;
}

export function TrainingPanel({ isSuspended = false }: TrainingPanelProps) {
  const { lang, user, account } = useApp();
  const isAm = lang === 'am';
  const uid = user?.uid || '';

  const [courses, setCourses] = useState<Omit<TrainingCourseRecord, 'createdByUid' | 'createdAt' | 'updatedAt'>[]>([]);
  const [enrollments, setEnrollments] = useState<CourseEnrollmentRecord[]>([]);
  const [certificates, setCertificates] = useState<TrainingCertificateRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = async () => {
    if (!uid) return;
    setLoading(true);
    try {
      const [liveCourses, enrolls, certs] = await Promise.all([
        fetchTrainingCourses(),
        fetchMyEnrollments(uid),
        fetchMyCertificates(uid),
      ]);
      setCourses(liveCourses.length > 0 ? liveCourses : DEFAULT_TRAINING_COURSES);
      setEnrollments(enrolls);
      setCertificates(certs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [uid]);

  const handleEnroll = async (courseId: string, titleEn: string, totalModules: number) => {
    setErr('');
    setMsg('');
    try {
      await enrollInCourse(courseId, titleEn, totalModules, account?.fullName || user?.displayName || 'Learner');
      setMsg(isAm ? `በ${titleEn} ስልጠና ተመዝግበዋል።` : `Enrolled in ${titleEn}.`);
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to enroll.');
    }
  };

  const handleAdvance = async (enr: CourseEnrollmentRecord) => {
    setErr('');
    setMsg('');
    try {
      await updateCourseProgress(enr, enr.completedModules + 1);
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to update progress.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start gap-3">
        <BookOpen className="w-5 h-5 text-[#9C751D] mt-0.5 shrink-0" />
        <div>
          <h3 className="text-base font-semibold text-[#0B1D3A]">
            {isAm ? 'የስልጠና ማዕከል እና ግስጋሴ' : 'Training Center & Progress'}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            {isAm
              ? 'የውስጥ ማጠናቀቂያ መዝገቦች የሚሰጡት ስልጠናው ተጠናቆ በአስተዳዳሪ ሲገመገም ብቻ ነው።'
              : 'Internal completion records are issued only after course completion and administrator review—never claimed as accredited diplomas unless externally verified.'}
          </p>
        </div>
      </div>

      {msg && (
        <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-lg flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          <span>{msg}</span>
        </p>
      )}
      {err && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-4 py-2 rounded-lg">{err}</p>}

      {/* Active Enrollments */}
      {enrollments.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h4 className="text-sm font-semibold text-[#0B1D3A]">
            {isAm ? 'የእኔ ስልጠናዎች' : 'My Enrollments'}
          </h4>
          <div className="space-y-3">
            {enrollments.map((enr) => (
              <div key={enr.id} className="p-4 border border-slate-200 rounded-lg bg-[#F7F8FA] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#0B1D3A]">{enr.courseTitleEn}</p>
                  <span className="text-xs font-semibold text-[#9C751D] tabular-nums">
                    {enr.completedModules}/{enr.totalModules} modules · {enr.progressPercent}% ({enr.status})
                  </span>
                </div>
                <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-[#0B1D3A] transition-all" style={{ width: `${enr.progressPercent}%` }} />
                </div>
                {enr.status !== 'completed' && (
                  <button
                    type="button"
                    disabled={isSuspended}
                    onClick={() => handleAdvance(enr)}
                    className="px-3 py-1.5 bg-[#0B1D3A] hover:bg-[#16315B] disabled:opacity-50 text-white text-xs font-semibold rounded"
                  >
                    {isAm ? 'ቀጣዩን ክፍል አጠናቅቄያለሁ' : 'Mark Next Module Complete'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Earned Certificates */}
      {certificates.length > 0 && (
        <div className="bg-white border border-[#C8A24A]/40 rounded-xl p-5 space-y-3">
          <h4 className="text-sm font-semibold text-[#0B1D3A] flex items-center gap-2">
            <Award className="w-4 h-4 text-[#9C751D]" />
            <span>{isAm ? 'የተሰጡ የውስጥ ማጠናቀቂያ መዝገቦች' : 'Issued Internal Completion Records'}</span>
          </h4>
          {certificates.map((cert) => (
            <div key={cert.id} className="p-4 bg-[#FDF9EF] border border-[#C8A24A]/40 rounded-lg text-xs space-y-1">
              <p className="font-bold text-[#0B1D3A] text-sm">{cert.courseTitleEn}</p>
              <p className="text-slate-700">Code: {cert.certificateCode} · Recipient: {cert.recipientName}</p>
              <p className="text-slate-500">{cert.accreditationNote}</p>
            </div>
          ))}
        </div>
      )}

      {/* Course Catalog */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <p className="text-sm text-slate-500">{isAm ? 'በመጫን ላይ...' : 'Loading courses...'}</p>
        ) : (
          courses.map((c) => {
            const cid = c.id || c.slug;
            const enrolled = enrollments.some((e) => e.courseId === cid);
            return (
              <div key={cid} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#9C751D]">
                    {isAm ? TRAINING_CATEGORY_LABELS[c.category]?.am : TRAINING_CATEGORY_LABELS[c.category]?.en} · {c.durationHours}h
                  </p>
                  <h4 className="text-base font-semibold text-[#0B1D3A]">
                    {isAm ? c.titleAm : c.titleEn}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {isAm ? c.descriptionAm : c.descriptionEn}
                  </p>
                  <p className="text-[11px] text-slate-500 pt-1">
                    {isAm ? c.modulesSummaryAm : c.modulesSummaryEn}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={enrolled || isSuspended}
                  onClick={() => handleEnroll(cid, c.titleEn, c.totalModules || 4)}
                  className="w-full py-2 border border-[#0B1D3A] text-[#0B1D3A] hover:bg-[#0B1D3A] hover:text-white disabled:opacity-50 text-xs font-semibold rounded-md transition-colors"
                >
                  {enrolled
                    ? isAm
                      ? 'ተመዝግበዋል'
                      : 'Enrolled'
                    : isAm
                      ? 'ይመዝገቡ'
                      : 'Enroll in Course'}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
