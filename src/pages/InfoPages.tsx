import { useEffect, useState } from 'react';
import { ChevronDown, Phone, MessageSquare, Mail, MapPin, Clock, ArrowRight } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { BRAND_IMAGES, FAQ_ITEMS, PLACEHOLDER_CONTACT } from '../lib/constants';
import { fetchTrainingCourses } from '../lib/dbPhase3';
import { DEFAULT_TRAINING_COURSES, TRAINING_CATEGORY_LABELS } from '../lib/phase3Constants';
import type { TrainingCourseRecord } from '../lib/phase3Types';
import { PageHeader } from '../components/PageHeader';
import { SafeImage } from '../components/SafeImage';
import { InquiryForm } from '../components/InquiryForm';

export function AboutPage() {
  const { lang, t, navigate } = useApp();
  return (
    <div>
      <PageHeader
        eyebrow={t.nav.about}
        title={
          lang === 'am'
            ? 'ለኢትዮጵያዊ ቤተሰቦችና ሠራተኞች ክብር፣ እምነትና ጥበቃ'
            : 'Built on trust, privacy, and dignity for Ethiopia'
        }
        subtitle={
          lang === 'am'
            ? 'ማራኪ የቤት ውስጥና የደህንነት አገልግሎቶች ቤተሰቦችን ከታመኑ ሠራተኞች ጋር በግልጽ አሠራር የሚያገናኝ ኩባንያ ነው።'
            : 'Maraki Domestic & Security Services combines managed domestic staffing and residential security with a transparent digital worker marketplace.'
        }
      />
      <section className="py-16 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
            <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#0B1D3A]">
              <SafeImage src={BRAND_IMAGES.heroHome} alt="Ethiopian home" className="w-full h-full object-cover" />
            </div>
            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-[#0B1D3A]">
                {lang === 'am' ? 'ተልዕኮአችን' : 'Our mission'}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {lang === 'am'
                  ? 'የቤት ውስጥ ሠራተኞችንና የመኖሪያ ደህንነት አገልግሎትን ሙያዊ፣ ግልጽና ለሁለቱም ወገኖች የተከበረ ማድረግ።'
                  : 'To bring clear agreements, respectful working standards, and honest verification records to domestic staffing and residential security in Ethiopia.'}
              </p>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {lang === 'am'
                  ? 'የግል ሠራተኞችን ከማራኪ ሠራተኞች በግልጽ በመለየት እና የግል መረጃዎችን በጥብቅ በመጠበቅ እምነትን እንገነባለን።'
                  : 'We distinguish clearly between Maraki-managed employees and independent marketplace workers so families always know who holds responsibility for employment and oversight.'}
              </p>
              <button
                type="button"
                onClick={() => navigate('/how-it-works')}
                className="text-sm font-semibold text-[#0B1D3A] inline-flex items-center gap-1.5 hover:text-[#9C751D]"
              >
                <span>{t.nav.howItWorks}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function TrainingCenterPage() {
  const { lang, t, navigate, user } = useApp();
  const [courses, setCourses] = useState<Omit<TrainingCourseRecord, 'createdByUid' | 'createdAt' | 'updatedAt'>[]>(
    DEFAULT_TRAINING_COURSES,
  );

  useEffect(() => {
    fetchTrainingCourses().then((live) => {
      if (live.length > 0) setCourses(live);
    });
  }, []);

  return (
    <div>
      <PageHeader
        eyebrow={t.nav.training}
        title={lang === 'am' ? 'የማራኪ የስልጠና ማዕከል' : 'Maraki Training Center'}
        subtitle={
          lang === 'am'
            ? 'ለቤት ውስጥ ሠራተኞችና ለመኖሪያ ጥበቃ ባለሙያዎች የተዘጋጀ ተግባራዊ የክህሎትና የሥነ-ምግባር ማዕከል።'
            : 'Practical training courses covering domestic care, cleaning, cooking, childcare, caregiving, conduct, and residential security.'
        }
      />
      <section className="py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="aspect-[16/7] rounded-xl overflow-hidden bg-[#0B1D3A]">
            <SafeImage src={BRAND_IMAGES.trainingAcademy} alt="Maraki training session" className="w-full h-full object-cover" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((c) => (
              <div key={c.id || c.slug} className="p-6 bg-[#F7F8FA] border border-slate-200 rounded-xl flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#9C751D] mb-2">
                    {lang === 'am' ? TRAINING_CATEGORY_LABELS[c.category]?.am : TRAINING_CATEGORY_LABELS[c.category]?.en} · {c.durationHours}h
                  </p>
                  <h2 className="text-lg font-semibold text-[#0B1D3A]">
                    {lang === 'am' ? c.titleAm : c.titleEn}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed mt-2">
                    {lang === 'am' ? c.descriptionAm : c.descriptionEn}
                  </p>
                  <p className="text-xs text-slate-500 mt-3">
                    {lang === 'am' ? c.modulesSummaryAm : c.modulesSummaryEn}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(user ? '/worker-dashboard' : '/login')}
                  className="w-full py-2 border border-[#0B1D3A] text-[#0B1D3A] hover:bg-[#0B1D3A] hover:text-white text-xs font-semibold rounded-md transition-colors"
                >
                  {lang === 'am'
                    ? user
                      ? 'በዳሽቦርድ ውስጥ ይመዝገቡ'
                      : 'ለመመዝገብ ይግቡ'
                    : user
                      ? 'Enroll via Worker Dashboard'
                      : 'Sign In to Enroll'}
                </button>
              </div>
            ))}
          </div>

          <div className="p-6 border border-slate-200 rounded-xl bg-[#F7F8FA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-slate-700 max-w-2xl">
              {lang === 'am'
                ? 'የውስጥ ማጠናቀቂያ መዝገቦች የሚሰጡት ስልጠናው ተጠናቆ በአስተዳዳሪ ሲገመገም ብቻ ነው። የውጭ እውቅና ያላቸው ዲፕሎማዎች አይባሉም።'
                : 'Internal completion records are issued only after completed modules and administrator review. Maraki does not claim external accreditation unless independently verified.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="px-5 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md hover:bg-[#132B52] whitespace-nowrap"
            >
              {t.nav.contact}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function PricingPage() {
  const { lang, t, navigate } = useApp();
  return (
    <div>
      <PageHeader
        eyebrow={t.nav.pricing}
        title={lang === 'am' ? 'ግልጽ የዋጋ መመሪያ' : 'Transparent Pricing Structure'}
        subtitle={
          lang === 'am'
            ? 'ትክክለኛ የክፍያ መጠን በሥራ ሰዓት፣ በፈረቃ እና በአገልግሎት ዓይነት ይወሰናል።'
            : 'Exact ETB rates are quoted individually after confirming your household role, shift schedule, live-in or daytime arrangement, and location.'
        }
      />
      <section className="py-14 bg-[#F7F8FA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="p-8 bg-white border border-[#0B1D3A] rounded-xl flex flex-col">
            <p className="text-xs font-semibold text-[#0B1D3A] mb-2">{t.common.managedBadge}</p>
            <h2 className="text-2xl font-bold text-[#0B1D3A]">
              {lang === 'am' ? 'በጥያቄ የሚወሰን ወርሃዊ ውል' : 'Custom monthly agreement'}
            </h2>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              {lang === 'am'
                ? 'ምልመላ፣ ቃለ መጠይቅ፣ የፈረቃ ቅንጅትና ቀጣይነት ያለው የማራኪ ድጋፍን ያካትታል።'
                : 'Includes direct recruitment, coordination, documented scope of duties, and ongoing Maraki support under a written agreement.'}
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-700 flex-1">
              <li>· {lang === 'am' ? 'የቤት ውስጥ ሠራተኞች (ሙሉ ጊዜ / አዳሪ)' : 'Domestic roles (full-time, part-time, live-in)'}</li>
              <li>· {lang === 'am' ? 'የመኖሪያ ጥበቃ (የቀን / የሌሊት ፈረቃ)' : 'Residential security (day / night shifts)'}</li>
              <li>· {lang === 'am' ? 'ግልጽ የቅጥርና የምትክ ፖሊሲ' : 'Clear onboarding and replacement terms'}</li>
            </ul>
            <button
              type="button"
              onClick={() => navigate('/hire-staff')}
              className="mt-8 py-3 px-5 bg-[#0B1D3A] text-white text-sm font-semibold rounded-md hover:bg-[#132B52]"
            >
              {lang === 'am' ? 'የዋጋ ጥያቄ ያቅርቡ' : 'Request managed quote'}
            </button>
          </div>

          <div className="p-8 bg-white border border-slate-200 rounded-xl flex flex-col">
            <p className="text-xs font-semibold text-[#9C751D] mb-2">{t.common.independentBadge}</p>
            <h2 className="text-2xl font-bold text-[#0B1D3A]">
              {lang === 'am' ? 'ቀጥተኛ ስምምነት' : 'Direct agreement'}
            </h2>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              {lang === 'am'
                ? 'ቤተሰቦችና የግል ሠራተኞች ክፍያውን በቀጥታ ይፈጽማሉ (ሞዴል B) ወይም በአስተዳዳሪ ከተፈቀደ በማራኪ በኩል (ሞዴል A)። የነጋዴ ቁልፎች እስኪገቡ ድረስ ግብይቶች በሙከራ ወይም በማስረጃ ማረጋገጫ ይመዘገባሉ።'
                : 'Independent agreements use Direct Worker Payments (Model B) or an admin-permitted Maraki-Collected workflow (Model A). Transactions use honest sandbox or manual reference verification until live merchant credentials are configured.'}
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-700 flex-1">
              <li>· {lang === 'am' ? 'የተገመገሙ የግል ባለሙያዎች መገለጫ' : 'Admin-reviewed independent directory listings'}</li>
              <li>· {lang === 'am' ? 'የግል መረጃ ጥበቃ' : 'Private phone numbers hidden publicly'}</li>
              <li>· {lang === 'am' ? 'በማራኪ ሠራተኝነት አይቆጠርም' : 'Explicitly labelled as independent workers'}</li>
            </ul>
            <button
              type="button"
              onClick={() => navigate('/find-worker')}
              className="mt-8 py-3 px-5 border border-[#0B1D3A] text-[#0B1D3A] text-sm font-semibold rounded-md hover:bg-[#0B1D3A] hover:text-white transition-colors"
            >
              {t.nav.findWorker}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function HowItWorksPage() {
  const { lang, t, navigate } = useApp();
  return (
    <div>
      <PageHeader
        eyebrow={t.nav.howItWorks}
        title={t.home.howTitle}
        subtitle={
          lang === 'am'
            ? 'ለአሠሪዎችና ለሥራ ፈላጊዎች ግልጽ የሆነ የደረጃ በደረጃ ሂደት።'
            : 'Clear step-by-step workflows for Ethiopian households hiring staff and workers joining Maraki.'
        }
      />
      <section className="py-14 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {t.home.howSteps.map((s) => (
              <div key={s.num} className="p-6 bg-[#F7F8FA] border border-slate-200 rounded-xl">
                <p className="text-xs font-semibold text-[#9C751D] tabular-nums">{s.num}</p>
                <h2 className="text-base font-semibold text-[#0B1D3A] mt-2 mb-2">{s.title}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/hire-staff')}
              className="px-5 py-3 bg-[#0B1D3A] text-white text-sm font-semibold rounded-md hover:bg-[#132B52]"
            >
              {t.hero.ctaHire}
            </button>
            <button
              type="button"
              onClick={() => navigate('/apply')}
              className="px-5 py-3 border border-[#0B1D3A] text-[#0B1D3A] text-sm font-semibold rounded-md hover:bg-slate-50"
            >
              {t.hero.ctaApply}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function FaqPage() {
  const { lang, t } = useApp();
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  return (
    <div>
      <PageHeader
        eyebrow={t.nav.faq}
        title={lang === 'am' ? 'ተደጋጋሚ ጥያቄዎች' : 'Frequently Asked Questions'}
        subtitle={
          lang === 'am'
            ? 'ስለ ቅጥር፣ ግላዊነት፣ ማረጋገጫ እና የሥራ ማመልከቻ ግልጽ መልሶች።'
            : 'Straightforward answers about hiring, privacy, worker verification, and applying to Maraki.'
        }
      />
      <section className="py-14 bg-[#F7F8FA]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.qEn} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 maraki-focus"
                >
                  <span className="text-sm sm:text-base font-semibold text-[#0B1D3A]">
                    {lang === 'am' ? item.qAm : item.qEn}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {lang === 'am' ? item.aAm : item.aEn}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function ContactPage() {
  const { lang, t } = useApp();
  return (
    <div>
      <PageHeader
        eyebrow={t.nav.contact}
        title={t.home.contactTitle}
        subtitle={t.home.contactSubtitle}
      />
      <section className="py-14 bg-[#F7F8FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <p className="text-xs font-semibold text-[#9C751D]">{t.common.placeholderNotice}</p>
              <div className="space-y-4 text-sm text-slate-700">
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#0B1D3A] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">{lang === 'am' ? 'ስልክ' : 'Phone'}</p>
                    <p className="font-medium">{PLACEHOLDER_CONTACT.phoneDisplay}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MessageSquare className="w-4 h-4 text-[#9C751D] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">WhatsApp</p>
                    <p className="font-medium">{PLACEHOLDER_CONTACT.whatsappLabel}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#0B1D3A] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">{lang === 'am' ? 'ኢሜይል' : 'Email'}</p>
                    <p className="font-medium break-all">{PLACEHOLDER_CONTACT.emailDisplay}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#0B1D3A] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">{lang === 'am' ? 'ቢሮ' : 'Office'}</p>
                    <p className="font-medium">
                      {lang === 'am' ? PLACEHOLDER_CONTACT.addressAm : PLACEHOLDER_CONTACT.addressEn}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#0B1D3A] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">{lang === 'am' ? 'የሥራ ሰዓት' : 'Hours'}</p>
                    <p className="font-medium">
                      {lang === 'am' ? PLACEHOLDER_CONTACT.hoursAm : PLACEHOLDER_CONTACT.hoursEn}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8">
            <InquiryForm defaultType="contact" />
          </div>
        </div>
      </section>
    </div>
  );
}

export function LegalPage({ type }: { type: 'privacy' | 'terms' }) {
  const { lang, t } = useApp();
  const isPrivacy = type === 'privacy';
  return (
    <div>
      <PageHeader
        eyebrow={isPrivacy ? t.nav.privacy : t.nav.terms}
        title={isPrivacy ? t.nav.privacy : t.nav.terms}
        subtitle={
          lang === 'am'
            ? 'ይህ ሰነድ ለምዕራፍ 1 ረቂቅ ነው፤ ከመፋፋቱ በፊት በሕግ አማካሪ መገምገም አለበት።'
            : 'Phase 1 draft policy — review with qualified Ethiopian legal counsel prior to commercial launch.'
        }
      />
      <section className="py-14 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 text-sm text-slate-700 leading-relaxed">
          {isPrivacy ? (
            <>
              <div>
                <h2 className="text-lg font-semibold text-[#0B1D3A] mb-2">
                  1. Information we protect
                </h2>
                <p>
                  Maraki stores account details, worker profile submissions, job applications, uploaded
                  CVs, and employer inquiries strictly to coordinate domestic and residential security
                  staffing. Personal phone numbers, street addresses, identity records, and CVs are never
                  shown on public directory pages.
                </p>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#0B1D3A] mb-2">
                  2. Access control & moderation
                </h2>
                <p>
                  Worker profiles and job applications remain private by default and are accessible only
                  to the submitting account owner and authorized Maraki administrators.
                </p>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#0B1D3A] mb-2">
                  3. Data corrections & removal
                </h2>
                <p>
                  Users may request updates or deletion of their stored profile or application data
                  through the Contact Us page once official contact channels are confirmed.
                </p>
              </div>
            </>
          ) : (
            <>
              <div>
                <h2 className="text-lg font-semibold text-[#0B1D3A] mb-2">
                  1. Hybrid employment distinction
                </h2>
                <p>
                  Maraki operates both managed employment placements and an independent worker
                  marketplace. Independent workers are explicitly labelled as independent and are not
                  employees, agents, or representatives of Maraki.
                </p>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#0B1D3A] mb-2">
                  2. Verification accuracy
                </h2>
                <p>
                  No listing may be interpreted as licensed, certified, or background-checked unless
                  that verification status is explicitly confirmed and recorded by Maraki administrators.
                </p>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#0B1D3A] mb-2">
                  3. Phase 1 scope
                </h2>
                <p>
                  Phase 1 provides information, profile submission, job applications, inquiries, and
                  administrative moderation. Online payments and automated payroll are not enabled.
                </p>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
