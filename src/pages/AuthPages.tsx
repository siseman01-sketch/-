import { useState } from 'react';
import { AlertCircle, CheckCircle2, Shield } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  loginWithEmail,
  registerWithEmail,
  signInWithGoogle,
  updateFirebaseDisplayName,
} from '../lib/firebase';
import { upsertUserAccount } from '../lib/db';
import { loginSchema, registerSchema } from '../lib/validation';
import { PageHeader } from '../components/PageHeader';

function formatAuthError(err: unknown, lang: 'en' | 'am'): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/operation-not-allowed') || msg.includes('configuration-not-found')) {
    return lang === 'am'
      ? 'የኢሜይል/ይለፍ ቃል መግቢያ በFirebase Console ውስጥ ገና አልበራም። እባክዎ በGoogle ይቀጥሉ።'
      : 'Email/password sign-in is not enabled yet in Firebase Console. Please use Google Sign-In above, or enable Email/Password under Authentication → Sign-in method.';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return lang === 'am'
      ? 'ኢሜይል ወይም የይለፍ ቃል ትክክል አይደለም።'
      : 'Invalid email or password.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return lang === 'am'
      ? 'ይህ ኢሜይል አስቀድሞ ተመዝግቧል። እባክዎ ይግቡ።'
      : 'This email is already registered. Please log in instead.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return lang === 'am' ? 'መግቢያው ተቋርጧል።' : 'Sign-in window was closed.';
  }
  return lang === 'am'
    ? 'መግባት አልተቻለም። እባክዎ እንደገና ይሞክሩ።'
    : 'Authentication failed. Please try again.';
}

export function LoginPage() {
  const { lang, t, navigate, user, isAdmin, refreshAccount } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (user) {
    return (
      <div>
        <PageHeader
          eyebrow={t.nav.login}
          title={lang === 'am' ? 'እንኳን በደህና መጡ' : 'You are signed in'}
          subtitle={user.email || ''}
        />
        <section className="py-14 bg-[#F7F8FA]">
          <div className="max-w-lg mx-auto px-4 bg-white border border-slate-200 rounded-xl p-8 space-y-4">
            <CheckCircle2 className="w-8 h-8 text-emerald-700" />
            <p className="text-sm text-slate-700">
              {lang === 'am' ? 'የሚፈልጉትን ገጽ ይምረጡ።' : 'Choose where you would like to go next.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/employer-dashboard')}
                className="px-4 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md"
              >
                {lang === 'am' ? 'የአሠሪ ዳሽቦርድ' : 'Employer Dashboard'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/worker-dashboard')}
                className="px-4 py-2.5 border border-[#0B1D3A] text-[#0B1D3A] text-xs font-semibold rounded-md"
              >
                {lang === 'am' ? 'የሠራተኛ ዳሽቦርድ' : 'Worker Dashboard'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/worker-profile')}
                className="px-4 py-2.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-md"
              >
                {t.nav.workerProfile}
              </button>
              <button
                type="button"
                onClick={() => navigate('/apply')}
                className="px-4 py-2.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-md"
              >
                {t.nav.apply}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => navigate('/admin')}
                  className="px-4 py-2.5 bg-[#C49A3A] text-[#071326] text-xs font-semibold rounded-md"
                >
                  {t.nav.admin}
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    );
  }

  const handleGoogle = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await signInWithGoogle();
      await refreshAccount();
      navigate('/');
    } catch (err) {
      setErrorMsg(formatAuthError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message || 'Check your credentials.');
      return;
    }
    setBusy(true);
    try {
      await loginWithEmail(parsed.data.email, parsed.data.password);
      await refreshAccount();
      navigate('/');
    } catch (err) {
      setErrorMsg(formatAuthError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow={t.nav.login}
        title={lang === 'am' ? 'ወደ ማራኪ መለያዎ ይግቡ' : 'Sign in to Maraki'}
        subtitle={
          lang === 'am'
            ? 'የሠራተኛ መገለጫዎን፣ የሥራ ማመልከቻዎን ወይም የአሠሪ ጥያቄዎችዎን ለማስተዳደር ይግቡ።'
            : 'Access your worker profile, job application status, or employer inquiries securely.'
        }
      />

      <section className="py-14 bg-[#F7F8FA]">
        <div className="max-w-md mx-auto px-4">
          <div className="bg-white border border-slate-200 rounded-xl p-7 sm:p-8 space-y-6">
            {errorMsg && (
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="w-full py-3 px-4 border border-[#0B1D3A] bg-[#0B1D3A] text-white hover:bg-[#132B52] text-sm font-semibold rounded-md transition-colors flex items-center justify-center gap-2 disabled:opacity-60 maraki-focus"
            >
              <Shield className="w-4 h-4 text-[#D9B45B]" />
              <span>{t.common.signInGoogle}</span>
            </button>

            <div className="relative text-center">
              <div className="border-t border-slate-200" />
              <span className="bg-white px-3 text-xs text-slate-500 relative -top-2.5">
                {lang === 'am' ? 'ወይም በኢሜይል' : 'or with email'}
              </span>
            </div>

            <form onSubmit={handleEmailLogin} className="space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-slate-800 mb-1">
                  {lang === 'am' ? 'ኢሜይል' : 'Email'}
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-800 mb-1">
                  {lang === 'am' ? 'የይለፍ ቃል' : 'Password'}
                </label>
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 border border-[#0B1D3A] text-[#0B1D3A] hover:bg-slate-50 text-sm font-semibold rounded-md transition-colors disabled:opacity-60"
              >
                {busy ? t.common.loading : t.nav.login}
              </button>
            </form>

            <p className="text-xs text-center text-slate-600">
              {lang === 'am' ? 'መለያ የለዎትም? ' : "Don't have an account? "}
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="font-semibold text-[#0B1D3A] underline underline-offset-2"
              >
                {t.nav.register}
              </button>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

export function RegisterPage() {
  const { lang, t, navigate, refreshAccount } = useApp();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'employer' | 'worker'>('employer');
  const [location, setLocation] = useState('Addis Ababa');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGoogleRegister = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      const cred = await signInWithGoogle();
      if (cred.user.emailVerified && cred.user.email) {
        await upsertUserAccount({
          uid: cred.user.uid,
          fullName: fullName.trim() || cred.user.displayName || cred.user.email.split('@')[0],
          email: cred.user.email,
          phone: phone.trim(),
          location: location.trim(),
          role,
        });
      }
      await refreshAccount();
      navigate(role === 'worker' ? '/worker-profile' : '/');
    } catch (err) {
      setErrorMsg(formatAuthError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const parsed = registerSchema.safeParse({ fullName, phone, email, password, role, location });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message || 'Please check your registration details.');
      return;
    }
    setBusy(true);
    try {
      const cred = await registerWithEmail(parsed.data.email, parsed.data.password);
      await updateFirebaseDisplayName(parsed.data.fullName);
      await refreshAccount();
      setErrorMsg(
        lang === 'am'
          ? 'መለያዎ ተፈጥሯል። የደህንነት ሕጎችን ለማክበር እባክዎ ኢሜይልዎን ያረጋግጡ ወይም በGoogle ይግቡ።'
          : `Account created for ${cred.user.email}. Please verify your email or sign in with Google to write protected profile records.`,
      );
    } catch (err) {
      setErrorMsg(formatAuthError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow={t.nav.register}
        title={lang === 'am' ? 'የማራኪ መለያ ይፍጠሩ' : 'Create a Maraki Account'}
        subtitle={
          lang === 'am'
            ? 'እንደ አሠሪ ወይም እንደ ሠራተኛ ይመዝገቡ። የአስተዳዳሪ ሚና በባለቤቱ ብቻ ይሰጣል።'
            : 'Register as an Employer or Worker. Administrator access is provisioned securely and cannot be self-selected.'
        }
      />

      <section className="py-14 bg-[#F7F8FA]">
        <div className="max-w-lg mx-auto px-4">
          <div className="bg-white border border-slate-200 rounded-xl p-7 sm:p-8 space-y-6">
            {errorMsg && (
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <span className="block text-xs font-semibold text-slate-800 mb-2">
                {lang === 'am' ? 'የመለያ ዓይነት' : 'I am registering as'}
              </span>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setRole('employer')}
                  className={`py-2 text-xs font-semibold rounded transition-colors ${
                    role === 'employer' ? 'bg-white text-[#0B1D3A] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {lang === 'am' ? 'አሠሪ (Employer)' : 'Employer'}
                </button>
                <button
                  type="button"
                  onClick={() => setRole('worker')}
                  className={`py-2 text-xs font-semibold rounded transition-colors ${
                    role === 'worker' ? 'bg-white text-[#0B1D3A] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {lang === 'am' ? 'ሠራተኛ (Worker)' : 'Worker'}
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleRegister}
              className="w-full py-3 px-4 bg-[#0B1D3A] text-white hover:bg-[#132B52] text-sm font-semibold rounded-md transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Shield className="w-4 h-4 text-[#D9B45B]" />
              <span>{t.common.signInGoogle}</span>
            </button>

            <div className="relative text-center">
              <div className="border-t border-slate-200" />
              <span className="bg-white px-3 text-xs text-slate-500 relative -top-2.5">
                {lang === 'am' ? 'ወይም በኢሜይል ይመዝገቡ' : 'or register with email'}
              </span>
            </div>

            <form onSubmit={handleEmailRegister} className="space-y-4" noValidate>
              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-800 mb-1">
                  {lang === 'am' ? 'ሙሉ ስም *' : 'Full name *'}
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-800 mb-1">
                    {lang === 'am' ? 'ስልክ ቁጥር *' : 'Phone number *'}
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+251 9XX XXX XXX"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                  />
                </div>
                <div>
                  <label htmlFor="reg-loc" className="block text-xs font-semibold text-slate-800 mb-1">
                    {lang === 'am' ? 'ከተማ / አካባቢ *' : 'Location *'}
                  </label>
                  <input
                    id="reg-loc"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-800 mb-1">
                  {lang === 'am' ? 'ኢሜይል *' : 'Email *'}
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-800 mb-1">
                  {lang === 'am' ? 'የይለፍ ቃል (ቢያንስ 8 ፊደላት) *' : 'Password (min 8 chars) *'}
                </label>
                <input
                  id="reg-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 border border-[#0B1D3A] text-[#0B1D3A] hover:bg-slate-50 text-sm font-semibold rounded-md transition-colors disabled:opacity-60"
              >
                {busy ? t.common.loading : t.nav.register}
              </button>
            </form>

            <p className="text-xs text-center text-slate-600">
              {lang === 'am' ? 'ቀድሞ መለያ አለዎት? ' : 'Already have an account? '}
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="font-semibold text-[#0B1D3A] underline underline-offset-2"
              >
                {t.nav.login}
              </button>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
