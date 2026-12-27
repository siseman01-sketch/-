import { ArrowRight, ShieldCheck, Lock, Globe, Users, Phone, MessageSquare, Mail } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { BRAND_IMAGES, PLACEHOLDER_CONTACT } from '../lib/constants';
import { SafeImage } from '../components/SafeImage';
import { WorkerCard } from '../components/WorkerCard';

export function HomePage() {
  const { navigate, lang, t, categories, publicWorkers, isUsingDemoWorkers, siteContent } = useApp();

  const domesticCats = categories.filter((c) => c.group === 'domestic' && c.active);
  const securityCats = categories.filter((c) => c.group === 'security' && c.active);
  const featuredWorkers = publicWorkers.slice(0, 4);

  const announcement = siteContent['home_announcement'];
  const announcementText = announcement
    ? lang === 'am'
      ? announcement.valueAm
      : announcement.valueEn
    : '';

  return (
    <div>
      {announcementText && (
        <div className="bg-[#132B52] text-white/90 text-xs py-2.5 px-4 text-center">
          <span>{announcementText}</span>
        </div>
      )}

      {/* 1. HERO — Dominant full-bleed Ethiopian residential photograph with measured scrim */}
      <section className="relative bg-[#0B1D3A] text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#D9B45B] tracking-wide mb-4">
                {t.hero.eyebrow}
              </p>
              <h1
                className={`text-[clamp(2.15rem,3.8vw,3.5rem)] font-bold tracking-tight text-white ${
                  lang === 'am' ? 'leading-[1.24]' : 'leading-[1.12]'
                }`}
              >
                {t.hero.headline}
              </h1>
              <p className="mt-5 text-base sm:text-lg text-white/80 leading-relaxed max-w-xl">
                {t.hero.subheadline}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => navigate('/hire-staff')}
                  className="px-6 py-3.5 bg-[#C49A3A] hover:bg-[#D9B45B] text-[#071326] text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-2 maraki-focus whitespace-nowrap"
                >
                  <span>{t.hero.ctaHire}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/apply')}
                  className="px-6 py-3.5 bg-transparent border border-white/40 hover:border-white hover:bg-white/10 text-white text-sm font-semibold rounded-md transition-colors whitespace-nowrap maraki-focus"
                >
                  {t.hero.ctaApply}
                </button>
              </div>

              <button
                type="button"
                onClick={() => navigate('/find-worker')}
                className="mt-5 w-fit text-xs font-medium text-white/75 hover:text-[#D9B45B] underline underline-offset-4 transition-colors maraki-focus rounded"
              >
                {t.hero.ctaExplore}
              </button>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] sm:min-h-[380px] lg:min-h-[460px] rounded-xl overflow-hidden border border-white/10">
                <SafeImage
                  src={BRAND_IMAGES.heroHome}
                  alt={
                    lang === 'am'
                      ? 'በአዲስ አበባ የሚገኝ ዘመናዊ የኢትዮጵያዊ ቤተሰብ መኖሪያ ቤት'
                      : 'Modern Ethiopian family residence in Addis Ababa at golden hour'
                  }
                  fallbackTitle="Maraki Domestic & Security"
                  eager
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. HYBRID BUSINESS MODEL — Explicit separation between managed & independent */}
      <section className="py-16 sm:py-20 bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1D3A] tracking-tight">
              {t.model.title}
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">{t.model.subtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="p-8 rounded-xl bg-[#F7F8FA] border border-slate-200 flex flex-col">
              <p className="text-xs font-semibold text-[#0B1D3A] mb-2">
                01. {t.model.managedLabel}
              </p>
              <h3 className="text-xl font-semibold text-[#0B1D3A] mb-3">{t.model.managedTitle}</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">{t.model.managedDesc}</p>
              <ul className="space-y-2.5 text-sm text-slate-700 mb-8 flex-1">
                {t.model.managedPoints.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#0B1D3A] mt-0.5 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => navigate('/hire-staff')}
                className="w-fit text-sm font-semibold text-[#0B1D3A] inline-flex items-center gap-1.5 hover:text-[#9C751D] transition-colors maraki-focus rounded"
              >
                <span>{t.nav.hireStaff}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="p-8 rounded-xl bg-white border border-slate-200 flex flex-col">
              <p className="text-xs font-semibold text-[#9C751D] mb-2">
                02. {t.model.independentLabel}
              </p>
              <h3 className="text-xl font-semibold text-[#0B1D3A] mb-3">
                {t.model.independentTitle}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                {t.model.independentDesc}
              </p>
              <ul className="space-y-2.5 text-sm text-slate-700 mb-8 flex-1">
                {t.model.independentPoints.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <Users className="w-4 h-4 text-[#9C751D] mt-0.5 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => navigate('/find-worker')}
                className="w-fit text-sm font-semibold text-[#9C751D] inline-flex items-center gap-1.5 hover:text-[#0B1D3A] transition-colors maraki-focus rounded"
              >
                <span>{t.nav.findWorker}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. DOMESTIC & SECURITY SERVICES — Editorial Asymmetric Split */}
      <section className="py-16 sm:py-20 bg-[#F7F8FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          {/* Domestic Services Block */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 rounded-xl overflow-hidden bg-[#0B1D3A] aspect-[4/3] lg:aspect-auto">
              <SafeImage
                src={BRAND_IMAGES.domesticCare}
                alt={lang === 'am' ? 'ኢትዮጵያዊት የቤት አስተዳዳሪ ባለሙያ' : 'Professional Ethiopian housekeeper'}
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="lg:col-span-7 flex flex-col justify-center">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1D3A] tracking-tight">
                {t.home.domesticTitle}
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed max-w-2xl">
                {t.home.domesticSubtitle}
              </p>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-5">
                {domesticCats.slice(0, 9).map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => navigate('/hire-staff', { prefillCategory: cat.titleEn })}
                    className="text-left group pb-3 border-b border-slate-200 hover:border-[#C49A3A] transition-colors maraki-focus rounded-sm"
                  >
                    <p className="text-sm font-semibold text-[#0B1D3A] group-hover:text-[#9C751D] transition-colors">
                      {lang === 'am' ? cat.titleAm : cat.titleEn}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                      {lang === 'am' ? cat.descriptionAm : cat.descriptionEn}
                    </p>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => navigate('/domestic-services')}
                className="mt-7 w-fit text-sm font-semibold text-[#0B1D3A] inline-flex items-center gap-1.5 hover:text-[#9C751D] transition-colors maraki-focus rounded"
              >
                <span>{t.home.viewAllDomestic}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Residential Security Block */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch pt-8 border-t border-slate-200">
            <div className="lg:col-span-7 flex flex-col justify-center order-2 lg:order-1">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1D3A] tracking-tight">
                {t.home.securityTitle}
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed max-w-2xl">
                {t.home.securitySubtitle}
              </p>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
                {securityCats.slice(0, 4).map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => navigate('/hire-staff', { prefillCategory: cat.titleEn })}
                    className="text-left group pb-4 border-b border-slate-200 hover:border-[#C49A3A] transition-colors maraki-focus rounded-sm"
                  >
                    <p className="text-sm font-semibold text-[#0B1D3A] group-hover:text-[#9C751D] transition-colors">
                      {lang === 'am' ? cat.titleAm : cat.titleEn}
                    </p>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {lang === 'am' ? cat.descriptionAm : cat.descriptionEn}
                    </p>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => navigate('/security-services')}
                className="mt-7 w-fit text-sm font-semibold text-[#0B1D3A] inline-flex items-center gap-1.5 hover:text-[#9C751D] transition-colors maraki-focus rounded"
              >
                <span>{t.home.viewAllSecurity}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <div className="lg:col-span-5 rounded-xl overflow-hidden bg-[#0B1D3A] aspect-[4/3] lg:aspect-auto order-1 lg:order-2">
              <SafeImage
                src={BRAND_IMAGES.residentialSecurity}
                alt={lang === 'am' ? 'የመኖሪያ ቤት የደህንነት ባለሙያ' : 'Ethiopian residential security officer'}
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4. FEATURED WORKER PREVIEW — Explicitly labelled demo profiles */}
      <section className="py-16 sm:py-20 bg-white border-y border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1D3A] tracking-tight">
                {t.home.featuredTitle}
              </h2>
              <p className="mt-2.5 text-base text-slate-600 leading-relaxed">
                {t.home.featuredSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/find-worker')}
              className="w-fit px-5 py-2.5 border border-[#0B1D3A] text-[#0B1D3A] hover:bg-[#0B1D3A] hover:text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap maraki-focus"
            >
              {t.nav.findWorker}
            </button>
          </div>

          {isUsingDemoWorkers && (
            <p className="text-xs text-slate-600 mb-8 pb-4 border-b border-slate-200">
              {t.home.demoBanner}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredWorkers.map((worker) => (
              <WorkerCard
                key={worker.id}
                worker={worker}
                onInquire={(w) => navigate('/hire-staff', { prefillCategory: w.profession })}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 5. WHY CHOOSE MARAKI & HOW IT WORKS */}
      <section className="py-16 sm:py-20 bg-[#F7F8FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1D3A] tracking-tight mb-10">
              {t.home.whyTitle}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {t.home.whyItems.map((item) => (
                <div key={item.num} className="pt-5 border-t border-slate-300">
                  <p className="text-xs font-semibold text-[#9C751D] tabular-nums mb-2">
                    {item.num}.
                  </p>
                  <h3 className="text-base font-semibold text-[#0B1D3A] mb-2">{item.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-12 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1D3A] tracking-tight">
                {t.home.howTitle}
              </h2>
              <button
                type="button"
                onClick={() => navigate('/how-it-works')}
                className="text-sm font-semibold text-[#0B1D3A] inline-flex items-center gap-1.5 hover:text-[#9C751D] transition-colors"
              >
                <span>{t.nav.howItWorks}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {t.home.howSteps.map((step) => (
                <div key={step.num} className="bg-white border border-slate-200 rounded-xl p-6">
                  <span className="text-xs font-semibold text-[#9C751D] tabular-nums">
                    {step.num}
                  </span>
                  <h3 className="text-base font-semibold text-[#0B1D3A] mt-2 mb-2">{step.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. TRUST, VERIFICATION & TRAINING STRIP */}
      <section className="py-16 sm:py-20 bg-[#0B1D3A] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {t.home.trustTitle}
              </h2>
              <p className="mt-4 text-base text-white/80 leading-relaxed">{t.home.trustDesc}</p>
              <ul className="mt-6 space-y-3 text-sm text-white/85">
                {t.home.trustBullets.map((b, i) => (
                  <li key={b} className="flex items-start gap-3">
                    {i === 0 ? (
                      <Lock className="w-4 h-4 text-[#D9B45B] mt-0.5 shrink-0" />
                    ) : i === 1 ? (
                      <ShieldCheck className="w-4 h-4 text-[#D9B45B] mt-0.5 shrink-0" />
                    ) : (
                      <Globe className="w-4 h-4 text-[#D9B45B] mt-0.5 shrink-0" />
                    )}
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => navigate('/training-center')}
                className="mt-8 w-fit px-5 py-2.5 border border-[#D9B45B] text-[#D9B45B] hover:bg-[#D9B45B] hover:text-[#071326] text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-2 maraki-focus"
              >
                <span>{t.nav.training}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="lg:col-span-6 rounded-xl overflow-hidden border border-white/10 min-h-[260px]">
              <SafeImage
                src={BRAND_IMAGES.trainingAcademy}
                alt={lang === 'am' ? 'የማራኪ የስልጠና ማዕከል' : 'Maraki domestic and hospitality training session'}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 7. TESTIMONIALS (Honest Empty State) & CONTACT PLACEHOLDERS */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5">
            <h2 className="text-2xl font-bold text-[#0B1D3A] tracking-tight">
              {t.home.testimonialsTitle}
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              {t.home.testimonialsNote}
            </p>
            <div className="mt-6 p-6 rounded-xl bg-[#F7F8FA] border border-dashed border-slate-300">
              <p className="text-sm font-medium text-slate-700">
                {lang === 'am'
                  ? 'የደንበኞች ምስክርነቶች ከመጀመሪያዎቹ የተረጋገጡ አገልግሎቶች በኋላ እዚህ ይታተማሉ።'
                  : 'Verified client reviews will appear here once Phase 1 placements are complete.'}
              </p>
              <p className="text-xs text-slate-500 mt-1.5">
                {lang === 'am'
                  ? 'ምንም የተፈጠረ ወይም የውሸት አስተያየት አንጠቀምም።'
                  : 'Zero synthetic star ratings or invented customer quotes.'}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 lg:pl-8 lg:border-l lg:border-slate-200">
            <h2 className="text-2xl font-bold text-[#0B1D3A] tracking-tight">
              {t.home.contactTitle}
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              {t.home.contactSubtitle}
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/contact');
                }}
                className="flex items-center gap-3 p-4 rounded-lg border border-slate-200 hover:border-[#0B1D3A] transition-colors maraki-focus"
              >
                <Phone className="w-5 h-5 text-[#0B1D3A] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-500">
                    {lang === 'am' ? 'ስልክ' : 'Phone'}
                  </p>
                  <p className="text-sm font-medium text-[#0B1D3A] truncate">
                    {PLACEHOLDER_CONTACT.phoneDisplay}
                  </p>
                </div>
              </a>

              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/contact');
                }}
                className="flex items-center gap-3 p-4 rounded-lg border border-slate-200 hover:border-[#0B1D3A] transition-colors maraki-focus"
              >
                <MessageSquare className="w-5 h-5 text-[#9C751D] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-500">WhatsApp</p>
                  <p className="text-sm font-medium text-[#0B1D3A] truncate">
                    {PLACEHOLDER_CONTACT.whatsappLabel}
                  </p>
                </div>
              </a>

              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/contact');
                }}
                className="flex items-center gap-3 p-4 rounded-lg border border-slate-200 hover:border-[#0B1D3A] transition-colors sm:col-span-2 maraki-focus"
              >
                <Mail className="w-5 h-5 text-[#0B1D3A] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-500">
                    {lang === 'am' ? 'ኢሜይል' : 'Email'}
                  </p>
                  <p className="text-sm font-medium text-[#0B1D3A] truncate">
                    {PLACEHOLDER_CONTACT.emailDisplay}
                  </p>
                </div>
              </a>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/hire-staff')}
                className="px-5 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md hover:bg-[#132B52] transition-colors maraki-focus"
              >
                {t.hero.ctaHire}
              </button>
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="px-5 py-2.5 border border-slate-300 text-[#0B1D3A] text-xs font-semibold rounded-md hover:border-[#0B1D3A] transition-colors maraki-focus"
              >
                {t.nav.contact}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
