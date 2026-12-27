import { useCallback, useEffect, useState } from 'react';
import { Lock, RefreshCw, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { signInWithGoogle } from '../lib/firebase';
import {
  adminAddVerificationRecord,
  adminDeleteServiceCategory,
  adminFetchAllApplications,
  adminFetchAllInquiries,
  adminFetchAllUsers,
  adminFetchAllWorkerProfiles,
  adminFetchVerificationRecords,
  adminReviewWorkerProfile,
  adminSaveServiceCategory,
  adminSaveSiteContent,
  adminUpdateApplicationStatus,
  adminUpdateInquiryStatus,
  adminUpdateUserSuspended,
} from '../lib/db';
import {
  adminFetchAllHiringRequests,
  adminFetchAllInterviews,
  adminFetchAllMatchingResults,
  adminFetchAllReports,
  adminUpdateHiringRequest,
  adminUpdateInterview,
  adminUpdateReport,
} from '../lib/dbPhase2';
import { computeAdminMetrics, sanitizeSlug } from '../lib/validation';
import type {
  ApplicationStatus,
  ApprovalStatus,
  ContactInquiryRecord,
  HiringRequestRecord,
  HiringRequestStatus,
  InquiryStatus,
  InterviewScheduleRecord,
  InterviewStatus,
  JobApplicationRecord,
  MatchingResultRecord,
  ProfileReportRecord,
  ReportStatus,
  ServiceCategoryItem,
  UserAccount,
  VerificationCheckType,
  VerificationRecord,
  VerificationStatus,
  WorkerProfilePrivate,
} from '../lib/types';
import { PageHeader } from '../components/PageHeader';
import { AdminPaymentsTab } from '../components/phase3/AdminPaymentsTab';
import {
  AdminAnalyticsTab,
  AdminContractsTab,
  AdminReplacementsTab,
  AdminReviewsTab,
  AdminTrainingTab,
} from '../components/phase3/AdminOperationsTab';
import { AutomationSettingsTab } from '../components/phase4/AutomationSettingsTab';
import { LocationsTab } from '../components/phase4/LocationsTab';
import { RecruitmentPipelineTab } from '../components/phase4/RecruitmentPipelineTab';
import { MarketingCenterTab } from '../components/phase4/MarketingCenterTab';
import { WhatsAppCenterTab } from '../components/phase4/WhatsAppCenterTab';
import { CrmTab } from '../components/phase4/CrmTab';
import { AdminReferralsTab } from '../components/phase4/AdminReferralsTab';
import { BranchesTab } from '../components/phase4/BranchesTab';
import { AdvancedAnalyticsTab } from '../components/phase4/AdvancedAnalyticsTab';
import { AiMatchingPanel } from '../components/phase4/AiMatchingPanel';
import { fetchMyStaffAssignment } from '../lib/dbPhase4';
import { getAllowedAdminTabs } from '../lib/phase4Logic';
import type { StaffAssignmentRecord } from '../lib/phase4Types';

type AdminTab =
  | 'overview'
  | 'payments'
  | 'contracts'
  | 'training'
  | 'reviews'
  | 'replacements'
  | 'analytics'
  | 'workers'
  | 'requests'
  | 'interviews'
  | 'reports'
  | 'matching'
  | 'applications'
  | 'inquiries'
  | 'categories'
  | 'content'
  | 'users'
  | 'automation'
  | 'locations'
  | 'pipeline'
  | 'marketing'
  | 'whatsapp'
  | 'crm'
  | 'referrals'
  | 'branches';

export function AdminDashboardPage() {
  const { lang, t, user, isAdmin, authReady, categories, siteContent, publicWorkers, refreshCatalog } = useApp();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [profiles, setProfiles] = useState<WorkerProfilePrivate[]>([]);
  const [applications, setApplications] = useState<JobApplicationRecord[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiryRecord[]>([]);
  const [verifications, setVerifications] = useState<VerificationRecord[]>([]);
  const [hiringRequests, setHiringRequests] = useState<HiringRequestRecord[]>([]);
  const [interviews, setInterviews] = useState<InterviewScheduleRecord[]>([]);
  const [reports, setReports] = useState<ProfileReportRecord[]>([]);
  const [matchingLogs, setMatchingLogs] = useState<MatchingResultRecord[]>([]);
  const [assignDraft, setAssignDraft] = useState<Record<string, string>>({});
  const [staffAssignment, setStaffAssignment] = useState<StaffAssignmentRecord | null>(null);
  const [staffLoaded, setStaffLoaded] = useState(false);

  // Category creation draft
  const [newCat, setNewCat] = useState({
    titleEn: '',
    titleAm: '',
    descriptionEn: '',
    descriptionAm: '',
    group: 'domestic' as 'domestic' | 'security',
  });

  // Site announcement draft
  const [announceEn, setAnnounceEn] = useState(siteContent['home_announcement']?.valueEn || '');
  const [announceAm, setAnnounceAm] = useState(siteContent['home_announcement']?.valueAm || '');

  // Verification audit draft
  const [verifyDraft, setVerifyDraft] = useState<{
    workerId: string;
    checkType: VerificationCheckType;
    status: 'pending' | 'verified' | 'rejected';
    notes: string;
  }>({
    workerId: '',
    checkType: 'identity',
    status: 'verified',
    notes: '',
  });

  const hasStaffPortalAccess = isAdmin || Boolean(staffAssignment?.active);

  const loadAll = useCallback(async () => {
    if (!hasStaffPortalAccess) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const [u, w, a, i, v, hr, iv, rep, ml] = await Promise.all([
        adminFetchAllUsers().catch(() => []),
        adminFetchAllWorkerProfiles().catch(() => []),
        adminFetchAllApplications().catch(() => []),
        adminFetchAllInquiries().catch(() => []),
        adminFetchVerificationRecords().catch(() => []),
        adminFetchAllHiringRequests().catch(() => []),
        adminFetchAllInterviews().catch(() => []),
        adminFetchAllReports().catch(() => []),
        adminFetchAllMatchingResults().catch(() => []),
      ]);
      setUsers(u);
      setProfiles(w);
      setApplications(a);
      setInquiries(i);
      setVerifications(v);
      setHiringRequests(hr);
      setInterviews(iv);
      setReports(rep);
      setMatchingLogs(ml);
    } catch (err) {
      console.error('Admin load failed:', err);
      setErrorMsg('Could not load all admin records. Confirm Firestore rules are deployed and your account is verified.');
    } finally {
      setLoading(false);
    }
  }, [hasStaffPortalAccess]);

  useEffect(() => {
    if (!authReady) return;
    if (!user?.uid) {
      setStaffAssignment(null);
      setStaffLoaded(true);
      return;
    }
    let active = true;
    fetchMyStaffAssignment(user.uid)
      .then((rec) => {
        if (active) setStaffAssignment(rec);
      })
      .catch(() => {
        if (active) setStaffAssignment(null);
      })
      .finally(() => {
        if (active) setStaffLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [authReady, user?.uid]);

  useEffect(() => {
    if (authReady && staffLoaded && hasStaffPortalAccess) {
      loadAll();
    }
  }, [authReady, staffLoaded, hasStaffPortalAccess, loadAll]);

  useEffect(() => {
    setAnnounceEn(siteContent['home_announcement']?.valueEn || '');
    setAnnounceAm(siteContent['home_announcement']?.valueAm || '');
  }, [siteContent]);

  useEffect(() => {
    if (!staffLoaded || !hasStaffPortalAccess) return;
    const allowed = getAllowedAdminTabs(isAdmin, staffAssignment?.active ? staffAssignment.staffRole : undefined);
    if (allowed && allowed.length > 0 && !allowed.includes(tab)) {
      setTab(allowed[0] as AdminTab);
    }
  }, [staffLoaded, hasStaffPortalAccess, isAdmin, staffAssignment, tab]);

  if (!authReady || (Boolean(user) && !staffLoaded)) {
    return (
      <div className="py-24 text-center text-sm text-slate-500">{t.common.loading}</div>
    );
  }

  if (!user || !hasStaffPortalAccess) {
    return (
      <div>
        <PageHeader
          eyebrow={t.nav.admin}
          title={lang === 'am' ? 'የተገደበ የአስተዳዳሪ ገጽ' : 'Restricted Administrator Area'}
          subtitle={
            lang === 'am'
              ? 'ይህ ገጽ ለተፈቀደላቸው የማራኪ አስተዳዳሪዎች ብቻ ክፍት ነው።'
              : 'Only authorized Maraki administrators can access moderation, applicant, and inquiry records.'
          }
        />
        <section className="py-16 bg-[#F7F8FA]">
          <div className="max-w-md mx-auto px-4 bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
            <Lock className="w-8 h-8 text-[#0B1D3A] mx-auto" />
            <p className="text-sm text-slate-600">
              {!user
                ? lang === 'am'
                  ? 'እባክዎ በአስተዳዳሪ መለያዎ ይግቡ።'
                  : 'Sign in with your authorized administrator Google account.'
                : lang === 'am'
                  ? `መለያዎ (${user.email}) የአስተዳዳሪ ፈቃድ የለውም።`
                  : `Your account (${user.email}) does not have administrator privileges.`}
            </p>
            {!user && (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="px-5 py-2.5 bg-[#0B1D3A] text-white text-sm font-semibold rounded-md hover:bg-[#132B52]"
              >
                {t.common.signInGoogle}
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  const metrics = computeAdminMetrics({
    userCount: users.length,
    workerProfiles: profiles,
    applications,
    inquiries,
  });

  const handleWorkerDecision = async (
    p: WorkerProfilePrivate,
    decision: ApprovalStatus,
    verificationStatus: VerificationStatus,
  ) => {
    setStatusMsg('');
    try {
      await adminReviewWorkerProfile(p, decision, verificationStatus, `Reviewed by ${user.email}`);
      setStatusMsg(`Worker profile "${p.fullName}" marked as ${decision}.`);
      await Promise.all([loadAll(), refreshCatalog()]);
    } catch {
      setErrorMsg('Failed to update worker profile.');
    }
  };

  const handleHiringRequestUpdate = async (
    req: HiringRequestRecord,
    status: HiringRequestStatus,
    assignedWorkerId?: string,
  ) => {
    if (!req.id) return;
    setStatusMsg('');
    try {
      const assigned = assignedWorkerId ? profiles.find((p) => p.id === assignedWorkerId) : undefined;
      await adminUpdateHiringRequest(
        req.id,
        {
          status,
          workerId: assigned?.id,
          workerOwnerUid: assigned?.userId,
          workerDisplayName: assigned?.fullName,
          matchSummary: assigned
            ? `Admin matched ${assigned.fullName} (${assigned.profession})`
            : undefined,
          adminNotes: `Updated by ${user.email}`,
        },
        req.employerUid,
      );
      setStatusMsg(`Hiring request updated to ${status}.`);
      await loadAll();
    } catch {
      setErrorMsg('Failed to update hiring request.');
    }
  };

  const handleToggleUserSuspended = async (u: UserAccount) => {
    setStatusMsg('');
    try {
      const next = !u.suspended;
      await adminUpdateUserSuspended(u.uid, next);
      setStatusMsg(`Account ${u.email} ${next ? 'suspended' : 'reactivated'}.`);
      await loadAll();
    } catch {
      setErrorMsg('Failed to update account suspension status.');
    }
  };

  const handleAppStatus = async (appId: string, status: ApplicationStatus) => {
    setStatusMsg('');
    try {
      await adminUpdateApplicationStatus(appId, status, `Updated by ${user.email}`);
      setStatusMsg(`Application updated to ${status}.`);
      await loadAll();
    } catch {
      setErrorMsg('Failed to update application status.');
    }
  };

  const handleInquiryStatus = async (id: string, status: InquiryStatus) => {
    setStatusMsg('');
    try {
      await adminUpdateInquiryStatus(id, status);
      setStatusMsg(`Inquiry updated to ${status}.`);
      await loadAll();
    } catch {
      setErrorMsg('Failed to update inquiry status.');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = sanitizeSlug(newCat.titleEn);
    if (!slug || newCat.titleEn.length < 2 || newCat.titleAm.length < 2) {
      setErrorMsg('Enter valid English and Amharic category titles.');
      return;
    }
    const item: ServiceCategoryItem = {
      id: slug,
      slug,
      group: newCat.group,
      titleEn: newCat.titleEn.trim(),
      titleAm: newCat.titleAm.trim(),
      descriptionEn: newCat.descriptionEn.trim() || 'Service category description.',
      descriptionAm: newCat.descriptionAm.trim() || 'የአገልግሎት ዘርፍ መግለጫ።',
      sortOrder: categories.length + 1,
      active: true,
    };
    try {
      await adminSaveServiceCategory(item);
      setNewCat({ titleEn: '', titleAm: '', descriptionEn: '', descriptionAm: '', group: 'domestic' });
      setStatusMsg(`Category "${item.titleEn}" saved to Firestore.`);
      await refreshCatalog();
    } catch {
      setErrorMsg('Could not save service category.');
    }
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminSaveSiteContent('home_announcement', announceEn.trim(), announceAm.trim());
      setStatusMsg('Homepage announcement saved.');
      await refreshCatalog();
    } catch {
      setErrorMsg('Could not save site content.');
    }
  };

  const handleAddVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyDraft.workerId) {
      setErrorMsg('Select a worker profile first.');
      return;
    }
    try {
      await adminAddVerificationRecord(verifyDraft);
      setVerifyDraft({ workerId: '', checkType: 'identity', status: 'verified', notes: '' });
      setStatusMsg('Verification audit record added.');
      await loadAll();
    } catch {
      setErrorMsg('Could not record verification check.');
    }
  };

  const allTabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'workers', label: `Workers (${profiles.length})` },
    { id: 'requests', label: `Hiring Requests (${hiringRequests.length})` },
    { id: 'pipeline', label: 'Pipeline (11-Stage)' },
    { id: 'interviews', label: `Interviews (${interviews.length})` },
    { id: 'reports', label: `Reports (${reports.length})` },
    { id: 'matching', label: `AI & Matching (${matchingLogs.length})` },
    { id: 'payments', label: 'Payments & Settings' },
    { id: 'contracts', label: 'Contracts' },
    { id: 'training', label: 'Training' },
    { id: 'reviews', label: 'Reviews' },
    { id: 'replacements', label: 'Replacements' },
    { id: 'referrals', label: 'Referrals' },
    { id: 'crm', label: 'CRM & Tickets' },
    { id: 'marketing', label: 'Marketing' },
    { id: 'whatsapp', label: 'WhatsApp' },
    { id: 'locations', label: 'Locations' },
    { id: 'branches', label: 'Branches & Roles' },
    { id: 'automation', label: 'Automation' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'applications', label: `Applications (${applications.length})` },
    { id: 'inquiries', label: `Inquiries (${inquiries.length})` },
    { id: 'categories', label: 'Categories' },
    { id: 'content', label: 'Site Content' },
    { id: 'users', label: `Users (${users.length})` },
  ];

  const allowedTabIds = getAllowedAdminTabs(isAdmin, staffAssignment?.staffRole);
  const tabs = allowedTabIds ? allTabs.filter((item) => allowedTabIds.includes(item.id)) : allTabs;

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Maraki Admin Dashboard"
        subtitle={`Signed in as ${user.email}. Approve worker listings, review applications, and manage bilingual service content.`}
      />

      <section className="py-10 bg-[#F7F8FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* Tabs + Refresh */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-1 p-1 bg-slate-200/60 rounded-lg overflow-x-auto max-w-full">
              {tabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    tab === item.id
                      ? 'bg-white text-[#0B1D3A] shadow-sm'
                      : 'text-slate-600 hover:text-[#0B1D3A]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="px-3 py-2 border border-slate-300 bg-white rounded-md text-xs font-semibold text-[#0B1D3A] inline-flex items-center gap-1.5 hover:border-[#0B1D3A]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800" role="alert">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {statusMsg}
            </div>
          )}

          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Registered users', value: metrics.totalUsers },
                  { label: 'Worker profiles', value: metrics.totalWorkerProfiles },
                  { label: 'Pending approvals', value: metrics.pendingWorkerApprovals },
                  { label: 'Job applications', value: metrics.totalApplications },
                  { label: 'Pending applications', value: metrics.pendingApplications },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">{stat.label}</p>
                    <p className="text-2xl font-bold text-[#0B1D3A] mt-1 tabular-nums">{stat.value}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="text-base font-semibold text-[#0B1D3A] mb-4">Recent registrations</h2>
                  {users.length === 0 ? (
                    <p className="text-sm text-slate-500">No registered users loaded yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {users.slice(0, 5).map((u) => (
                        <div key={u.uid} className="py-2.5 flex items-center justify-between text-sm">
                          <div className="min-w-0">
                            <p className="font-medium text-[#0B1D3A] truncate">{u.fullName}</p>
                            <p className="text-xs text-slate-500 truncate">{u.email}</p>
                          </div>
                          <span className="text-xs font-medium text-slate-600 capitalize shrink-0 ml-3">
                            {u.role}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="text-base font-semibold text-[#0B1D3A] mb-4">Recent submissions</h2>
                  {profiles.length === 0 && applications.length === 0 ? (
                    <p className="text-sm text-slate-500">No worker profiles or job applications submitted yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {profiles.slice(0, 3).map((p) => (
                        <div key={p.id} className="py-2.5 flex items-center justify-between text-sm">
                          <span>Profile · {p.fullName} ({p.profession})</span>
                          <span className="text-xs text-[#9C751D] capitalize">{p.approvalStatus}</span>
                        </div>
                      ))}
                      {applications.slice(0, 3).map((a) => (
                        <div key={a.id} className="py-2.5 flex items-center justify-between text-sm">
                          <span>Application · {a.fullName} ({a.desiredCategory})</span>
                          <span className="text-xs text-slate-600 capitalize">{a.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* WORKER PROFILES & VERIFICATION RECORDS */}
          {tab === 'workers' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Name / Profession</th>
                      <th className="py-3 px-4">Model</th>
                      <th className="py-3 px-4">Private Phone</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Moderation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {profiles.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 px-4 text-center text-slate-500">
                          No worker profile submissions yet.
                        </td>
                      </tr>
                    ) : (
                      profiles.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#0B1D3A]">{p.fullName}</p>
                            <p className="text-xs text-slate-500">
                              {p.profession} · {p.subCity}, {p.city}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {p.employmentType === 'maraki_managed' ? 'Maraki-Managed' : 'Independent'}
                          </td>
                          <td className="py-3 px-4 text-xs tabular-nums">{p.phone}</td>
                          <td className="py-3 px-4 text-xs capitalize">
                            {p.approvalStatus} · {p.verificationStatus}
                          </td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleWorkerDecision(p, 'approved', 'pending_review')}
                              className="px-2.5 py-1 text-xs font-semibold bg-[#0B1D3A] text-white rounded hover:bg-[#132B52]"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleWorkerDecision(p, 'approved', 'verified')}
                              className="px-2.5 py-1 text-xs font-semibold bg-emerald-700 text-white rounded hover:bg-emerald-800"
                            >
                              Verify &amp; Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleWorkerDecision(p, 'suspended', 'unverified')}
                              className="px-2.5 py-1 text-xs font-semibold border border-amber-400 text-amber-800 rounded hover:bg-amber-50"
                            >
                              Suspend
                            </button>
                            <button
                              type="button"
                              onClick={() => handleWorkerDecision(p, 'rejected', 'unverified')}
                              className="px-2.5 py-1 text-xs font-semibold border border-red-300 text-red-700 rounded hover:bg-red-50"
                            >
                              Reject
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Verification Audit Form */}
              <form onSubmit={handleAddVerification} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="text-sm font-semibold text-[#0B1D3A]">
                  Log verification audit check ({verifications.length} recorded)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <select
                    value={verifyDraft.workerId}
                    onChange={(e) => setVerifyDraft((d) => ({ ...d, workerId: e.target.value }))}
                    className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  >
                    <option value="">Select worker...</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName}
                      </option>
                    ))}
                  </select>
                  <select
                    value={verifyDraft.checkType}
                    onChange={(e) =>
                      setVerifyDraft((d) => ({ ...d, checkType: e.target.value as VerificationCheckType }))
                    }
                    className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  >
                    <option value="identity">Identity check</option>
                    <option value="reference">Reference check</option>
                    <option value="address">Address verification</option>
                    <option value="training">Training completion</option>
                    <option value="security_clearance">Security clearance</option>
                  </select>
                  <input
                    type="text"
                    value={verifyDraft.notes}
                    onChange={(e) => setVerifyDraft((d) => ({ ...d, notes: e.target.value }))}
                    placeholder="Audit notes..."
                    className="px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md"
                  >
                    Record check
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* PHASE 2: HIRING REQUESTS */}
          {tab === 'requests' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Employer / Role</th>
                    <th className="py-3 px-4">Model / Area</th>
                    <th className="py-3 px-4">Assigned Worker</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Assign</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {hiringRequests.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 px-4 text-center text-slate-500">
                        No hiring requests submitted yet.
                      </td>
                    </tr>
                  ) : (
                    hiringRequests.map((req) => (
                      <tr key={req.id}>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0B1D3A]">{req.serviceCategory}</p>
                          <p className="text-xs text-slate-500">{req.employerName}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {req.workerType === 'maraki_managed' ? 'Maraki-Managed' : 'Independent'} · {req.workLocation}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">
                          {req.workerDisplayName || 'Unassigned'}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Hiring status for ${req.employerName}`}
                            value={req.status}
                            onChange={(e) =>
                              handleHiringRequestUpdate(req, e.target.value as HiringRequestStatus)
                            }
                            className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                          >
                            {[
                              'pending',
                              'under_review',
                              'approved',
                              'matched',
                              'interview_scheduled',
                              'accepted',
                              'rejected',
                              'cancelled',
                              'completed',
                            ].map((st) => (
                              <option key={st} value={st}>
                                {st.replace(/_/g, ' ')}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <select
                              value={assignDraft[req.id || ''] || ''}
                              onChange={(e) =>
                                setAssignDraft((d) => ({ ...d, [req.id || '']: e.target.value }))
                              }
                              className="px-2 py-1 text-xs bg-white border border-slate-300 rounded max-w-[140px]"
                            >
                              <option value="">Select worker...</option>
                              {profiles
                                .filter((p) => p.approvalStatus === 'approved')
                                .map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.fullName}
                                  </option>
                                ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                const wId = assignDraft[req.id || ''];
                                if (wId) handleHiringRequestUpdate(req, 'matched', wId);
                              }}
                              className="px-2.5 py-1 text-xs font-semibold bg-[#0B1D3A] text-white rounded"
                            >
                              Match
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* PHASE 2: INTERVIEWS */}
          {tab === 'interviews' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Employer</th>
                    <th className="py-3 px-4">Worker</th>
                    <th className="py-3 px-4">Date &amp; Method</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {interviews.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 px-4 text-center text-slate-500">
                        No interviews scheduled yet.
                      </td>
                    </tr>
                  ) : (
                    interviews.map((iv) => (
                      <tr key={iv.id}>
                        <td className="py-3 px-4 font-semibold text-[#0B1D3A]">{iv.employerName}</td>
                        <td className="py-3 px-4 text-xs text-slate-700">{iv.workerName}</td>
                        <td className="py-3 px-4 text-xs tabular-nums text-slate-600">
                          {iv.scheduledDate} {iv.scheduledTime} · {iv.method === 'in_person' ? 'In person' : 'Online'}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Interview status for ${iv.workerName}`}
                            value={iv.status}
                            onChange={async (e) => {
                              if (!iv.id) return;
                              await adminUpdateInterview(iv.id, e.target.value as InterviewStatus);
                              await loadAll();
                            }}
                            className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                          >
                            {['requested', 'confirmed', 'declined', 'reschedule_requested', 'completed', 'cancelled'].map((s) => (
                              <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* PHASE 2: PROFILE REPORTS */}
          {tab === 'reports' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Reported Profile</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Details</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reports.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 px-4 text-center text-slate-500">
                        No reported profiles yet.
                      </td>
                    </tr>
                  ) : (
                    reports.map((rep) => (
                      <tr key={rep.id}>
                        <td className="py-3 px-4 font-semibold text-[#0B1D3A]">{rep.workerDisplayName}</td>
                        <td className="py-3 px-4 text-xs text-slate-700">{rep.reason}</td>
                        <td className="py-3 px-4 text-xs text-slate-600 max-w-md">{rep.details}</td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Report status for ${rep.workerDisplayName}`}
                            value={rep.status}
                            onChange={async (e) => {
                              if (!rep.id) return;
                              await adminUpdateReport(rep.id, e.target.value as ReportStatus, `Updated by ${user.email}`);
                              await loadAll();
                            }}
                            className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                          >
                            {['open', 'reviewing', 'resolved', 'dismissed'].map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* PHASE 2 & 4: AI & MATCHING ACTIVITY */}
          {tab === 'matching' && (
            <div className="space-y-6">
              <AiMatchingPanel candidates={publicWorkers} />
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Employer UID</th>
                    <th className="py-3 px-4">Criteria</th>
                    <th className="py-3 px-4">Matches</th>
                    <th className="py-3 px-4">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matchingLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 px-4 text-center text-slate-500">
                        No rule-based matching activity logged yet.
                      </td>
                    </tr>
                  ) : (
                    matchingLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-3 px-4 text-xs font-mono text-slate-600">{log.employerUid.slice(0, 12)}</td>
                        <td className="py-3 px-4 text-xs text-slate-700">{log.category || 'Any'} · {log.city || 'Any city'}</td>
                        <td className="py-3 px-4 text-xs font-semibold tabular-nums text-[#0B1D3A]">{log.matchedCount}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">{log.summary}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              </div>
            </div>
          )}

          {/* JOB APPLICATIONS */}
          {tab === 'applications' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Applicant</th>
                    <th className="py-3 px-4">Role / City</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Attachments</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {applications.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 px-4 text-center text-slate-500">
                        No job applications submitted yet.
                      </td>
                    </tr>
                  ) : (
                    applications.map((a) => (
                      <tr key={a.id}>
                        <td className="py-3 px-4 font-semibold text-[#0B1D3A]">{a.fullName}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {a.desiredCategory} · {a.address}
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums">{a.phone}</td>
                        <td className="py-3 px-4 text-xs text-slate-500">
                          {a.cvFileName || 'No CV'} {a.photoFileName ? `· ${a.photoFileName}` : ''}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Status for ${a.fullName}`}
                            value={a.status}
                            onChange={(e) =>
                              a.id && handleAppStatus(a.id, e.target.value as ApplicationStatus)
                            }
                            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                          >
                            <option value="pending">Pending</option>
                            <option value="reviewing">Reviewing</option>
                            <option value="shortlisted">Shortlisted</option>
                            <option value="hired">Hired</option>
                            <option value="rejected">Rejected</option>
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* CONTACT INQUIRIES */}
          {tab === 'inquiries' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">From</th>
                    <th className="py-3 px-4">Type / Preference</th>
                    <th className="py-3 px-4">Message</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inquiries.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 px-4 text-center text-slate-500">
                        No Firestore inquiries saved yet.
                      </td>
                    </tr>
                  ) : (
                    inquiries.map((inq) => (
                      <tr key={inq.id}>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0B1D3A]">{inq.fullName}</p>
                          <p className="text-xs text-slate-500 tabular-nums">{inq.phone}</p>
                        </td>
                        <td className="py-3 px-4 text-xs capitalize">
                          {inq.inquiryType} · {inq.employmentPreference.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 max-w-md">{inq.message}</td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Status for inquiry from ${inq.fullName}`}
                            value={inq.status}
                            onChange={(e) =>
                              inq.id && handleInquiryStatus(inq.id, e.target.value as InquiryStatus)
                            }
                            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                          >
                            <option value="new">New</option>
                            <option value="in_progress">In progress</option>
                            <option value="resolved">Resolved</option>
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* SERVICE CATEGORIES */}
          {tab === 'categories' && (
            <div className="space-y-6">
              <form onSubmit={handleAddCategory} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-semibold text-[#0B1D3A]">Add or update service category</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <input
                    type="text"
                    placeholder="English title"
                    value={newCat.titleEn}
                    onChange={(e) => setNewCat((c) => ({ ...c, titleEn: e.target.value }))}
                    className="px-3.5 py-2 text-sm border border-slate-300 rounded-md"
                  />
                  <input
                    type="text"
                    placeholder="የአማርኛ ርዕስ"
                    value={newCat.titleAm}
                    onChange={(e) => setNewCat((c) => ({ ...c, titleAm: e.target.value }))}
                    className="px-3.5 py-2 text-sm border border-slate-300 rounded-md"
                  />
                  <select
                    value={newCat.group}
                    onChange={(e) =>
                      setNewCat((c) => ({ ...c, group: e.target.value as 'domestic' | 'security' }))
                    }
                    className="px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  >
                    <option value="domestic">Domestic</option>
                    <option value="security">Security</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    placeholder="English description (min 10 chars)"
                    value={newCat.descriptionEn}
                    onChange={(e) => setNewCat((c) => ({ ...c, descriptionEn: e.target.value }))}
                    className="px-3.5 py-2 text-sm border border-slate-300 rounded-md"
                  />
                  <input
                    type="text"
                    placeholder="የአማርኛ መግለጫ"
                    value={newCat.descriptionAm}
                    onChange={(e) => setNewCat((c) => ({ ...c, descriptionAm: e.target.value }))}
                    className="px-3.5 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Save category
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {categories.map((cat) => (
                  <div key={cat.slug} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#0B1D3A]">
                        {cat.titleEn} · {cat.titleAm}
                      </p>
                      <p className="text-xs text-slate-500 capitalize">{cat.group}</p>
                    </div>
                    {cat.id && (
                      <button
                        type="button"
                        aria-label={`Delete ${cat.titleEn}`}
                        onClick={async () => {
                          await adminDeleteServiceCategory(cat.id!);
                          await refreshCatalog();
                        }}
                        className="p-2 text-slate-400 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SITE CONTENT */}
          {tab === 'content' && (
            <form onSubmit={handleSaveAnnouncement} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-base font-semibold text-[#0B1D3A]">Homepage announcement banner</h2>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">English text</label>
                <input
                  type="text"
                  value={announceEn}
                  onChange={(e) => setAnnounceEn(e.target.value)}
                  placeholder="Optional notice displayed at top of homepage"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Amharic text</label>
                <input
                  type="text"
                  value={announceAm}
                  onChange={(e) => setAnnounceAm(e.target.value)}
                  placeholder="በመነሻ ገጽ ላይ የሚታይ አማራጭ መልዕክት"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md"
              >
                Save content
              </button>
            </form>
          )}

          {/* USERS */}
          {tab === 'users' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Full Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4 text-right">Account</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 px-4 text-center text-slate-500">
                        No registered user records yet.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.uid}>
                        <td className="py-3 px-4 font-semibold text-[#0B1D3A]">{u.fullName}</td>
                        <td className="py-3 px-4 text-xs">{u.email}</td>
                        <td className="py-3 px-4 text-xs tabular-nums">{u.phone || '—'}</td>
                        <td className="py-3 px-4 text-xs">{u.location || '—'}</td>
                        <td className="py-3 px-4 text-xs capitalize">
                          {u.role}
                          {u.suspended ? ' (Suspended)' : ''}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {u.uid !== user.uid && (
                            <button
                              type="button"
                              onClick={() => handleToggleUserSuspended(u)}
                              className="px-2.5 py-1 text-xs font-semibold border border-slate-300 text-slate-700 rounded hover:border-[#0B1D3A]"
                            >
                              {u.suspended ? 'Reactivate' : 'Suspend'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* PHASE 3: PAYMENTS, CONTRACTS, TRAINING, REVIEWS, REPLACEMENTS, ANALYTICS */}
          {tab === 'payments' && <AdminPaymentsTab />}
          {tab === 'contracts' && <AdminContractsTab requests={hiringRequests} />}
          {tab === 'training' && <AdminTrainingTab />}
          {tab === 'reviews' && <AdminReviewsTab />}
          {tab === 'replacements' && <AdminReplacementsTab />}
          {tab === 'analytics' && (
            <div className="space-y-8">
              <AdvancedAnalyticsTab
                users={users}
                profiles={profiles}
                requests={hiringRequests}
                interviews={interviews}
              />
              <AdminAnalyticsTab users={users} profiles={profiles} requests={hiringRequests} />
            </div>
          )}

          {/* PHASE 4: GROWTH, AI & AUTOMATION */}
          {tab === 'automation' && <AutomationSettingsTab />}
          {tab === 'locations' && <LocationsTab profiles={profiles} requests={hiringRequests} />}
          {tab === 'pipeline' && <RecruitmentPipelineTab requests={hiringRequests} />}
          {tab === 'marketing' && <MarketingCenterTab />}
          {tab === 'whatsapp' && <WhatsAppCenterTab />}
          {tab === 'crm' && <CrmTab />}
          {tab === 'referrals' && <AdminReferralsTab />}
          {tab === 'branches' && <BranchesTab />}
        </div>
      </section>
    </div>
  );
}
