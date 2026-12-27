import { useState } from 'react';
import { Menu, X, User as UserIcon, LogOut, Globe, Phone, MessageSquare } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { logOut } from '../lib/firebase';
import { PLACEHOLDER_CONTACT } from '../lib/constants';
import type { AppRoute } from '../lib/types';
import { MarakiLogo } from './MarakiLogo';
import { ConnectionBanner } from './phase4/ConnectionBanner';

export function Layout({ children }: { children: React.ReactNode }) {
  const { route, navigate, lang, setLang, t, user, isAdmin } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const primaryNav: Array<{ to: AppRoute; label: string }> = [
    { to: '/domestic-services', label: t.nav.services },
    { to: '/find-worker', label: t.nav.findWorker },
    { to: '/apply', label: t.nav.apply },
    { to: '/pricing', label: t.nav.pricing },
    { to: '/contact', label: t.nav.contact },
  ];

  const handleNav = (to: AppRoute) => {
    setMobileOpen(false);
    navigate(to);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#0F172A]">
      {/* Clean Single-Row Top Bar (<= 64px height for mobile 15% sticky cap) */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Mark (single clean line) */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 maraki-focus rounded-md"
            aria-label={t.brandFull}
          >
            <MarakiLogo size={32} variant="dark" />
            <span className="text-lg font-bold tracking-[0.08em] text-[#0B1D3A]">
              {t.brand}
            </span>
          </a>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6 lg:gap-7" aria-label="Primary">
            {primaryNav.map((item) => {
              const active =
                route === item.to ||
                (item.to === '/domestic-services' && route === '/security-services');
              return (
                <a
                  key={item.to}
                  href={item.to}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav(item.to);
                  }}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors border-b-2 py-1 maraki-focus ${
                    active
                      ? 'text-[#0B1D3A] border-[#C49A3A]'
                      : 'text-slate-600 border-transparent hover:text-[#0B1D3A] hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Language Switcher + Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="flex items-center border border-slate-200 rounded-md p-0.5 bg-slate-50"
              role="group"
              aria-label="Language switcher"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors maraki-focus ${
                  lang === 'en'
                    ? 'bg-[#0B1D3A] text-white'
                    : 'text-slate-600 hover:text-[#0B1D3A]'
                }`}
                aria-pressed={lang === 'en'}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('am')}
                className={`px-2 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors maraki-focus ${
                  lang === 'am'
                    ? 'bg-[#0B1D3A] text-white'
                    : 'text-slate-600 hover:text-[#0B1D3A]'
                }`}
                aria-pressed={lang === 'am'}
              >
                አማ
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleNav('/hire-staff')}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-[#0B1D3A] hover:bg-[#132B52] rounded-md transition-colors whitespace-nowrap shrink-0 maraki-focus"
            >
              {t.nav.hireStaff}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md text-[#0B1D3A] hover:bg-slate-100 maraki-focus"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      <ConnectionBanner />

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-x-0 top-16 bottom-0 z-30 bg-white overflow-y-auto border-t border-slate-200 px-5 py-6"
          role="dialog"
          aria-label="Mobile navigation"
        >
          <div className="space-y-1">
            {[
              { to: '/' as AppRoute, label: lang === 'am' ? 'መነሻ' : 'Home' },
              { to: '/about' as AppRoute, label: t.nav.about },
              { to: '/domestic-services' as AppRoute, label: t.nav.domestic },
              { to: '/security-services' as AppRoute, label: t.nav.security },
              { to: '/find-worker' as AppRoute, label: t.nav.findWorker },
              { to: '/hire-staff' as AppRoute, label: t.nav.hireStaff },
              { to: '/apply' as AppRoute, label: t.nav.apply },
              { to: '/training-center' as AppRoute, label: t.nav.training },
              { to: '/pricing' as AppRoute, label: t.nav.pricing },
              { to: '/how-it-works' as AppRoute, label: t.nav.howItWorks },
              { to: '/faq' as AppRoute, label: t.nav.faq },
              { to: '/contact' as AppRoute, label: t.nav.contact },
              { to: '/employer-dashboard' as AppRoute, label: lang === 'am' ? 'የአሠሪ ዳሽቦርድ' : 'Employer Dashboard' },
              { to: '/worker-dashboard' as AppRoute, label: lang === 'am' ? 'የሠራተኛ ዳሽቦርድ' : 'Worker Dashboard' },
              { to: '/worker-profile' as AppRoute, label: t.nav.workerProfile },
              ...(isAdmin ? [{ to: '/admin' as AppRoute, label: t.nav.admin }] : []),
            ].map((item) => (
              <a
                key={item.to}
                href={item.to}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.to);
                }}
                className={`block py-3 px-3 text-base font-medium rounded-md border-b border-slate-100 ${
                  route === item.to
                    ? 'text-[#0B1D3A] bg-slate-50 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="mt-6 pt-6 border-t border-slate-200 flex flex-col gap-3">
            {user ? (
              <>
                <div className="flex items-center gap-2 text-sm text-slate-600 px-2">
                  <UserIcon className="w-4 h-4 text-[#C49A3A]" />
                  <span className="truncate">{user.email}</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await logOut();
                    setMobileOpen(false);
                    navigate('/');
                  }}
                  className="w-full py-3 px-4 border border-slate-300 rounded-md text-sm font-medium text-[#0B1D3A] flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  {t.nav.signOut}
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleNav('/login')}
                  className="py-3 px-4 border border-[#0B1D3A] rounded-md text-sm font-semibold text-[#0B1D3A]"
                >
                  {t.nav.login}
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('/register')}
                  className="py-3 px-4 bg-[#0B1D3A] text-white rounded-md text-sm font-semibold"
                >
                  {t.nav.register}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Quiet Editorial Footer with Complete Navigation to All 16+ Pages */}
      <footer className="bg-[#0B1D3A] text-white mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-white/15">
            <div className="lg:col-span-4">
              <div className="flex items-center gap-3 mb-4">
                <MarakiLogo size={36} variant="light" />
                <div>
                  <p className="text-lg font-bold tracking-[0.08em] text-white">{t.brand}</p>
                  <p className="text-xs text-white/70">{t.brandFull}</p>
                </div>
              </div>
              <p className="text-sm text-white/75 leading-relaxed max-w-sm mb-5">
                {t.footer.tagline}
              </p>
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'am' : 'en')}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#D9B45B] hover:text-white transition-colors maraki-focus rounded"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'አማርኛ ይመልከቱ (Switch to Amharic)' : 'Switch to English'}</span>
              </button>
            </div>

            <div className="lg:col-span-2">
              <h3 className="text-sm font-semibold text-[#D9B45B] mb-4">{t.footer.colServices}</h3>
              <ul className="space-y-2.5 text-sm text-white/75">
                {[
                  { to: '/domestic-services' as AppRoute, label: t.nav.domestic },
                  { to: '/security-services' as AppRoute, label: t.nav.security },
                  { to: '/find-worker' as AppRoute, label: t.nav.findWorker },
                  { to: '/hire-staff' as AppRoute, label: t.nav.hireStaff },
                  { to: '/training-center' as AppRoute, label: t.nav.training },
                ].map((link) => (
                  <li key={link.to}>
                    <a
                      href={link.to}
                      onClick={(e) => {
                        e.preventDefault();
                        handleNav(link.to);
                      }}
                      className="hover:text-white transition-colors"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-2">
              <h3 className="text-sm font-semibold text-[#D9B45B] mb-4">{t.footer.colCompany}</h3>
              <ul className="space-y-2.5 text-sm text-white/75">
                {[
                  { to: '/about' as AppRoute, label: t.nav.about },
                  { to: '/how-it-works' as AppRoute, label: t.nav.howItWorks },
                  { to: '/pricing' as AppRoute, label: t.nav.pricing },
                  { to: '/faq' as AppRoute, label: t.nav.faq },
                  { to: '/apply' as AppRoute, label: t.nav.apply },
                ].map((link) => (
                  <li key={link.to}>
                    <a
                      href={link.to}
                      onClick={(e) => {
                        e.preventDefault();
                        handleNav(link.to);
                      }}
                      className="hover:text-white transition-colors"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-2">
              <h3 className="text-sm font-semibold text-[#D9B45B] mb-4">{t.footer.colLegal}</h3>
              <ul className="space-y-2.5 text-sm text-white/75">
                {[
                  { to: '/privacy' as AppRoute, label: t.nav.privacy },
                  { to: '/terms' as AppRoute, label: t.nav.terms },
                  { to: '/employer-dashboard' as AppRoute, label: lang === 'am' ? 'የአሠሪ ዳሽቦርድ' : 'Employer Dashboard' },
                  { to: '/worker-dashboard' as AppRoute, label: lang === 'am' ? 'የሠራተኛ ዳሽቦርድ' : 'Worker Dashboard' },
                  { to: '/worker-profile' as AppRoute, label: t.nav.workerProfile },
                  ...(user
                    ? [{ to: '/admin' as AppRoute, label: t.nav.admin }]
                    : [
                        { to: '/login' as AppRoute, label: t.nav.login },
                        { to: '/register' as AppRoute, label: t.nav.register },
                      ]),
                ].map((link) => (
                  <li key={link.to}>
                    <a
                      href={link.to}
                      onClick={(e) => {
                        e.preventDefault();
                        handleNav(link.to);
                      }}
                      className="hover:text-white transition-colors"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
                {user && (
                  <li>
                    <button
                      type="button"
                      onClick={async () => {
                        await logOut();
                        navigate('/');
                      }}
                      className="text-white/75 hover:text-white transition-colors"
                    >
                      {t.nav.signOut}
                    </button>
                  </li>
                )}
              </ul>
            </div>

            <div className="lg:col-span-2">
              <h3 className="text-sm font-semibold text-[#D9B45B] mb-4">{t.footer.colContact}</h3>
              <div className="space-y-2.5 text-sm text-white/75">
                <p className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#C49A3A] shrink-0" />
                  <span className="truncate">{PLACEHOLDER_CONTACT.phoneDisplay}</span>
                </p>
                <p className="flex items-center gap-2">
                  <MessageSquare className="w-3.5 h-3.5 text-[#C49A3A] shrink-0" />
                  <span className="truncate">{PLACEHOLDER_CONTACT.whatsappLabel}</span>
                </p>
                <p className="text-xs text-white/60 leading-relaxed">
                  {lang === 'am' ? PLACEHOLDER_CONTACT.addressAm : PLACEHOLDER_CONTACT.addressEn}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/60">
            <p>{t.footer.copyright}</p>
            <p>{t.footer.phaseNotice}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
