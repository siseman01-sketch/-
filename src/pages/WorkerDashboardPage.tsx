import { FormEvent, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  UserCheck,
  CalendarClock,
  FileText,
  Calendar,
  Briefcase,
  MessageSquare,
  Bell,
  Settings,
  CheckCircle2,
  AlertCircle,
  Wallet,
  ScrollText,
  BookOpen,
  Star,
  Gift,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { signInWithGoogle } from '../lib/firebase';
import { PageHeader } from '../components/PageHeader';
import { MessagingPanel } from '../components/MessagingPanel';
import { NotificationsPanel } from '../components/NotificationsPanel';
import { PaymentsPanel } from '../components/phase3/PaymentsPanel';
import { ContractsPanel } from '../components/phase3/ContractsPanel';
import { TrainingPanel } from '../components/phase3/TrainingPanel';
import { ReviewsPanel } from '../components/phase3/ReviewsPanel';
import { NotificationPreferencesPanel } from '../components/phase3/NotificationPreferencesPanel';
import { ReferralsPanel } from '../components/phase4/ReferralsPanel';
import { DEFAULT_SERVICE_CATEGORIES, ETHIOPIAN_CITIES } from '../lib/constants';
import {
  fetchMyJobApplications,
  fetchMyWorkerProfiles,
  submitWorkerProfile,
  updateMyWorkerProfile,
  upsertUserAccount,
} from '../lib/db';
import {
  fetchMyNotifications,
  fetchWorkerHiringRequests,
  fetchWorkerInterviews,
  getWorkerAvailability,
  saveWorkerAvailability,
  updateHiringRequestStatusByWorker,
  updateInterviewByWorker,
} from '../lib/dbPhase2';
import { isValidSafeUrl, splitCsvList } from '../lib/validation';
import type {
  AvailabilityType,
  EmploymentType,
  HiringRequestRecord,
  InterviewScheduleRecord,
  JobApplicationRecord,
  NotificationRecord,
  ServiceGroup,
  WorkerAvailabilityStatus,
  WorkerProfilePrivate,
} from '../lib/types';

type WorkerTab =
  | 'overview'
  | 'profile'
  | 'availability'
  | 'requests'
  | 'interviews'
  | 'applications'
  | 'payments'
  | 'contracts'
  | 'training'
  | 'reviews'
  | 'referrals'
  | 'messages'
  | 'notifications'
  | 'settings';

const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function WorkerDashboardPage() {
  const { lang, user: firebaseUser, account: userAccount, isAdmin, navigate } = useApp();
  const isAm = lang === 'am';
  const uid = firebaseUser?.uid || '';
  const isSuspended = Boolean(userAccount?.suspended) && !isAdmin;

  const [tab, setTab] = useState<WorkerTab>('overview');
  const [loading, setLoading] = useState(false);
  const [profiles, setProfiles] = useState<WorkerProfilePrivate[]>([]);
  const [applications, setApplications] = useState<JobApplicationRecord[]>([]);
  const [requests, setRequests] = useState<HiringRequestRecord[]>([]);
  const [interviews, setInterviews] = useState<InterviewScheduleRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Worker Profile form
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Addis Ababa');
  const [subCity, setSubCity] = useState('');
  const [profession, setProfession] = useState('Housekeeper');
  const [serviceGroup, setServiceGroup] = useState<ServiceGroup>('domestic');
  const [skillsText, setSkillsText] = useState('');
  const [experienceYears, setExperienceYears] = useState(2);
  const [languagesText, setLanguagesText] = useState('Amharic');
  const [availability, setAvailability] = useState<AvailabilityType>('full_time');
  const [expectedSalary, setExpectedSalary] = useState('Negotiable');
  const [expectedSalaryMin, setExpectedSalaryMin] = useState('');
  const [expectedSalaryMax, setExpectedSalaryMax] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('independent');
  const [bio, setBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Availability form
  const [availStatus, setAvailStatus] = useState<WorkerAvailabilityStatus>('available');
  const [availDays, setAvailDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  const [shiftWindow, setShiftWindow] = useState('08:00 – 17:00');
  const [preferredStartDate, setPreferredStartDate] = useState('');
  const [savingAvail, setSavingAvail] = useState(false);

  // Account settings
  const [acctName, setAcctName] = useState('');
  const [acctPhone, setAcctPhone] = useState('');
  const [acctLocation, setAcctLocation] = useState('');

  const primaryProfile = profiles[0] || null;

  const loadAll = async () => {
    if (!uid) return;
    setLoading(true);
    setError('');
    try {
      const [profs, apps, reqs, ints, notifs] = await Promise.all([
        fetchMyWorkerProfiles(uid).catch(() => []),
        fetchMyJobApplications(uid).catch(() => []),
        fetchWorkerHiringRequests(uid).catch(() => []),
        fetchWorkerInterviews(uid).catch(() => []),
        fetchMyNotifications(uid).catch(() => []),
      ]);
      setProfiles(profs);
      setApplications(apps);
      setRequests(reqs);
      setInterviews(ints);
      setNotifications(notifs);

      const first = profs[0];
      if (first) {
        setEditingProfileId(first.id || null);
        setFullName(first.fullName);
        setPhotoUrl(first.photoUrl || '');
        setPhone(first.phone);
        setCity(first.city);
        setSubCity(first.subCity);
        setProfession(first.profession);
        setServiceGroup(first.serviceGroup);
        setSkillsText(first.skills.join(', '));
        setExperienceYears(first.experienceYears);
        setLanguagesText(first.languages.join(', '));
        setAvailability(first.availability);
        setExpectedSalary(first.expectedSalary);
        setExpectedSalaryMin(first.expectedSalaryMin !== undefined ? String(first.expectedSalaryMin) : '');
        setExpectedSalaryMax(first.expectedSalaryMax !== undefined ? String(first.expectedSalaryMax) : '');
        setEmploymentType(first.employmentType);
        setBio(first.bio);

        if (first.id) {
          const av = await getWorkerAvailability(first.id);
          if (av) {
            setAvailStatus(av.status);
            setAvailDays(av.days);
            setShiftWindow(av.shiftWindow || '');
            setPreferredStartDate(av.preferredStartDate || '');
          }
        }
      } else {
        setFullName(userAccount?.fullName || firebaseUser?.displayName || '');
        setPhone(userAccount?.phone || '');
      }

      setAcctName(userAccount?.fullName || firebaseUser?.displayName || '');
      setAcctPhone(userAccount?.phone || '');
      setAcctLocation(userAccount?.location || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load worker dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (photoUrl.trim() && !isValidSafeUrl(photoUrl.trim())) {
      setError(isAm ? 'የፎቶ ሊንክ በhttps:// መጀመር አለበት።' : 'Photo URL must start with https://.');
      return;
    }
    if (bio.trim().length < 10) {
      setError(isAm ? 'ስለ ራስዎ መግለጫ ቢያንስ 10 ፊደላት ይሁን።' : 'Bio must be at least 10 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      const payload = {
        fullName: fullName.trim(),
        photoUrl: photoUrl.trim(),
        phone: phone.trim(),
        city: city.trim(),
        subCity: subCity.trim() || 'Central',
        profession,
        serviceGroup,
        skills: splitCsvList(skillsText, 15),
        experienceYears: Number(experienceYears) || 0,
        languages: splitCsvList(languagesText, 10),
        availability,
        expectedSalary: expectedSalary.trim() || 'Negotiable',
        expectedSalaryMin: expectedSalaryMin ? Number(expectedSalaryMin) : undefined,
        expectedSalaryMax: expectedSalaryMax ? Number(expectedSalaryMax) : undefined,
        bio: bio.trim(),
        employmentType,
      };

      if (editingProfileId) {
        await updateMyWorkerProfile(editingProfileId, payload);
        setSuccessMsg(
          isAm
            ? 'መገለጫዎ ተዘምኗል፤ በድጋሚ እስኪጸድቅ ድረስ በግምገማ ላይ ይሆናል።'
            : 'Profile updated and submitted for administrator re-approval.',
        );
      } else {
        await submitWorkerProfile(payload);
        setSuccessMsg(
          isAm
            ? 'መገለጫዎ ለአስተዳዳሪ ግምገማ ተልኳል።'
            : 'Profile submitted! It remains private until approved by an administrator.',
        );
      }
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save worker profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveAvailability = async (e: FormEvent) => {
    e.preventDefault();
    if (!primaryProfile?.id) {
      setError(isAm ? 'መጀመሪያ የሠራተኛ መገለጫዎን ያስገቡ።' : 'Please save your Worker Profile first.');
      return;
    }
    setSavingAvail(true);
    setError('');
    setSuccessMsg('');
    try {
      await saveWorkerAvailability({
        workerId: primaryProfile.id,
        status: availStatus,
        days: availDays,
        shiftWindow,
        preferredStartDate,
      });
      setSuccessMsg(isAm ? 'የሥራ መገኘት መርሐግብርዎ ተቀምጧል።' : 'Availability updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save availability.');
    } finally {
      setSavingAvail(false);
    }
  };

  const handleSaveAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!uid || !firebaseUser?.email) return;
    setError('');
    setSuccessMsg('');
    try {
      await upsertUserAccount({
        uid,
        fullName: acctName.trim() || 'Worker',
        email: firebaseUser.email,
        phone: acctPhone.trim(),
        location: acctLocation.trim(),
        role: 'worker',
      });
      setSuccessMsg(isAm ? 'የአካውንት መረጃ ተቀምጧል።' : 'Account settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update account.');
    }
  };

  if (!firebaseUser) {
    return (
      <div>
        <PageHeader
          eyebrow={isAm ? 'የሠራተኛ አካውንት' : 'Worker Portal'}
          title={isAm ? 'የሠራተኛ ዳሽቦርድ' : 'Worker Dashboard'}
          subtitle={
            isAm
              ? 'መገለጫዎን፣ መገኘትዎን፣ የቅጥር ጥያቄዎችን እና ቃለ-መጠይቆችን ለማስተዳደር ይግቡ።'
              : 'Sign in to manage your worker profile, availability, hiring requests, interviews, and applications.'
          }
        />
        <div className="max-w-lg mx-auto px-4 py-16 text-center">
          <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
            <h2 className="text-lg font-semibold text-[#0B1D3A]">
              {isAm ? 'መግባት ያስፈልጋል' : 'Sign In Required'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isAm
                ? 'የግል መረጃዎችዎ፣ ስልክ ቁጥርዎ እና ማመልከቻዎችዎ ለእርስዎ ብቻ የሚታዩ ናቸው።'
                : 'Workers can only access their own private profile details, hiring requests, and applications.'}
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
                onClick={() => navigate('/apply')}
                className="px-5 py-2.5 border border-slate-300 text-slate-700 text-sm font-semibold rounded-md hover:border-[#0B1D3A]"
              >
                {isAm ? 'ለሥራ ያመልክቱ' : 'Apply for a Job'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const unreadNotifs = notifications.filter((n) => !n.isRead).length;

  const navItems: { id: WorkerTab; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'overview', label: isAm ? 'አጠቃላይ እይታ' : 'Overview', icon: LayoutDashboard },
    { id: 'profile', label: isAm ? 'መገለጫዬ' : 'My Profile', icon: UserCheck },
    { id: 'availability', label: isAm ? 'መገኘቴ' : 'My Availability', icon: CalendarClock },
    { id: 'requests', label: isAm ? 'የቅጥር ጥያቄዎች' : 'Hiring Requests', icon: FileText, count: requests.length },
    { id: 'interviews', label: isAm ? 'ቃለ-መጠይቆች' : 'Interviews', icon: Calendar, count: interviews.length },
    { id: 'applications', label: isAm ? 'ማመልከቻዎቼ' : 'Job Applications', icon: Briefcase, count: applications.length },
    { id: 'payments', label: isAm ? 'ገቢና ክፍያ' : 'Earnings & Payouts', icon: Wallet },
    { id: 'contracts', label: isAm ? 'ውሎች' : 'Contracts', icon: ScrollText },
    { id: 'training', label: isAm ? 'ስልጠና' : 'Training Center', icon: BookOpen },
    { id: 'reviews', label: isAm ? 'ግምገማዎች' : 'Reviews', icon: Star },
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
              {isAm ? 'የሠራተኛ ዳሽቦርድ' : 'Worker Dashboard'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#0B1D3A] mt-0.5">
              {primaryProfile?.fullName || userAccount?.fullName || firebaseUser.displayName || 'Worker'}
            </h1>
          </div>
          {primaryProfile && (
            <p className="text-xs font-semibold text-[#0B1D3A] bg-white border border-slate-200 px-3 py-1.5 rounded-md capitalize">
              {isAm ? 'ሁኔታ፡ ' : 'Profile Status: '}
              {primaryProfile.approvalStatus} · {primaryProfile.verificationStatus.replace(/_/g, ' ')}
            </p>
          )}
        </div>

        {isSuspended && (
          <div className="mt-4 flex items-start gap-2 text-sm text-amber-900 bg-amber-50 border border-amber-300 rounded-md px-4 py-3">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>
              {isAm
                ? 'መለያዎ በጊዜያዊነት ታግዷል። መገለጫዎን ወይም መገኘትዎን ማሻሻል እና ምላሽ መላክ አይችሉም።'
                : 'Your account is currently suspended. Profile edits, availability updates, and responses are blocked until reactivated by an administrator.'}
            </span>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-center gap-2 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md px-4 py-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="mt-4 flex items-center gap-2 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-4 py-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6 mt-6">
          <nav className="lg:col-span-3" aria-label="Worker dashboard navigation">
            <div className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setSuccessMsg('');
                      setError('');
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
                      <span className={`text-xs tabular-nums ${active ? 'text-[#D9B45B]' : 'text-slate-500'}`}>
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="lg:col-span-9 space-y-6">
            {loading && profiles.length === 0 && applications.length === 0 ? (
              <p className="text-sm text-slate-500 py-8">{isAm ? 'በመጫን ላይ...' : 'Loading dashboard...'}</p>
            ) : tab === 'overview' ? (
              <div className="space-y-6">
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: isAm ? 'መገለጫ ሁኔታ' : 'Profile Status', value: primaryProfile ? primaryProfile.approvalStatus : isAm ? 'አልተፈጠረም' : 'Not Created' },
                    { label: isAm ? 'የቅጥር ጥያቄዎች' : 'Hiring Requests', value: requests.length },
                    { label: isAm ? 'ቃለ-መጠይቆች' : 'Interviews', value: interviews.length },
                    { label: isAm ? 'ማመልከቻዎች' : 'Job Applications', value: applications.length },
                  ].map((s) => (
                    <div key={s.label} className="bg-white border border-slate-200 rounded-xl p-5">
                      <p className="text-xs font-medium text-slate-500">{s.label}</p>
                      <p className="text-xl font-semibold text-[#0B1D3A] mt-2 tabular-nums capitalize">
                        {s.value}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
                  <h2 className="text-base font-semibold text-[#0B1D3A]">
                    {isAm ? 'የግላዊነት ማረጋገጫ' : 'Privacy & Approval Notice'}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {isAm
                      ? 'የስልክ ቁጥርዎ፣ ትክክለኛ አድራሻዎ እና ሰነዶችዎ በህዝብ ገጾች ላይ አይታዩም። መገለጫዎ በአስተዳዳሪ ከተጸደቀ በኋላ ብቻ በገበያ መድረኩ ላይ ይወጣል።'
                      : 'Your phone number, exact address, and application documents remain private. Only administrator-approved sanitized profiles appear publicly in the marketplace.'}
                  </p>
                </div>
              </div>
            ) : tab === 'profile' ? (
              <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-[#0B1D3A]">
                    {editingProfileId ? (isAm ? 'መገለጫዎን ያዘምኑ' : 'Update Worker Profile') : isAm ? 'የሠራተኛ መገለጫ ይፍጠሩ' : 'Create Worker Profile'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isAm
                      ? 'መገለጫ ማሻሻያ ሲላክ ለደህንነት ሲባል በድጋሚ የአስተዳዳሪ ፈቃድ ይጠብቃል።'
                      : 'Saving profile changes resets approval status to pending until reviewed by an administrator.'}
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'ሙሉ ስም *' : 'Full Name *'}</label>
                    <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'ስልክ ቁጥር (የግል) *' : 'Phone Number (private) *'}</label>
                    <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'የፎቶ ሊንክ (https://)' : 'Profile Photo URL (https://)'}</label>
                    <input type="url" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} placeholder="https://..." className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'የቅጥር ሞዴል' : 'Preferred Employment Model'}</label>
                    <select value={employmentType} onChange={(e) => setEmploymentType(e.target.value as EmploymentType)} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md bg-white maraki-focus">
                      <option value="independent">{isAm ? 'የግል ሠራተኛ (ገበያ)' : 'Independent Marketplace Worker'}</option>
                      <option value="maraki_managed">{isAm ? 'በማራኪ የሚተዳደር' : 'Maraki-Managed Candidate'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'የአገልግሎት ቡድን' : 'Service Group'}</label>
                    <select value={serviceGroup} onChange={(e) => setServiceGroup(e.target.value as ServiceGroup)} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md bg-white maraki-focus">
                      <option value="domestic">{isAm ? 'የቤት ውስጥ ሠራተኛ' : 'Domestic Staff'}</option>
                      <option value="security">{isAm ? 'የመኖሪያ ጥበቃ' : 'Residential Security'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'ሙያ *' : 'Profession *'}</label>
                    <select value={profession} onChange={(e) => setProfession(e.target.value)} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md bg-white maraki-focus">
                      {DEFAULT_SERVICE_CATEGORIES.map((c) => (
                        <option key={c.slug} value={c.titleEn}>{isAm ? c.titleAm : c.titleEn}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'ከተማ' : 'City'}</label>
                    <select value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md bg-white maraki-focus">
                      {ETHIOPIAN_CITIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'ክፍለ ከተማ / አካባቢ *' : 'Sub-City / Area *'}</label>
                    <input type="text" required value={subCity} onChange={(e) => setSubCity(e.target.value)} placeholder="e.g., Bole" className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'የልምድ ዓመታት' : 'Years of Experience'}</label>
                    <input type="number" min={0} max={50} value={experienceYears} onChange={(e) => setExperienceYears(Number(e.target.value))} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'የሥራ መርሐግብር' : 'Availability'}</label>
                    <select value={availability} onChange={(e) => setAvailability(e.target.value as AvailabilityType)} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md bg-white maraki-focus">
                      <option value="full_time">{isAm ? 'ሙሉ ጊዜ' : 'Full-Time'}</option>
                      <option value="part_time">{isAm ? 'ትርፍ ጊዜ' : 'Part-Time'}</option>
                      <option value="live_in">{isAm ? 'አዳሪ' : 'Live-In'}</option>
                      <option value="shift_based">{isAm ? 'በፈረቃ' : 'Shift-Based'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'የሚጠበቅ ደመወዝ (ጽሁፍ)' : 'Expected Salary Label'}</label>
                    <input type="text" required value={expectedSalary} onChange={(e) => setExpectedSalary(e.target.value)} placeholder="e.g., 8,000–12,000 ETB" className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Min ETB</label>
                      <input type="number" min={0} value={expectedSalaryMin} onChange={(e) => setExpectedSalaryMin(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Max ETB</label>
                      <input type="number" min={0} value={expectedSalaryMax} onChange={(e) => setExpectedSalaryMax(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'ክህሎቶች (በኮማ)' : 'Skills (comma-separated)'}</label>
                    <input type="text" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="Cleaning, Cooking, Childcare" className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'ቋንቋዎች (በኮማ)' : 'Languages (comma-separated)'}</label>
                    <input type="text" value={languagesText} onChange={(e) => setLanguagesText(e.target.value)} placeholder="Amharic, English" className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'አጭር መግለጫ (Bio) *' : 'Short Bio *'}</label>
                  <textarea rows={3} required value={bio} onChange={(e) => setBio(e.target.value)} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus" />
                </div>
                <button type="submit" disabled={savingProfile || isSuspended} className="px-5 py-2.5 bg-[#0B1D3A] hover:bg-[#16315B] disabled:opacity-60 text-white text-sm font-semibold rounded-md">
                  {savingProfile ? (isAm ? 'በማስቀመጥ ላይ...' : 'Saving...') : isAm ? 'መገለጫ አስገባ' : 'Save & Submit for Review'}
                </button>
              </form>
            ) : tab === 'availability' ? (
              <form onSubmit={handleSaveAvailability} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <h2 className="text-lg font-semibold text-[#0B1D3A]">
                  {isAm ? 'የሥራ መገኘት መርሐግብር' : 'My Availability'}
                </h2>
                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'ሁኔታ' : 'Status'}</label>
                    <select value={availStatus} onChange={(e) => setAvailStatus(e.target.value as WorkerAvailabilityStatus)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white">
                      <option value="available">{isAm ? 'ዝግጁ' : 'Available'}</option>
                      <option value="limited">{isAm ? 'ውስን' : 'Limited'}</option>
                      <option value="unavailable">{isAm ? 'አሁን አይገኝም' : 'Unavailable'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'የሥራ ሰዓት' : 'Shift Window'}</label>
                    <input type="text" value={shiftWindow} onChange={(e) => setShiftWindow(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'መጀመር የሚቻልበት ቀን' : 'Available From'}</label>
                    <input type="date" value={preferredStartDate} onChange={(e) => setPreferredStartDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-2">{isAm ? 'የሥራ ቀናት' : 'Available Days'}</p>
                  <div className="flex flex-wrap gap-2">
                    {DAYS_OF_WEEK.map((day) => {
                      const active = availDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() =>
                            setAvailDays((prev) =>
                              prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
                            )
                          }
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md border ${
                            active
                              ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button type="submit" disabled={savingAvail || isSuspended} className="px-5 py-2.5 bg-[#0B1D3A] disabled:opacity-50 text-white text-sm font-semibold rounded-md">
                  {savingAvail ? (isAm ? 'በማስቀመጥ ላይ...' : 'Saving...') : isAm ? 'መገኘት አስቀምጥ' : 'Save Availability'}
                </button>
              </form>
            ) : tab === 'requests' ? (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-[#0B1D3A]">
                  {isAm ? 'የቀረቡልኝ የቅጥር ጥያቄዎች' : 'Incoming Hiring Requests'}
                </h2>
                {requests.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                    {isAm ? 'እስካሁን ምንም የቅጥር ጥያቄ አልደረሰዎትም።' : 'No hiring requests assigned to your account yet.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {requests.map((req) => (
                      <div key={req.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-semibold text-[#0B1D3A]">{req.serviceCategory}</h3>
                            <p className="text-xs text-slate-500">
                              {req.employerName} · {req.workLocation} · {req.salaryRange}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[#0B1D3A] capitalize bg-[#F7F8FA] border border-slate-200 px-2.5 py-1 rounded">
                            {req.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700">{req.jobDescription}</p>
                        {['pending', 'matched', 'approved', 'interview_scheduled'].includes(req.status) && (
                          <div className="flex gap-2 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={async () => {
                                await updateHiringRequestStatusByWorker(req, 'accepted');
                                await loadAll();
                              }}
                              className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-md"
                            >
                              {isAm ? 'ተቀበል' : 'Accept Request'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await updateHiringRequestStatusByWorker(req, 'rejected');
                                await loadAll();
                              }}
                              className="px-4 py-1.5 border border-slate-300 text-slate-700 hover:text-red-700 text-xs font-semibold rounded-md"
                            >
                              {isAm ? 'አልቀበልም' : 'Decline'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : tab === 'interviews' ? (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-[#0B1D3A]">
                  {isAm ? 'የቃለ-መጠይቅ ግብዣዎች' : 'Interview Invitations'}
                </h2>
                {interviews.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                    {isAm ? 'ምንም የቃለ-መጠይቅ ግብዣ የለም።' : 'No interview invitations yet.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {interviews.map((iv) => (
                      <div key={iv.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-semibold text-[#0B1D3A]">{iv.employerName}</h3>
                            <p className="text-xs text-slate-600 tabular-nums">
                              {iv.scheduledDate} · {iv.scheduledTime} · {iv.method === 'in_person' ? 'In Person' : 'Online'}
                            </p>
                            {iv.locationOrLink && <p className="text-xs text-slate-500">{iv.locationOrLink}</p>}
                          </div>
                          <span className="text-xs font-semibold text-[#0B1D3A] capitalize">
                            {iv.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        {iv.status === 'requested' && (
                          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={async () => {
                                await updateInterviewByWorker(iv, 'confirmed');
                                await loadAll();
                              }}
                              className="px-3.5 py-1.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md"
                            >
                              {isAm ? 'አረጋግጥ' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await updateInterviewByWorker(iv, 'reschedule_requested', 'Worker requested a different time.');
                                await loadAll();
                              }}
                              className="px-3.5 py-1.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-md"
                            >
                              {isAm ? 'ቀጠሮ ቀይር' : 'Request Reschedule'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await updateInterviewByWorker(iv, 'declined');
                                await loadAll();
                              }}
                              className="px-3.5 py-1.5 text-xs text-red-700 font-medium"
                            >
                              {isAm ? 'ውድቅ አድርግ' : 'Decline'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : tab === 'applications' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-[#0B1D3A]">
                    {isAm ? 'የሥራ ማመልከቻዎቼ' : 'My Job Applications'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('/apply')}
                    className="text-xs font-semibold text-[#9C751D] hover:text-[#0B1D3A]"
                  >
                    {isAm ? 'አዲስ ማመልከቻ' : 'Submit New Application'}
                  </button>
                </div>
                {applications.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                    {isAm ? 'ምንም የሥራ ማመልከቻ አላስገቡም።' : 'No job applications submitted yet.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {applications.map((app) => (
                      <div key={app.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="text-base font-semibold text-[#0B1D3A]">{app.desiredCategory}</h3>
                          <p className="text-xs text-slate-500">{app.address} · {app.availability.replace(/_/g, ' ')}</p>
                        </div>
                        <span className="text-xs font-semibold text-[#0B1D3A] capitalize bg-[#F7F8FA] border border-slate-200 px-2.5 py-1 rounded">
                          {app.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : tab === 'payments' ? (
              <PaymentsPanel role="worker" requests={requests} isSuspended={isSuspended} />
            ) : tab === 'contracts' ? (
              <ContractsPanel role="worker" isSuspended={isSuspended} />
            ) : tab === 'training' ? (
              <TrainingPanel isSuspended={isSuspended} />
            ) : tab === 'reviews' ? (
              <ReviewsPanel role="worker" requests={requests} isSuspended={isSuspended} />
            ) : tab === 'referrals' ? (
              <ReferralsPanel
                role="worker"
                displayName={primaryProfile?.fullName || userAccount?.fullName || firebaseUser.displayName || 'Worker'}
                isSuspended={isSuspended}
              />
            ) : tab === 'messages' ? (
              <MessagingPanel />
            ) : tab === 'notifications' ? (
              <NotificationsPanel items={notifications} onRefresh={loadAll} />
            ) : (
              <div className="space-y-6">
              <form onSubmit={handleSaveAccount} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-[#0B1D3A]">
                  {isAm ? 'የአካውንት ቅንብሮች' : 'Account Settings'}
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'ሙሉ ስም' : 'Full Name'}</label>
                    <input type="text" required value={acctName} onChange={(e) => setAcctName(e.target.value)} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'ስልክ' : 'Phone'}</label>
                    <input type="tel" value={acctPhone} onChange={(e) => setAcctPhone(e.target.value)} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isAm ? 'አካባቢ' : 'Location'}</label>
                    <input type="text" value={acctLocation} onChange={(e) => setAcctLocation(e.target.value)} className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus" />
                  </div>
                </div>
                <button type="submit" disabled={isSuspended} className="px-5 py-2.5 bg-[#0B1D3A] disabled:opacity-50 text-white text-sm font-semibold rounded-md">
                  {isAm ? 'አስቀምጥ' : 'Save Settings'}
                </button>
              </form>
              <NotificationPreferencesPanel />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
