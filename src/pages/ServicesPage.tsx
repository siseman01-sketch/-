import { ArrowRight } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { BRAND_IMAGES } from '../lib/constants';
import { PageHeader } from '../components/PageHeader';
import { SafeImage } from '../components/SafeImage';
import { InquiryForm } from '../components/InquiryForm';

interface ServicesPageProps {
  group: 'domestic' | 'security';
}

export function ServicesPage({ group }: ServicesPageProps) {
  const { lang, t, categories, navigate } = useApp();
  const isDomestic = group === 'domestic';
  const list = categories.filter((c) => c.group === group && c.active);

  return (
    <div>
      <PageHeader
        eyebrow={isDomestic ? t.nav.domestic : t.nav.security}
        title={isDomestic ? t.home.domesticTitle : t.home.securityTitle}
        subtitle={isDomestic ? t.home.domesticSubtitle : t.home.securitySubtitle}
      />

      <section className="py-14 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center mb-14">
            <div className="lg:col-span-5 aspect-[4/3] rounded-xl overflow-hidden bg-[#0B1D3A]">
              <SafeImage
                src={isDomestic ? BRAND_IMAGES.nannyCaregiver : BRAND_IMAGES.residentialSecurity}
                alt={isDomestic ? 'Ethiopian household care' : 'Ethiopian residential security'}
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="lg:col-span-7 space-y-4">
              <h2 className="text-2xl font-bold text-[#0B1D3A]">
                {lang === 'am'
                  ? 'ግልጽ የቅጥር እና የማረጋገጫ ደረጃዎች'
                  : 'Clear employment & verification standards'}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {lang === 'am'
                  ? 'ማንኛውም ሠራተኛ ትክክለኛው የማረጋገጫ ሂደት ተጠናቆ በአስተዳዳሪ ካልተመዘገበ በስተቀር «ፈቃድ ያለው» ወይም «የጀርባ ምርመራ ያለፈ» ተብሎ አይገለጽም።'
                  : 'Maraki never states that a worker is licensed, certified, or background-checked unless that specific check has actually been completed and recorded in our verification log.'}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/find-worker')}
                  className="px-4 py-2.5 border border-[#0B1D3A] text-[#0B1D3A] text-xs font-semibold rounded-md hover:bg-[#0B1D3A] hover:text-white transition-colors"
                >
                  {t.nav.findWorker}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate(isDomestic ? '/security-services' : '/domestic-services')
                  }
                  className="px-4 py-2.5 text-xs font-semibold text-[#9C751D] hover:text-[#0B1D3A] inline-flex items-center gap-1.5"
                >
                  <span>{isDomestic ? t.nav.security : t.nav.domestic}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {list.map((cat, idx) => (
              <div
                key={cat.slug}
                className="p-6 bg-[#F7F8FA] border border-slate-200 rounded-xl flex flex-col"
              >
                <span className="text-xs font-semibold text-[#9C751D] tabular-nums mb-2">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <h3 className="text-lg font-semibold text-[#0B1D3A]">
                  {lang === 'am' ? cat.titleAm : cat.titleEn}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mt-2 flex-1">
                  {lang === 'am' ? cat.descriptionAm : cat.descriptionEn}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/hire-staff', { prefillCategory: cat.titleEn })}
                  className="mt-5 w-fit text-xs font-semibold text-[#0B1D3A] hover:text-[#9C751D] inline-flex items-center gap-1.5 maraki-focus rounded"
                >
                  <span>{t.common.requestStaff}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-14 bg-[#F7F8FA]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-[#0B1D3A] mb-2">
            {lang === 'am' ? 'የአገልግሎት ጥያቄ ያቅርቡ' : 'Submit a service inquiry'}
          </h2>
          <p className="text-sm text-slate-600 mb-6">
            {lang === 'am'
              ? 'የሚፈልጉትን ሚና እና የሥራ ሰዓት ይግለጹልን።'
              : 'Tell us the role, location, and schedule you need.'}
          </p>
          <InquiryForm
            defaultType="service"
            defaultCategory={list[0]?.titleEn || ''}
            defaultPreference="either"
          />
        </div>
      </section>
    </div>
  );
}
