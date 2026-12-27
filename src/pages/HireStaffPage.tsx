import { useApp } from '../contexts/AppContext';
import { PageHeader } from '../components/PageHeader';
import { InquiryForm } from '../components/InquiryForm';

export function HireStaffPage() {
  const { lang, t, prefillCategory } = useApp();

  return (
    <div>
      <PageHeader
        eyebrow={t.nav.hireStaff}
        title={lang === 'am' ? 'ሠራተኛ ይቅጠሩ' : 'Hire Domestic or Security Staff'}
        subtitle={
          lang === 'am'
            ? 'በማራኪ የሚተዳደር ሠራተኛ ወይም የግል ባለሙያ መቅጠር ከፈለጉ ዝርዝር ፍላጎትዎን ከታች ያስገቡ።'
            : 'Submit your household or residential security requirements. Specify whether you prefer a Maraki-managed employee or an independent marketplace worker.'
        }
      />

      <section className="py-12 sm:py-16 bg-[#F7F8FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-base font-semibold text-[#0B1D3A]">
                {lang === 'am' ? 'ከመቅጠርዎ በፊት' : 'Before you submit'}
              </h2>
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  <strong className="text-[#0B1D3A]">{t.common.managedBadge}:</strong>{' '}
                  {lang === 'am'
                    ? 'በማራኪ በቀጥታ የሚቀጠርና የሚቀናጅ አገልግሎት።'
                    : 'Recruited, coordinated, and supervised through Maraki.'}
                </p>
                <p>
                  <strong className="text-[#9C751D]">{t.common.independentBadge}:</strong>{' '}
                  {lang === 'am'
                    ? 'ራሱን ችሎ የሚሰራ የግል ሠራተኛ፤ የማራኪ ሠራተኛ አይደለም።'
                    : 'Independent candidate connecting directly after approval — not a Maraki employee.'}
                </p>
                <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                  {lang === 'am'
                    ? 'የግል መረጃዎ ከተፈቀደላቸው የማራኪ አስተዳዳሪዎች ውጭ አይጋራም።'
                    : 'Your phone number and request details are visible only to authorized administrators.'}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8">
            <InquiryForm
              defaultType="hire"
              defaultCategory={prefillCategory}
              defaultPreference="maraki_managed"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
