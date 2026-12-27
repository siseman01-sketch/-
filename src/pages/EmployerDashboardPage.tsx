import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Search,
  Heart,
  FileText,
  Calendar,
  MessageSquare,
  Bell,
  Settings,
  Trash2,
  Scale,
  Plus,
  CheckCircle2,
  AlertCircle,
  Wallet,
  ScrollText,
  Star,
  RefreshCw,
  Sparkles,
  Gift,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { signInWithGoogle } from '../lib/firebase';
import { PageHeader } from '../components/PageHeader';
import { MessagingPanel } from '../components/MessagingPanel';
import { NotificationsPanel } from '../components/NotificationsPanel';
import { HiringRequestModal } from '../components/HiringRequestModal';
import { InterviewModal } from '../components/InterviewModal';
import { CompareWorkersModal } from '../components/CompareWorkersModal';
import { PaymentsPanel } from '../components/phase3/PaymentsPanel';
import { ContractsPanel } from '../components/phase3/ContractsPanel';
import { ReviewsPanel } from '../components/phase3/ReviewsPanel';
import { ReplacementsPanel } from '../components/phase3/ReplacementsPanel';
import { NotificationPreferencesPanel } from '../components/phase3/NotificationPreferencesPanel';
import { AiMatchingPanel } from '../components/phase4/AiMatchingPanel';
import { ReferralsPanel } from '../components/phase4/ReferralsPanel';
import { DEMO_WORKERS, ETHIOPIAN_CITIES } from '../lib/constants';
import {
  fetchEmployerHiringRequests,
  fetchEmployerInterviews,
  fetchMyFavorites,
  fetchMyNotifications,
  getEmployerProfile,
  removeWorkerFavorite,
  saveEmployerProfile,
  updateHiringRequestStatusByEmployer,
  updateInterviewByEmployer,
} from '../lib/dbPhase2';
import type {
  EmployerProfile,
  HiringRequestRecord,
  InterviewScheduleRecord,
  NotificationRecord,
  PublicWorker,
  WorkerFavoriteRecord,
} from '../lib/types';

type EmployerTab =
  | 'overview'
  | 'find_workers'
  | 'ai_match'
  | 'saved'
  | 'requests'
  | 'interviews'
  | 'payments'
  | 'contracts'
  | 'reviews'
  | 'replacements'
  | 'referrals'
  | 'messages'
  | 'notifications'
  | 'settings';

export function EmployerDashboardPage() {
  const { lang, user: firebaseUser, account: userAccount, isAdmin, navigate, publicWorkers } = useApp();
  const isAm = lang === 'am';
  const uid = firebaseUser?.uid || '';
  const isSuspended = Boolean(userAccount?.suspended) && !isAdmin;

  const [tab, setTab] = useState<EmployerTab>('overview');
  const [loading, setLoading] = useState(false);
  const [favorites, setFavorites] = useState<WorkerFavoriteRecord[]>([]);
  const [requests, setRequests] = useState<HiringRequestRecord[]>([]);
  const [interviews, setInterviews] = useState<InterviewScheduleRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [profile, setProfile] = useState<EmployerProfile | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Addis Ababa');
  const [subCity, setSubCity] = useState('');
  const [householdSize, setHouseholdSize] = useState('');
  const [preferredModel, setPreferredModel] = useState<EmployerProfile['preferredModel']>('either');
  const [notes, setNotes] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState('');
  const [actionError, setActionError] = useState('');

  const [showNewRequest, setShowNewRequest] = useState(false);
  const [interviewTarget, setInterviewTarget] = useState<{
    hiringRequestId?: string;
    workerId: string;
    workerOwnerUid?: string;
    workerName: string;
  } | null>(null);
  const [showCompare, setShowCompare] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const catalogWorkers = publicWorkers.length > 0 ? publicWorkers : DEMO_WORKERS;

  const loadAll = async () => {
    if (!uid) return;
    setLoading(true);
    setActionError('');
    try {
      const [favs, reqs, ints, notifs, emp] = await Promise.all([
        fetchMyFavorites(uid).catch(() => []),
        fetchEmployerHiringRequests(uid).catch(() => []),
        fetchEmployerInterviews(uid).catch(() => []),
        fetchMyNotifications(uid).catch(() => []),
        getEmployerProfile(uid).catch(() => null),
      ]);
      setFavorites(favs);
      setRequests(reqs);
      setInterviews(ints);
      setNotifications(notifs);
      setProfile(emp);
      setDisplayName(emp?.displayName || userAccount?.fullName || firebaseUser?.displayName || '');
      setPhone(emp?.phone || userAccount?.phone || '');
      setCity(emp?.city || 'Addis Ababa');
      setSubCity(emp?.subCity || '');
      setHouseholdSize(emp?.householdSize || '');
      setPreferredModel(emp?.preferredModel || 'either');
      setNotes(emp?.notes || '');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  const unreadNotifs = notifications.filter((n) => !n.isRead).length;
  const activeRequests = requests.filter((r) => !['cancelled', 'rejected', 'completed'].includes(r.status)).length;
  const upcomingInterviews = interviews.filter((i) => ['requested', 'confirmed', 'reschedule_requested'].includes(i.status)).length;

  const comparedWorkers: PublicWorker[] = useMemo(
    () => catalogWorkers.filter((w) => compareIds.includes(w.id)),
    [catalogWorkers, compareIds],
  );

  const handleRemoveFavorite = async (workerId: string) => {
    try {
      await removeWorkerFavorite(workerId);
      setFavorites((prev) => prev.filter((f) => f.workerId !== workerId));
      setCompareIds((prev) => prev.filter((id) => id !== workerId));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not remove saved worker.');
    }
  };

  const handleCancelRequest = async (id: string) => {
    try {
      await updateHiringRequestStatusByEmployer(id, 'cancelled');
      await loadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not cancel request.');
    }
  };

  const handleCompleteRequest = async (id: string) => {
    try {
      await updateHiringRequestStatusByEmployer(id, 'completed');
      await loadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update request.');
    }
  };

  const handleCancelInterview = async (id: string, workerOwnerUid?: string) => {
    try {
      await updateInterviewByEmployer(id, { status: 'cancelled' }, workerOwnerUid);
      await loadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not cancel interview.');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!uid) return;
    setSavingSettings(true);
    setSettingsMsg('');
    setActionError('');
    try {
      await saveEmployerProfile(uid, {
        displayName: displayName.trim() || firebaseUser?.displayName || 'Employer',
        phone: phone.trim(),
        city: city.trim(),
        subCity: subCity.trim(),
        householdSize: householdSize.trim(),
        preferredModel,
        notes: notes.trim(),
      });
      setSettingsMsg(isAm ? 'የአሠሪ መገለጫ ተቀምጧል።' : 'Employer profile saved.');
      await loadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!firebaseUser) {
    return (
      <div>
        <PageHeader
          eyebrow={isAm ? 'የአሠሪ አካውንት' : 'Employer Portal'}
          title={isAm ? 'የአሠሪ ዳሽቦርድ' : 'Employer Dashboard'}
          subtitle={
            isAm
              ? 'የተቀመጡ ሠራተኞችን፣ የቅጥር ጥያቄዎችን፣ ቃለ-መጠይቆችን እና መልዕክቶችን ለማስተዳደር ይግቡ።'
              : 'Sign in to manage saved workers, hiring requests, interviews, messages, and notifications.'
          }
        />
        <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
            <h2 className="text-lg font-semibold text-[#0B1D3A]">
              {isAm ? 'መግባት ያስፈልጋል' : 'Sign In Required'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isAm
                ? 'የግል የአሠሪ መረጃዎችዎ እና የቅጥር ጥያቄዎችዎ ለእርስዎ ብቻ የተጠበቁ ናቸው።'
                : 'Your hiring requests, interview schedules, and conversations are private to your verified account.'}
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="px-5 py-2.5 bg-[#0B1D3A] hover:bg-[#16315B] text-white text-sm font-semibold rounded-md"
              >
                {isAm ? 'በGoogle ይግቡ' : 'Continue with Google'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="px-5 py-2.5 border border-slate-300 text-slate-700 text-sm font-semibold rounded-md hover:border-[#0B1D3A]"
              >
                {isAm ? 'ወደ መግቢያ ገጽ' : 'Go to Login'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: EmployerTab; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'overview', label: isAm ? 'አጠቃላይ እይታ' : 'Overview', icon: LayoutDashboard },
    { id: 'find_workers', label: isAm ? 'ሠራተኛ ፈልግ' : 'Find Workers', icon: Search },
    { id: 'ai_match', label: isAm ? 'AI ማዛመጃ' : 'AI Matching', icon: Sparkles },
    { id: 'saved', label: isAm ? 'የተቀመጡ' : 'Saved Workers', icon: Heart, count: favorites.length },
    { id: 'requests', label: isAm ? 'የቅጥር ጥያቄዎች' : 'Hiring Requests', icon: FileText, count: activeRequests },
    { id: 'interviews', label: isAm ? 'ቃለ-መጠይቆች' : 'Interviews', icon: Calendar, count: upcomingInterviews },
    { id: 'payments', label: isAm ? 'ክፍያዎች' : 'Payments', icon: Wallet },
    { id: 'contracts', label: isAm ? 'ውሎች' : 'Contracts', icon: ScrollText },
    { id: 'reviews', label: isAm ? 'ግምገማዎች' : 'Reviews', icon: Star },
    { id: 'replacements', label: isAm ? 'መተኪያ' : 'Replacements', icon: RefreshCw },
    { id: 'referrals', label: isAm ? 'ሪፈራል' : 'Referrals', icon: Gift },
    { id: 'messages', label: isAm ? 'መልዕክቶች' : 'Messages', icon: MessageSquare },
    { id: 'notifications', label: isAm ? 'ማሳወቂያዎች' : 'Notifications', icon: Bell, count: unreadNotifs },
    { id: 'settings', label: isAm ? 'ቅንብሮች' : 'Account Settings', icon: Settings },
  ];

  return (
    <div className="bg-[#F7F8FA] min-h-[calc(100vh-140px)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <p className="text-xs font-semibold text-[#9C751D]">
              {isAm ? 'የአሠሪ ዳሽቦርድ' : 'Employer Dashboard'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#0B1D3A] mt-0.5">
              {profile?.displayName || userAccount?.fullName || firebaseUser.displayName || (isAm ? 'እንኳን ደህና መጡ' : 'Welcome')}
            </h1>
          </div>
          <button
            type="button"
            disabled={isSuspended}
            onClick={() => setShowNewRequest(true)}
            className="px-4 py-2.5 bg-[#0B1D3A] hover:bg-[#16315B] disabled:opacity-50 text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-[#D9B45B]" />
            <span>{isAm ? 'አዲስ የቅጥር ጥያቄ' : 'New Hiring Request'}</span>
          </button>
        </div>

        {isSuspended && (
          <div className="mt-4 flex items-start gap-2 text-sm text-amber-900 bg-amber-50 border border-amber-300 rounded-md px-4 py-3">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>
              {isAm
                ? 'መለያዎ በጊዜያዊነት ታግዷል። አዲስ ጥያቄዎችን ወይም መልዕክቶችን መላክ አይችሉም። እባክዎ አስተዳዳሪን ያነጋግሩ።'
                : 'Your account is currently suspended. Creating requests, scheduling interviews, and sending messages are blocked until reactivated by an administrator.'}
            </span>
          </div>
        )}

        {actionError && (
          <div className="mt-4 flex items-center gap-2 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md px-4 py-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6 mt-6">
          {/* Sidebar Navigation */}
          <nav className="lg:col-span-3" aria-label="Employer dashboard navigation">
            <div className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'find_workers') {
                        navigate('/find-worker');
                        return;
                      }
                      setTab(item.id);
                    }}
                    className={`shrink-0 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-md text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#0B1D3A] text-white'
                        : 'text-slate-700 hover:bg-white border border-transparent hover:border-slate-200'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span
                        className={`text-xs tabular-nums ${
                          active ? 'text-[#D9B45B]' : 'text-slate-500'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Main Content */}
          <div className="lg:col-span-9 space-y-6">
            {loading && requests.length === 0 && favorites.length === 0 ? (
              <p className="text-sm text-slate-500 py-8">{isAm ? 'በመጫን ላይ...' : 'Loading dashboard...'}</p>
            ) : tab === 'overview' ? (
              <div className="space-y-6">
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: isAm ? 'የተቀመጡ ሠራተኞች' : 'Saved Workers', value: favorites.length },
                    { label: isAm ? 'ንቁ የቅጥር ጥያቄዎች' : 'Active Requests', value: activeRequests },
                    { label: isAm ? 'ቀጣይ ቃለ-መጠይቆች' : 'Scheduled Interviews', value: upcomingInterviews },
                    { label: isAm ? 'ያልተነበቡ ማሳወቂያዎች' : 'Unread Alerts', value: unreadNotifs },
                  ].map((stat) => (
                    <div key={stat.label} className="bg-white border border-slate-200 rounded-xl p-5">
                      <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                      <p className="text-2xl font-semibold text-[#0B1D3A] mt-2 tabular-nums">
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-[#0B1D3A]">
                      {isAm ? 'የቅርብ ጊዜ የቅጥር ጥያቄዎች' : 'Recent Hiring Requests'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('requests')}
                      className="text-xs font-semibold text-[#9C751D] hover:text-[#0B1D3A]"
                    >
                      {isAm ? 'ሁሉንም ይመልከቱ' : 'View all'}
                    </button>
                  </div>
                  {requests.length === 0 ? (
                    <p className="text-sm text-slate-600">
                      {isAm
                        ? 'እስካሁን ምንም የቅጥር ጥያቄ አልላኩም። ሠራተኛ ይፈልጉ ወይም አዲስ ጥያቄ ይላኩ።'
                        : 'No hiring requests submitted yet. Browse the marketplace or submit a direct request.'}
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {requests.slice(0, 4).map((req) => (
                        <div key={req.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[#0B1D3A]">
                              {req.serviceCategory}
                              {req.workerDisplayName ? ` · ${req.workerDisplayName}` : ''}
                            </p>
                            <p className="text-xs text-slate-500">
                              {req.workerType === 'maraki_managed' ? 'Maraki Managed' : 'Independent Worker'} · {req.workLocation}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[#0B1D3A] capitalize">
                            {req.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : tab === 'saved' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-[#0B1D3A]">
                    {isAm ? 'የተቀመጡ ሠራተኞች' : 'Saved Workers'}
                  </h2>
                  {compareIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowCompare(true)}
                      className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5"
                    >
                      <Scale className="w-3.5 h-3.5 text-[#D9B45B]" />
                      <span>Compare ({compareIds.length})</span>
                    </button>
                  )}
                </div>

                {favorites.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                    <p className="text-sm text-slate-600">
                      {isAm
                        ? 'የተቀመጡ ሠራተኞች የሉም። በ«ሠራተኛ ይፈልጉ» ገጽ ላይ ያሉትን መገለጫዎች ያስቀምጡ።'
                        : 'You have not saved any worker profiles yet.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('/find-worker')}
                      className="px-5 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md"
                    >
                      {isAm ? 'ሠራተኛ ይፈልጉ' : 'Browse Marketplace'}
                    </button>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-4">
                    {favorites.map((fav) => {
                      const canCompare = catalogWorkers.some((w) => w.id === fav.workerId);
                      const checked = compareIds.includes(fav.workerId);
                      return (
                        <div key={fav.id || fav.workerId} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                          <div>
                            <p className="text-xs font-semibold text-[#9C751D]">
                              {fav.employmentType === 'maraki_managed' ? 'Maraki Managed' : 'Independent Worker'}
                            </p>
                            <h3 className="text-base font-semibold text-[#0B1D3A] mt-0.5">{fav.profession}</h3>
                            <p className="text-sm text-slate-600">{fav.workerDisplayName}</p>
                            <p className="text-xs text-slate-500 mt-1">{fav.city}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                            {canCompare && (
                              <button
                                type="button"
                                onClick={() =>
                                  setCompareIds((prev) =>
                                    prev.includes(fav.workerId)
                                      ? prev.filter((id) => id !== fav.workerId)
                                      : prev.length < 3
                                        ? [...prev, fav.workerId]
                                        : prev,
                                  )
                                }
                                className={`px-3 py-1.5 text-xs font-semibold border rounded-md ${
                                  checked
                                    ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                                    : 'border-slate-300 text-slate-700 hover:border-[#0B1D3A]'
                                }`}
                              >
                                {checked ? (isAm ? 'ተመርጧል' : 'Selected') : isAm ? 'አወዳድር' : 'Compare'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveFavorite(fav.workerId)}
                              className="ml-auto p-1.5 text-slate-400 hover:text-red-700"
                              aria-label="Remove favorite"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : tab === 'requests' ? (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-[#0B1D3A]">
                  {isAm ? 'የቅጥር ጥያቄዎች እና ታሪክ' : 'Hiring Requests & History'}
                </h2>
                {requests.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                    {isAm ? 'ምንም የቅጥር ጥያቄ አልተገኘም።' : 'No hiring requests yet.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {requests.map((req) => (
                      <div key={req.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-[#9C751D]">
                              {req.workerType === 'maraki_managed' ? 'Maraki Managed' : 'Independent Worker'}
                            </p>
                            <h3 className="text-base font-semibold text-[#0B1D3A]">
                              {req.serviceCategory}
                              {req.workerDisplayName ? ` — ${req.workerDisplayName}` : ''}
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {req.workLocation} · {req.workSchedule.replace(/_/g, ' ')} · {req.salaryRange}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[#0B1D3A] capitalize bg-[#F7F8FA] border border-slate-200 px-2.5 py-1 rounded">
                            {req.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 leading-relaxed">{req.jobDescription}</p>
                        {req.adminNotes && (
                          <p className="text-xs text-slate-600 bg-[#F7F8FA] border border-slate-200 rounded px-3 py-2">
                            <span className="font-semibold text-[#0B1D3A]">Admin Note: </span>
                            {req.adminNotes}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                          {req.workerId && !['cancelled', 'rejected', 'completed'].includes(req.status) && (
                            <button
                              type="button"
                              onClick={() =>
                                setInterviewTarget({
                                  hiringRequestId: req.id,
                                  workerId: req.workerId!,
                                  workerOwnerUid: req.workerOwnerUid,
                                  workerName: req.workerDisplayName || 'Selected Worker',
                                })
                              }
                              className="px-3.5 py-1.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md"
                            >
                              {isAm ? 'ቃለ-መጠይቅ ያዝ' : 'Schedule Interview'}
                            </button>
                          )}
                          {req.status === 'accepted' && req.id && (
                            <button
                              type="button"
                              onClick={() => handleCompleteRequest(req.id!)}
                              className="px-3.5 py-1.5 border border-emerald-700 text-emerald-800 text-xs font-semibold rounded-md"
                            >
                              {isAm ? 'ተጠናቋል' : 'Mark Completed'}
                            </button>
                          )}
                          {['pending', 'under_review', 'approved', 'matched'].includes(req.status) && req.id && (
                            <button
                              type="button"
                              onClick={() => handleCancelRequest(req.id!)}
                              className="px-3.5 py-1.5 border border-slate-300 text-slate-600 hover:text-red-700 text-xs font-medium rounded-md"
                            >
                              {isAm ? 'ጥያቄ ሰርዝ' : 'Cancel Request'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : tab === 'interviews' ? (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-[#0B1D3A]">
                  {isAm ? 'የቃለ-መጠይቅ መርሐግብር' : 'Interview Schedules'}
                </h2>
                {interviews.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                    {isAm ? 'ምንም የተያዘ ቃለ-መጠይቅ የለም።' : 'No interviews scheduled yet.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {interviews.map((iv) => (
                      <div key={iv.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1">
                          <h3 className="text-base font-semibold text-[#0B1D3A]">{iv.workerName}</h3>
                          <p className="text-xs text-slate-600 tabular-nums">
                            {iv.scheduledDate} · {iv.scheduledTime} · {iv.method === 'in_person' ? 'In Person' : 'Online'}
                          </p>
                          {iv.locationOrLink && <p className="text-xs text-slate-500">{iv.locationOrLink}</p>}
                          {iv.notes && <p className="text-xs text-slate-600 mt-1">{iv.notes}</p>}
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <span className="text-xs font-semibold text-[#0B1D3A] capitalize">
                            {iv.status.replace(/_/g, ' ')}
                          </span>
                          {['requested', 'confirmed', 'reschedule_requested'].includes(iv.status) && iv.id && (
                            <button
                              type="button"
                              disabled={isSuspended}
                              onClick={() => handleCancelInterview(iv.id!, iv.workerOwnerUid)}
                              className="text-xs text-slate-500 hover:text-red-700 disabled:opacity-40"
                            >
                              {isAm ? 'ሰርዝ' : 'Cancel'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : tab === 'messages' ? (
              <MessagingPanel />
            ) : tab === 'notifications' ? (
              <NotificationsPanel items={notifications} onRefresh={loadAll} />
            ) : tab === 'payments' ? (
              <PaymentsPanel role="employer" requests={requests} isSuspended={isSuspended} />
            ) : tab === 'contracts' ? (
              <ContractsPanel role="employer" isSuspended={isSuspended} />
            ) : tab === 'reviews' ? (
              <ReviewsPanel role="employer" requests={requests} isSuspended={isSuspended} />
            ) : tab === 'ai_match' ? (
              <AiMatchingPanel candidates={catalogWorkers} />
            ) : tab === 'referrals' ? (
              <ReferralsPanel
                role="employer"
                displayName={profile?.displayName || userAccount?.fullName || firebaseUser.displayName || 'Employer'}
                isSuspended={isSuspended}
              />
            ) : tab === 'replacements' ? (
              <ReplacementsPanel requests={requests} isSuspended={isSuspended} />
            ) : (
              <div className="space-y-6">
              <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-[#0B1D3A]">
                  {isAm ? 'የአሠሪ መገለጫና ቅንብሮች' : 'Employer Profile & Settings'}
                </h2>
                {settingsMsg && (
                  <div className="flex items-center gap-2 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3.5 py-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{settingsMsg}</span>
                  </div>
                )}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isAm ? 'የሚታይ ስም *' : 'Display Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isAm ? 'ስልክ ቁጥር (የግል)' : 'Phone Number (private)'}
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isAm ? 'ከተማ' : 'City'}
                    </label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                    >
                      {ETHIOPIAN_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isAm ? 'ክፍለ ከተማ / ሰፈር' : 'Sub-City / Neighborhood'}
                    </label>
                    <input
                      type="text"
                      value={subCity}
                      onChange={(e) => setSubCity(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isAm ? 'የቤተሰብ ብዛት' : 'Household Size (optional)'}
                    </label>
                    <input
                      type="text"
                      value={householdSize}
                      onChange={(e) => setHouseholdSize(e.target.value)}
                      placeholder="e.g., 4 family members"
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isAm ? 'የሚመርጡት የቅጥር ሞዴል' : 'Preferred Employment Model'}
                    </label>
                    <select
                      value={preferredModel}
                      onChange={(e) => setPreferredModel(e.target.value as EmployerProfile['preferredModel'])}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                    >
                      <option value="either">{isAm ? 'ሁለቱንም' : 'Open to Either'}</option>
                      <option value="maraki_managed">{isAm ? 'በማራኪ የሚተዳደር' : 'Maraki-Managed'}</option>
                      <option value="independent">{isAm ? 'የግል ሠራተኛ' : 'Independent Marketplace'}</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAm ? 'ማስታወሻዎች' : 'Household Preferences / Notes (private)'}
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus"
                  />
                </div>
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 py-2.5 bg-[#0B1D3A] hover:bg-[#16315B] disabled:opacity-60 text-white text-sm font-semibold rounded-md"
                  >
                    {savingSettings ? (isAm ? 'በማስቀመጥ ላይ...' : 'Saving...') : isAm ? 'መገለጫ አስቀምጥ' : 'Save Profile'}
                  </button>
                </div>
              </form>
              <NotificationPreferencesPanel />
              </div>
            )}
          </div>
        </div>
      </div>

      <HiringRequestModal
        open={showNewRequest}
        onClose={() => setShowNewRequest(false)}
        onSuccess={loadAll}
      />

      <InterviewModal
        open={Boolean(interviewTarget)}
        onClose={() => setInterviewTarget(null)}
        hiringRequestId={interviewTarget?.hiringRequestId}
        workerId={interviewTarget?.workerId || ''}
        workerOwnerUid={interviewTarget?.workerOwnerUid}
        workerName={interviewTarget?.workerName || ''}
        onSuccess={loadAll}
      />

      <CompareWorkersModal
        open={showCompare}
        onClose={() => setShowCompare(false)}
        workers={comparedWorkers}
        onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
        onRequest={() => {
          setShowCompare(false);
          setShowNewRequest(true);
        }}
      />
    </div>
  );
}
