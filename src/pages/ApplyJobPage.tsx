import { useEffect, useState } from 'react';
import { Upload, CheckCircle2, AlertCircle, FileText } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { signInWithGoogle } from '../lib/firebase';
import { fetchMyJobApplications, submitJobApplication } from '../lib/db';
import { jobApplicationSchema } from '../lib/validation';
import type { AvailabilityType, JobApplicationRecord } from '../lib/types';
import { PageHeader } from '../components/PageHeader';

export function ApplyJobPage() {
  const { lang, t, user, authReady, categories } = useApp();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [desiredCategory, setDesiredCategory] = useState(categories[0]?.titleEn || 'Housekeepers');
  const [experience, setExperience] = useState('');
  const [skills, setSkills] = useState('');
  const [education, setEducation] = useState('');
  const [languages, setLanguages] = useState('Amharic');
  const [availability, setAvailability] = useState<AvailabilityType>('full_time');

  const [cvFile, setCvFile] = useState<{ fileId: string; fileName: string } | null>(null);
  const [photoFile, setPhotoFile] = useState<{ fileId: string; fileName: string } | null>(null);
  const [uploadingCv, setUploadingCv] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedId, setSubmittedId] = useState('');
  const [myApps, setMyApps] = useState<JobApplicationRecord[]>([]);

  useEffect(() => {
    if (user?.email && !email) setEmail(user.email);
    if (user?.displayName && !fullName) setFullName(user.displayName);
  }, [user, email, fullName]);

  useEffect(() => {
    if (!authReady || !user?.emailVerified) {
      setMyApps([]);
      return;
    }
    fetchMyJobApplications(user.uid)
      .then(setMyApps)
      .catch(() => setMyApps([]));
  }, [authReady, user, submittedId]);

  const handleFileUpload = async (file: File, kind: 'cv' | 'photo') => {
    setErrorMsg('');
    if (!user?.emailVerified) {
      setErrorMsg(
        lang === 'am'
          ? 'ፋይል ከመጫንዎ በፊት እባክዎ በGoogle ይግቡ።'
          : 'Please sign in with Google before uploading your CV or photo.',
      );
      return;
    }
    if (kind === 'cv') setUploadingCv(true);
    else setUploadingPhoto(true);
    try {
      const idToken = await user.getIdToken();
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`/api/uploads?kind=${kind}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'File upload failed.');
        return;
      }
      if (kind === 'cv') setCvFile({ fileId: data.fileId, fileName: data.fileName });
      else setPhotoFile({ fileId: data.fileId, fileName: data.fileName });
    } catch {
      setErrorMsg('Could not upload file. Please check your connection and file size.');
    } finally {
      if (kind === 'cv') setUploadingCv(false);
      else setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!user?.emailVerified) {
      setErrorMsg(
        lang === 'am'
          ? 'ማመልከቻዎን በደህንነት ለማስቀመጥ እባክዎ አስቀድመው በGoogle ይግቡ።'
          : 'Please sign in with Google first so your private job application can be stored securely.',
      );
      return;
    }
    const parsed = jobApplicationSchema.safeParse({
      fullName,
      phone,
      email,
      address,
      desiredCategory,
      experience,
      skills,
      education,
      languages,
      availability,
    });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message || 'Please check all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      const id = await submitJobApplication({
        ...parsed.data,
        cvFileId: cvFile?.fileId || '',
        cvFileName: cvFile?.fileName || '',
        photoFileId: photoFile?.fileId || '',
        photoFileName: photoFile?.fileName || '',
      });
      setSubmittedId(id);
      setExperience('');
      setSkills('');
      setCvFile(null);
      setPhotoFile(null);
    } catch (err) {
      console.error('Job application submit failed:', err);
      setErrorMsg('Could not save your application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow={t.nav.apply}
        title={lang === 'am' ? 'ለሥራ ያመልክቱ' : 'Apply for a Job'}
        subtitle={
          lang === 'am'
            ? 'የቤት ውስጥ ወይም የመኖሪያ ጥበቃ ሥራዎች ላይ ለመወዳደር ማመልከቻዎን ይሙሉ። ሲቪና ፎቶዎ በግል ይቀመጣሉ።'
            : 'Apply for domestic staff or residential security openings. Applications, CVs, and photos are stored privately for administrator review only.'
        }
      />

      <section className="py-12 bg-[#F7F8FA]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {!user && authReady && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#0B1D3A]">
                  {lang === 'am' ? 'ለመላክ በGoogle ይግቡ' : 'Sign in to submit your application'}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  {lang === 'am'
                    ? 'ማመልከቻዎን በግል እንዲጠበቅና ሁኔታውን እንዲከታተሉ መግባት ያስፈልጋል።'
                    : 'Signing in ensures only you and authorized Maraki administrators can view your application.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="px-4 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md hover:bg-[#132B52] whitespace-nowrap"
              >
                {t.common.signInGoogle}
              </button>
            </div>
          )}

          {submittedId && (
            <div className="bg-white border border-emerald-200 rounded-xl p-6 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-semibold text-[#0B1D3A]">
                  {lang === 'am' ? 'ማመልከቻዎ ተቀብሏል' : 'Application submitted'}
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  {lang === 'am'
                    ? `ማመልከቻ ቁጥር፡ ${submittedId}። ቡድናችን ገምግሞ በቅርቡ ያገኝዎታል።`
                    : `Reference ID: ${submittedId}. Your application status is set to pending until reviewed by an administrator.`}
                </p>
              </div>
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
                <label htmlFor="app-name" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {lang === 'am' ? 'ሙሉ ስም *' : 'Full name *'}
                </label>
                <input
                  id="app-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>
              <div>
                <label htmlFor="app-phone" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {lang === 'am' ? 'ስልክ ቁጥር *' : 'Phone number *'}
                </label>
                <input
                  id="app-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+251 9XX XXX XXX"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="app-email" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {lang === 'am' ? 'ኢሜይል (አማራጭ)' : 'Email (optional)'}
                </label>
                <input
                  id="app-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>
              <div>
                <label htmlFor="app-address" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {lang === 'am' ? 'አድራሻ (ከተማ / ሰፈር) *' : 'Address (city / neighborhood) *'}
                </label>
                <input
                  id="app-address"
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="app-cat" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {lang === 'am' ? 'የሚፈልጉት የሥራ ዘርፍ *' : 'Desired job category *'}
                </label>
                <select
                  id="app-cat"
                  value={desiredCategory}
                  onChange={(e) => setDesiredCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md maraki-focus"
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.titleEn}>
                      {lang === 'am' ? c.titleAm : c.titleEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="app-avail" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {lang === 'am' ? 'የሥራ ሁኔታ *' : 'Availability *'}
                </label>
                <select
                  id="app-avail"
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

            <div>
              <label htmlFor="app-exp" className="block text-xs font-semibold text-slate-800 mb-1.5">
                {lang === 'am' ? 'የሥራ ልምድ *' : 'Experience summary *'}
              </label>
              <textarea
                id="app-exp"
                rows={3}
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div>
                <label htmlFor="app-skills" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {lang === 'am' ? 'ክህሎቶች *' : 'Skills *'}
                </label>
                <input
                  id="app-skills"
                  type="text"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>
              <div>
                <label htmlFor="app-edu" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {lang === 'am' ? 'ትምህርት ደረጃ *' : 'Education *'}
                </label>
                <input
                  id="app-edu"
                  type="text"
                  value={education}
                  onChange={(e) => setEducation(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>
              <div>
                <label htmlFor="app-lang" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {lang === 'am' ? 'ቋንቋዎች *' : 'Languages *'}
                </label>
                <input
                  id="app-lang"
                  type="text"
                  value={languages}
                  onChange={(e) => setLanguages(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>
            </div>

            {/* File Uploads (validated server-side; stored privately outside static dirs) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              <div className="p-4 border border-dashed border-slate-300 rounded-lg bg-[#F7F8FA]">
                <label htmlFor="app-cv" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {lang === 'am' ? 'ሲቪ ይጫኑ (PDF/DOC, እስከ 5MB)' : 'CV upload (PDF/DOC/DOCX, max 5MB)'}
                </label>
                <input
                  id="app-cv"
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f, 'cv');
                  }}
                  className="text-xs w-full"
                />
                {uploadingCv && <p className="text-xs text-slate-500 mt-1">{t.common.loading}</p>}
                {cvFile && (
                  <p className="text-xs text-emerald-700 mt-1.5 inline-flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5" />
                    {cvFile.fileName}
                  </p>
                )}
              </div>

              <div className="p-4 border border-dashed border-slate-300 rounded-lg bg-[#F7F8FA]">
                <label htmlFor="app-photo" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {lang === 'am' ? 'ፎቶ ይጫኑ (JPG/PNG/WebP, እስከ 3MB)' : 'Profile photo (JPG/PNG/WebP, max 3MB)'}
                </label>
                <input
                  id="app-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f, 'photo');
                  }}
                  className="text-xs w-full"
                />
                {uploadingPhoto && <p className="text-xs text-slate-500 mt-1">{t.common.loading}</p>}
                {photoFile && (
                  <p className="text-xs text-emerald-700 mt-1.5 inline-flex items-center gap-1">
                    <Upload className="w-3.5 h-3.5" />
                    {photoFile.fileName}
                  </p>
                )}
              </div>
            </div>

            <div className="pt-3 flex justify-end">
              <button
                type="submit"
                disabled={submitting || uploadingCv || uploadingPhoto}
                className="px-6 py-3 bg-[#0B1D3A] text-white text-sm font-semibold rounded-md hover:bg-[#132B52] disabled:opacity-60 transition-colors"
              >
                {submitting ? t.common.submitting : lang === 'am' ? 'ማመልከቻ ላክ' : 'Submit application'}
              </button>
            </div>
          </form>

          {myApps.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-base font-semibold text-[#0B1D3A] mb-4">
                {lang === 'am' ? 'የእርስዎ ማመልከቻዎች' : 'Your submitted applications'}
              </h2>
              <div className="divide-y divide-slate-100">
                {myApps.map((app) => (
                  <div key={app.id} className="py-3 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-medium text-[#0B1D3A]">{app.desiredCategory}</p>
                      <p className="text-xs text-slate-500">{app.address}</p>
                    </div>
                    <span className="text-xs font-semibold text-[#9C751D] capitalize">
                      {app.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
