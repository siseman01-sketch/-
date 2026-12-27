import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { submitContactInquiryFirestore } from '../lib/db';
import { inquiryFormSchema } from '../lib/validation';
import type { InquiryType } from '../lib/types';

interface InquiryFormProps {
  defaultType?: InquiryType;
  defaultCategory?: string;
  defaultPreference?: 'maraki_managed' | 'independent' | 'either';
}

export function InquiryForm({
  defaultType = 'contact',
  defaultCategory = '',
  defaultPreference = 'either',
}: InquiryFormProps) {
  const { lang, t, user, account, categories } = useApp();

  const [inquiryType, setInquiryType] = useState<InquiryType>(defaultType);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [serviceCategory, setServiceCategory] = useState(defaultCategory);
  const [employmentPreference, setEmploymentPreference] = useState<
    'maraki_managed' | 'independent' | 'either'
  >(defaultPreference);
  const [location, setLocation] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmation, setConfirmation] = useState<{ ref: string; savedToAccount: boolean } | null>(
    null,
  );

  useEffect(() => {
    if (defaultCategory) setServiceCategory(defaultCategory);
  }, [defaultCategory]);

  useEffect(() => {
    if (account && !fullName) setFullName(account.fullName);
    if (user?.email && !email) setEmail(user.email);
  }, [account, user, fullName, email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFieldErrors({});

    const parsed = inquiryFormSchema.safeParse({
      inquiryType,
      fullName,
      phone,
      email,
      serviceCategory,
      employmentPreference,
      location,
      message,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      setErrorMsg(
        lang === 'am'
          ? 'እባክዎ የተሰጡትን መረጃዎች ያረጋግጡና እንደገና ይሞክሩ።'
          : 'Please review the highlighted fields and try again.',
      );
      return;
    }

    setSubmitting(true);
    try {
      // Server-side validation + reference ticket
      const resp = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...parsed.data, website }),
      });
      const body = await resp.json();
      if (!resp.ok) {
        setErrorMsg(body.error || 'Could not submit inquiry. Please try again.');
        return;
      }

      let savedToAccount = false;
      if (user?.emailVerified) {
        await submitContactInquiryFirestore(parsed.data);
        savedToAccount = true;
      }

      setConfirmation({ ref: body.referenceId, savedToAccount });
      setMessage('');
    } catch (err) {
      console.error('Inquiry submission failed:', err);
      setErrorMsg(
        lang === 'am'
          ? 'ጥያቄዎን መላክ አልተቻለም። እባክዎ የኢንተርኔት ግንኙነትዎን ያረጋግጡ።'
          : 'Could not reach the server. Please check your connection and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8">
        <CheckCircle2 className="w-10 h-10 text-emerald-700 mb-4" />
        <h3 className="text-xl font-semibold text-[#0B1D3A]">
          {lang === 'am' ? 'ጥያቄዎ በተሳካ ሁኔታ ተልኳል' : 'Inquiry received'}
        </h3>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          {lang === 'am'
            ? `የማጣቀሻ ቁጥርዎ፡ ${confirmation.ref}። ${
                confirmation.savedToAccount
                  ? 'ጥያቄዎ በአስተዳዳሪ ዳሽቦርድ ውስጥ በቀጥታ ተመዝግቧል።'
                  : 'ማረጋገጫው ተቀምጧል፤ በቀጥታ በመለያዎ ለመከታተል እባክዎ ይግቡ።'
              }`
            : `Reference ID: ${confirmation.ref}. ${
                confirmation.savedToAccount
                  ? 'Your inquiry has been saved securely to the Maraki admin queue.'
                  : 'Your inquiry passed server validation. Sign in with a verified account to store inquiries directly in the live admin database.'
              }`}
        </p>
        <button
          type="button"
          onClick={() => setConfirmation(null)}
          className="mt-6 px-5 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md hover:bg-[#132B52] transition-colors"
        >
          {lang === 'am' ? 'ሌላ ጥያቄ ላክ' : 'Send another inquiry'}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
    >
      {errorMsg && (
        <div
          className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Honeypot */}
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label htmlFor="inq-type" className="block text-xs font-semibold text-slate-800 mb-1.5">
            {lang === 'am' ? 'የጥያቄ ዓይነት' : 'Inquiry type'}
          </label>
          <select
            id="inq-type"
            value={inquiryType}
            onChange={(e) => setInquiryType(e.target.value as InquiryType)}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md maraki-focus"
          >
            <option value="hire">{lang === 'am' ? 'ሠራተኛ መቅጠር' : 'Hire staff'}</option>
            <option value="service">{lang === 'am' ? 'ስለ አገልግሎት ጥያቄ' : 'Service inquiry'}</option>
            <option value="training">{lang === 'am' ? 'የስልጠና ማዕከል' : 'Training center'}</option>
            <option value="contact">{lang === 'am' ? 'አጠቃላይ መልዕክት' : 'General contact'}</option>
          </select>
        </div>

        <div>
          <label htmlFor="inq-pref" className="block text-xs font-semibold text-slate-800 mb-1.5">
            {lang === 'am' ? 'የቅጥር ምርጫ' : 'Employment preference'}
          </label>
          <select
            id="inq-pref"
            value={employmentPreference}
            onChange={(e) =>
              setEmploymentPreference(e.target.value as 'maraki_managed' | 'independent' | 'either')
            }
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md maraki-focus"
          >
            <option value="maraki_managed">{t.common.managedBadge}</option>
            <option value="independent">{t.common.independentBadge}</option>
            <option value="either">{lang === 'am' ? 'ሁለቱንም እመለከታለሁ' : 'Open to either option'}</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label htmlFor="inq-name" className="block text-xs font-semibold text-slate-800 mb-1.5">
            {lang === 'am' ? 'ሙሉ ስም *' : 'Full name *'}
          </label>
          <input
            id="inq-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
            placeholder={lang === 'am' ? 'ሙሉ ስምዎን ያስገቡ' : 'Enter your full name'}
          />
          {fieldErrors.fullName && (
            <p className="text-xs text-red-700 mt-1">{fieldErrors.fullName}</p>
          )}
        </div>

        <div>
          <label htmlFor="inq-phone" className="block text-xs font-semibold text-slate-800 mb-1.5">
            {lang === 'am' ? 'ስልክ ቁጥር *' : 'Phone number *'}
          </label>
          <input
            id="inq-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
            placeholder="+251 9XX XXX XXX"
          />
          {fieldErrors.phone && (
            <p className="text-xs text-red-700 mt-1">{fieldErrors.phone}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label htmlFor="inq-email" className="block text-xs font-semibold text-slate-800 mb-1.5">
            {lang === 'am' ? 'ኢሜይል (አማራጭ)' : 'Email (optional)'}
          </label>
          <input
            id="inq-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
            placeholder="name@example.com"
          />
          {fieldErrors.email && (
            <p className="text-xs text-red-700 mt-1">{fieldErrors.email}</p>
          )}
        </div>

        <div>
          <label htmlFor="inq-category" className="block text-xs font-semibold text-slate-800 mb-1.5">
            {lang === 'am' ? 'የአገልግሎት ዓይነት' : 'Service category'}
          </label>
          <select
            id="inq-category"
            value={serviceCategory}
            onChange={(e) => setServiceCategory(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md maraki-focus"
          >
            <option value="">{lang === 'am' ? 'ይምረጡ...' : 'Select a category...'}</option>
            {categories.map((cat) => (
              <option key={cat.slug} value={cat.titleEn}>
                {lang === 'am' ? cat.titleAm : cat.titleEn}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="inq-location" className="block text-xs font-semibold text-slate-800 mb-1.5">
          {lang === 'am' ? 'ከተማ / ክፍለ ከተማ' : 'City / sub-city'}
        </label>
        <input
          id="inq-location"
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
          placeholder={lang === 'am' ? 'ለምሳሌ፡ ቦሌ፣ አዲስ አበባ' : 'e.g., Bole, Addis Ababa'}
        />
      </div>

      <div>
        <label htmlFor="inq-message" className="block text-xs font-semibold text-slate-800 mb-1.5">
          {lang === 'am' ? 'ዝርዝር መልዕክት *' : 'Message / requirements *'}
        </label>
        <textarea
          id="inq-message"
          rows={4}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus resize-y"
          placeholder={
            lang === 'am'
              ? 'የሥራ ሰዓት፣ ቋንቋ እና የሚፈልጉትን ድጋፍ ይግለጹ...'
              : 'Share preferred schedule (full-time, live-in, shift), languages, and household requirements...'
          }
        />
        {fieldErrors.message && (
          <p className="text-xs text-red-700 mt-1">{fieldErrors.message}</p>
        )}
      </div>

      <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {user?.emailVerified
            ? lang === 'am'
              ? 'መልዕክትዎ በቀጥታ በአስተዳዳሪ ዳሽቦርድ ውስጥ ይቀመጣል።'
              : 'Signed in: this inquiry will also be stored directly in Firestore.'
            : lang === 'am'
              ? 'ለቀጥታ መለያ ክትትል ከፈለጉ አስቀድመው ይግቡ።'
              : 'Guest submissions are validated by the server; sign in to save inquiries to the admin database.'}
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-3 bg-[#0B1D3A] text-white text-sm font-semibold rounded-md hover:bg-[#132B52] disabled:opacity-60 transition-colors whitespace-nowrap maraki-focus"
        >
          {submitting ? t.common.submitting : t.common.submit}
        </button>
      </div>
    </form>
  );
}
