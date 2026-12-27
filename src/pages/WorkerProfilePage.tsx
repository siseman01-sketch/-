import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Lock } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { signInWithGoogle } from '../lib/firebase';
import { fetchMyWorkerProfiles, submitWorkerProfile } from '../lib/db';
import { splitCsvList, workerProfileSchema } from '../lib/validation';
import { ETHIOPIAN_CITIES } from '../lib/constants';
import type { AvailabilityType, EmploymentType, ServiceGroup, WorkerProfilePrivate } from '../lib/types';
import { PageHeader } from '../components/PageHeader';

export function WorkerProfilePage() {
  const { lang, t, user, authReady } = useApp();

  const [fullName, setFullName] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Addis Ababa');
  const [subCity, setSubCity] = useState('');
  const [profession, setProfession] = useState('Housekeeper');
  const [serviceGroup, setServiceGroup] = useState<ServiceGroup>('domestic');
  const [skillsText, setSkillsText] = useState('');
  const [experienceYears, setExperienceYears] = useState('2');
  const [languagesText, setLanguagesText] = useState('Amharic');
  const [availability, setAvailability] = useState<AvailabilityType>('full_time');
  const [expectedSalary, setExpectedSalary] = useState('');
  const [bio, setBio] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('independent');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successId, setSuccessId] = useState('');
  const [myProfiles, setMyProfiles] = useState<WorkerProfilePrivate[]>([]);

  useEffect(() => {
    if (user?.displayName && !fullName) setFullName(user.displayName);
  }, [user, fullName]);

  useEffect(() => {
    if (!authReady || !user?.emailVerified) {
      setMyProfiles([]);
      return;
    }
    fetchMyWorkerProfiles(user.uid)
      .then(setMyProfiles)
      .catch(() => setMyProfiles([]));
  }, [authReady, user, successId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessId('');
    if (!user?.emailVerified) {
      setErrorMsg(t.common.signInRequired);
      return;
    }

    const parsed = workerProfileSchema.safeParse({
      fullName,
      photoUrl,
      phone,
      city,
      subCity,
      profession,
      serviceGroup,
      skills: splitCsvList(skillsText, 15),
      experienceYears: Number(experienceYears),
      languages: splitCsvList(languagesText, 10),
      availability,
      expectedSalary,
      bio,
      employmentType,
    });

    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message || 'Please check all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      const id = await submitWorkerProfile(parsed.data);
      setSuccessId(id);
      setBio('');
    } catch (err) {
      console.error('Worker profile submit failed:', err);
      setErrorMsg('Could not submit worker profile. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow={t.nav.workerProfile}
        title={lang === 'am' ? 'የሠራተኛ መገለጫ ያስገቡ' : 'Submit a Worker Profile'}
        subtitle={
          lang === 'am'
            ? 'መገለጫዎ በአስተዳዳሪ እስኪገመገምና እስኪጸድቅ ድረስ በግል ይቆያል። ስልክ ቁጥርዎ በህዝብ ገጽ ላይ በፍጹም አይታይም።'
            : 'All submitted profiles stay private until reviewed and approved by an administrator. Private phone numbers are never published.'
        }
      />

      <section className="py-12 bg-[#F7F8FA]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {!authReady ? (
            <div className="py-12 text-center text-sm text-slate-500">{t.common.loading}</div>
          ) : !user ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
              <Lock className="w-8 h-8 text-[#0B1D3A] mx-auto" />
              <h2 className="text-lg font-semibold text-[#0B1D3A]">{t.common.signInRequired}</h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                {lang === 'am'
                  ? 'የግል መረጃዎን ለመጠበቅ መገለጫ ከማስገባትዎ በፊት ይግቡ።'
                  : 'Sign in with Google to submit and track your private worker profile.'}
              </p>
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="px-5 py-2.5 bg-[#0B1D3A] text-white text-sm font-semibold rounded-md hover:bg-[#132B52]"
              >
                {t.common.signInGoogle}
              </button>
            </div>
          ) : (
            <>
              {successId && (
                <div className="bg-white border border-emerald-200 rounded-xl p-5 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {lang === 'am'
                      ? `መገለጫዎ (${successId}) በግምገማ ሁኔታ ተመዝግቧል። በአስተዳዳሪ ከጸደቀ በኋላ ስልክ ቁጥር ሳይታይ ይታተማል።`
                      : `Profile (${successId}) submitted as private pending review. Once approved by an admin, a sanitized listing without your phone number will be published.`}
                  </p>
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                noValidate
                className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
              >
                {errorMsg && (
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800" role="alert">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="wp-name" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      {lang === 'am' ? 'ሙሉ ስም *' : 'Full name *'}
                    </label>
                    <input
                      id="wp-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                    />
                  </div>
                  <div>
                    <label htmlFor="wp-phone" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      {lang === 'am' ? 'የግል ስልክ ቁጥር (አይታይም) *' : 'Private phone number (hidden publicly) *'}
                    </label>
                    <input
                      id="wp-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+251 9XX XXX XXX"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div>
                    <label htmlFor="wp-city" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      {lang === 'am' ? 'ከተማ *' : 'City *'}
                    </label>
                    <select
                      id="wp-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md maraki-focus"
                    >
                      {ETHIOPIAN_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="wp-subcity" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      {lang === 'am' ? 'ክፍለ ከተማ / አካባቢ *' : 'Sub-city or area *'}
                    </label>
                    <input
                      id="wp-subcity"
                      type="text"
                      value={subCity}
                      onChange={(e) => setSubCity(e.target.value)}
                      placeholder="Bole"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                    />
                  </div>
                  <div>
                    <label htmlFor="wp-group" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      {lang === 'am' ? 'ዘርፍ *' : 'Service group *'}
                    </label>
                    <select
                      id="wp-group"
                      value={serviceGroup}
                      onChange={(e) => setServiceGroup(e.target.value as ServiceGroup)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md maraki-focus"
                    >
                      <option value="domestic">{t.nav.domestic}</option>
                      <option value="security">{t.nav.security}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div>
                    <label htmlFor="wp-prof" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      {lang === 'am' ? 'ሙያ *' : 'Profession *'}
                    </label>
                    <input
                      id="wp-prof"
                      type="text"
                      value={profession}
                      onChange={(e) => setProfession(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                    />
                  </div>
                  <div>
                    <label htmlFor="wp-exp" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      {lang === 'am' ? 'የልምድ ዓመታት *' : 'Years of experience *'}
                    </label>
                    <input
                      id="wp-exp"
                      type="number"
                      min={0}
                      max={60}
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                    />
                  </div>
                  <div>
                    <label htmlFor="wp-avail" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      {lang === 'am' ? 'የሥራ ሁኔታ *' : 'Availability *'}
                    </label>
                    <select
                      id="wp-avail"
                      value={availability}
                      onChange={(e) => setAvailability(e.target.value as AvailabilityType)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md maraki-focus"
                    >
                      <option value="full_time">{t.common.fullTime}</option>
                      <option value="part_time">{t.common.partTime}</option>
                      <option value="live_in">{t.common.liveIn}</option>
                      <option value="shift_based">{t.common.shiftBased}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="wp-type" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      {lang === 'am' ? 'የቅጥር ዓይነት *' : 'Employment type *'}
                    </label>
                    <select
                      id="wp-type"
                      value={employmentType}
                      onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md maraki-focus"
                    >
                      <option value="independent">{t.common.independentBadge}</option>
                      <option value="maraki_managed">{t.common.managedBadge}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="wp-salary" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      {lang === 'am' ? 'የሚጠበቅ ደመወዝ *' : 'Expected salary *'}
                    </label>
                    <input
                      id="wp-salary"
                      type="text"
                      value={expectedSalary}
                      onChange={(e) => setExpectedSalary(e.target.value)}
                      placeholder={lang === 'am' ? 'በስምምነት / መጠን' : 'e.g., Negotiable or ETB range'}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="wp-skills" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      {lang === 'am' ? 'ክህሎቶች (በኮማ ይለዩ) *' : 'Skills (comma-separated) *'}
                    </label>
                    <input
                      id="wp-skills"
                      type="text"
                      value={skillsText}
                      onChange={(e) => setSkillsText(e.target.value)}
                      placeholder="Cleaning, Laundry, Cooking"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                    />
                  </div>
                  <div>
                    <label htmlFor="wp-langs" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      {lang === 'am' ? 'ቋንቋዎች (በኮማ ይለዩ) *' : 'Languages (comma-separated) *'}
                    </label>
                    <input
                      id="wp-langs"
                      type="text"
                      value={languagesText}
                      onChange={(e) => setLanguagesText(e.target.value)}
                      placeholder="Amharic, Afan Oromo, English"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="wp-photo" className="block text-xs font-semibold text-slate-800 mb-1.5">
                    {lang === 'am' ? 'የፎቶ አድራሻ (https://, አማራጭ)' : 'Profile photo URL (https://, optional)'}
                  </label>
                  <input
                    id="wp-photo"
                    type="url"
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="https://"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                  />
                </div>

                <div>
                  <label htmlFor="wp-bio" className="block text-xs font-semibold text-slate-800 mb-1.5">
                    {lang === 'am' ? 'አጭር መግለጫ *' : 'Short biography *'}
                  </label>
                  <textarea
                    id="wp-bio"
                    rows={4}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                  />
                </div>

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    {lang === 'am'
                      ? 'የማረጋገጫ ሁኔታ በራስ-ሰር «ገና አልተረጋገጠም» ይሆናል።'
                      : 'Verification status defaults honestly to "Not yet verified" until audited by an admin.'}
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-3 bg-[#0B1D3A] text-white text-sm font-semibold rounded-md hover:bg-[#132B52] disabled:opacity-60"
                  >
                    {submitting ? t.common.submitting : lang === 'am' ? 'መገለጫ ላክ' : 'Submit profile for review'}
                  </button>
                </div>
              </form>

              {myProfiles.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="text-base font-semibold text-[#0B1D3A] mb-4">
                    {lang === 'am' ? 'የእርስዎ የገቡ መገለጫዎች' : 'Your submitted profiles'}
                  </h2>
                  <div className="divide-y divide-slate-100">
                    {myProfiles.map((p) => (
                      <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div>
                          <p className="font-semibold text-[#0B1D3A]">
                            {p.profession} · {p.city}
                          </p>
                          <p className="text-xs text-slate-500">
                            {p.employmentType === 'maraki_managed'
                              ? t.common.managedBadge
                              : t.common.independentBadge}
                          </p>
                        </div>
                        <p className="text-xs font-medium text-slate-700 capitalize">
                          Approval: {p.approvalStatus} · Verification: {p.verificationStatus}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
