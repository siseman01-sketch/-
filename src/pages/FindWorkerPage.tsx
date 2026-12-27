import { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, RotateCcw, Info, Scale } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { signInWithGoogle } from '../lib/firebase';
import { PageHeader } from '../components/PageHeader';
import { WorkerCard } from '../components/WorkerCard';
import { WorkerDetailModal } from '../components/WorkerDetailModal';
import { HiringRequestModal } from '../components/HiringRequestModal';
import { InterviewModal } from '../components/InterviewModal';
import { CompareWorkersModal } from '../components/CompareWorkersModal';
import { DEMO_WORKERS, ETHIOPIAN_CITIES } from '../lib/constants';
import { filterAndSortMarketplace, matchWorkersRuleBased } from '../lib/matching';
import {
  addWorkerFavorite,
  fetchMyFavorites,
  removeWorkerFavorite,
  saveMatchingResult,
} from '../lib/dbPhase2';
import { fetchServiceLocations } from '../lib/dbPhase4';
import { isLocationActive } from '../lib/phase4Logic';
import type { ServiceLocationRecord } from '../lib/phase4Types';
import { AiMatchingPanel } from '../components/phase4/AiMatchingPanel';
import type {
  AvailabilityType,
  EmploymentType,
  PublicWorker,
  ServiceGroup,
  WorkerFilterState,
} from '../lib/types';

const INITIAL_FILTERS: WorkerFilterState = {
  search: '',
  serviceGroup: 'all',
  employmentType: 'all',
  city: '',
  availability: 'all',
  language: '',
  minExperience: 0,
  verificationOnly: false,
  gender: 'all',
  maxSalary: 0,
  sortBy: 'relevance',
};

const PAGE_SIZE = 8;

export function FindWorkerPage() {
  const { lang, publicWorkers, isUsingDemoWorkers, user: firebaseUser } = useApp();
  const isAm = lang === 'am';

  const [filters, setFilters] = useState<WorkerFilterState>(INITIAL_FILTERS);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showMatcher, setShowMatcher] = useState(false);
  const [showAiMatcher, setShowAiMatcher] = useState(false);
  const [serviceLocations, setServiceLocations] = useState<ServiceLocationRecord[]>([]);
  const [matchSkills, setMatchSkills] = useState('');
  const [matchCategory, setMatchCategory] = useState('');
  const [matchCity, setMatchCity] = useState('');
  const [matchMaxSalary, setMatchMaxSalary] = useState('');
  const [matchActive, setMatchActive] = useState(false);
  const [page, setPage] = useState(1);

  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  const [selectedWorker, setSelectedWorker] = useState<PublicWorker | null>(null);
  const [hiringWorker, setHiringWorker] = useState<PublicWorker | null>(null);
  const [interviewWorker, setInterviewWorker] = useState<PublicWorker | null>(null);
  const [notice, setNotice] = useState('');

  const hasLiveWorkers = !isUsingDemoWorkers && publicWorkers.length > 0;
  const sourceWorkers = hasLiveWorkers ? publicWorkers : DEMO_WORKERS;

  useEffect(() => {
    fetchServiceLocations().then(setServiceLocations).catch(() => {});
  }, []);

  useEffect(() => {
    if (!firebaseUser) {
      setFavoriteIds(new Set());
      return;
    }
    fetchMyFavorites(firebaseUser.uid)
      .then((favs) => setFavoriteIds(new Set(favs.map((f) => f.workerId))))
      .catch(() => {});
  }, [firebaseUser]);

  const selectedCityActive = useMemo(() => {
    if (!filters.city) return true;
    return isLocationActive(serviceLocations, filters.city);
  }, [serviceLocations, filters.city]);

  const filteredWorkers = useMemo(
    () => filterAndSortMarketplace(sourceWorkers, filters),
    [sourceWorkers, filters],
  );

  const matchResults = useMemo(() => {
    if (!matchActive) return null;
    return matchWorkersRuleBased(filteredWorkers, {
      category: matchCategory,
      requiredSkills: matchSkills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      city: matchCity || filters.city,
      availability: filters.availability,
      minExperience: filters.minExperience,
      employmentType: filters.employmentType,
      maxSalaryEtb: Number(matchMaxSalary) > 0 ? Number(matchMaxSalary) : undefined,
    });
  }, [matchActive, filteredWorkers, matchCategory, matchSkills, matchCity, filters, matchMaxSalary]);

  const displayedList = matchResults
    ? matchResults.map((r) => ({ worker: r.worker, score: r.score, reasons: r.reasons }))
    : filteredWorkers.map((w) => ({ worker: w, score: undefined as number | undefined, reasons: undefined as string[] | undefined }));

  const totalPages = Math.max(1, Math.ceil(displayedList.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = displayedList.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const compareWorkers = useMemo(
    () => sourceWorkers.filter((w) => compareIds.includes(w.id)),
    [sourceWorkers, compareIds],
  );

  const handleToggleFavorite = async (worker: PublicWorker) => {
    setNotice('');
    if (!firebaseUser) {
      setNotice(isAm ? 'ሠራተኞችን ለማስቀመጥ እባክዎ ይግቡ።' : 'Sign in to save favorite workers to your dashboard.');
      await signInWithGoogle();
      return;
    }
    const isFav = favoriteIds.has(worker.id);
    try {
      if (isFav) {
        await removeWorkerFavorite(worker.id);
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.delete(worker.id);
          return next;
        });
      } else {
        await addWorkerFavorite(worker);
        setFavoriteIds((prev) => new Set(prev).add(worker.id));
        setNotice(isAm ? `${worker.displayName} ተቀምጧል።` : `${worker.displayName} saved to your favorites.`);
      }
    } catch {
      setNotice(isAm ? 'ማስቀመጥ አልተቻለም።' : 'Could not update saved favorites right now.');
    }
  };

  const handleToggleCompare = (worker: PublicWorker) => {
    setCompareIds((prev) => {
      if (prev.includes(worker.id)) return prev.filter((id) => id !== worker.id);
      if (prev.length >= 3) {
        setNotice(isAm ? 'እስከ 3 ሠራተኞች ብቻ ማወዳደር ይችላሉ።' : 'You can compare up to 3 profiles at once.');
        return prev;
      }
      return [...prev, worker.id];
    });
  };

  const handleRunMatcher = () => {
    setMatchActive(true);
    setPage(1);
    const results = matchWorkersRuleBased(filteredWorkers, {
      category: matchCategory,
      requiredSkills: matchSkills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      city: matchCity || filters.city,
      availability: filters.availability,
      minExperience: filters.minExperience,
      employmentType: filters.employmentType,
      maxSalaryEtb: Number(matchMaxSalary) > 0 ? Number(matchMaxSalary) : undefined,
    });
    if (firebaseUser) {
      saveMatchingResult({
        category: matchCategory || filters.serviceGroup,
        city: matchCity || filters.city,
        matchedCount: results.length,
        summary: `Rule-based match returned ${results.length} profile(s). Top score: ${results[0]?.score ?? 0}/100.`,
      });
    }
  };

  const handleClearFilters = () => {
    setFilters(INITIAL_FILTERS);
    setMatchActive(false);
    setMatchSkills('');
    setMatchCategory('');
    setMatchCity('');
    setMatchMaxSalary('');
    setPage(1);
  };

  return (
    <div>
      <PageHeader
        eyebrow={isAm ? 'የሠራተኞች ገበያ መድረክ' : 'Worker Marketplace'}
        title={isAm ? 'ሠራተኛ ይፈልጉ' : 'Find a Worker'}
        subtitle={
          isAm
            ? 'በማራኪ የሚተዳደሩ ሠራተኞችን እና የግል የገበያ መድረክ ሠራተኞችን በግልጽ በመለየት በሙያ፣ በአካባቢ፣ በልምድና በቋንቋ ይፈልጉ።'
            : 'Search approved domestic and residential security workers. Maraki-Managed employees and Independent Workers are always clearly distinguished.'
        }
      />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        {/* Honest Demo Data Notice */}
        {!hasLiveWorkers && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-start gap-2.5 text-sm text-amber-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <p>
              {isAm
                ? 'እስካሁን የጸደቁ የሠራተኛ መገለጫዎች ስላልተመዘገቡ ከታች ያሉት በግልጽ «የማሳያ መገለጫ» ተብለው የቀረቡ ምሳሌዎች ናቸው።'
                : 'No live worker profiles have been approved yet. The cards below are clearly labelled illustrative demo listings.'}
            </p>
          </div>
        )}

        {notice && (
          <div className="bg-[#F7F8FA] border border-slate-200 rounded-lg px-4 py-2.5 text-xs text-[#0B1D3A] flex items-center justify-between gap-4">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} className="text-slate-500 hover:text-[#0B1D3A] font-medium">
              {isAm ? 'ዝጋ' : 'Dismiss'}
            </button>
          </div>
        )}

        {/* Primary Search & Filter Bar (Balanced 3-2-2-2-3 grid for Amharic & English) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-3 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={filters.search}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, search: e.target.value }));
                  setPage(1);
                }}
                placeholder={isAm ? 'ሙያ፣ ክህሎት፣ ስም...' : 'Role, skill, or name...'}
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-md maraki-focus"
              />
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label={isAm ? 'የአገልግሎት ቡድን' : 'Service group'}
                value={filters.serviceGroup}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, serviceGroup: e.target.value as 'all' | ServiceGroup }));
                  setPage(1);
                }}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
              >
                <option value="all">{isAm ? 'ሁሉም ዘርፎች' : 'All Categories'}</option>
                <option value="domestic">{isAm ? 'የቤት ውስጥ ሥራ' : 'Domestic Staff'}</option>
                <option value="security">{isAm ? 'የመኖሪያ ጥበቃ' : 'Residential Security'}</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label={isAm ? 'የቅጥር ሞዴል' : 'Employment model'}
                value={filters.employmentType}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, employmentType: e.target.value as 'all' | EmploymentType }));
                  setPage(1);
                }}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
              >
                <option value="all">{isAm ? 'ሁሉም ሞዴሎች' : 'All Models'}</option>
                <option value="maraki_managed">{isAm ? 'በማራኪ የሚተዳደር' : 'Maraki Managed'}</option>
                <option value="independent">{isAm ? 'የግል ሠራተኛ' : 'Independent Worker'}</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label={isAm ? 'መገኘት' : 'Availability'}
                value={filters.availability}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, availability: e.target.value as 'all' | AvailabilityType }));
                  setPage(1);
                }}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
              >
                <option value="all">{isAm ? 'ሁሉም መርሐግብር' : 'Any Schedule'}</option>
                <option value="full_time">{isAm ? 'ሙሉ ጊዜ' : 'Full-Time'}</option>
                <option value="part_time">{isAm ? 'ትርፍ ጊዜ' : 'Part-Time'}</option>
                <option value="live_in">{isAm ? 'አዳሪ' : 'Live-In'}</option>
                <option value="shift_based">{isAm ? 'በፈረቃ' : 'Shift-Based'}</option>
              </select>
            </div>

            <div className="lg:col-span-3">
              <select
                aria-label={isAm ? 'ከተማ' : 'City'}
                value={filters.city}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, city: e.target.value }));
                  setPage(1);
                }}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
              >
                <option value="">{isAm ? 'ሁሉም ከተሞች' : 'All Cities / Areas'}</option>
                {ETHIOPIAN_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="text-xs font-semibold text-[#0B1D3A] hover:text-[#9C751D] inline-flex items-center gap-1.5"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{showAdvanced ? (isAm ? 'ተጨማሪ ማጣሪያዎችን ደብቅ' : 'Hide Advanced Filters') : isAm ? 'ተጨማሪ ማጣሪያዎች' : 'Advanced Filters'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMatcher((v) => !v);
                  if (!showMatcher) setShowAiMatcher(false);
                }}
                className="text-xs font-semibold text-[#9C751D] hover:text-[#0B1D3A]"
              >
                {showMatcher
                  ? isAm
                    ? 'የሕግ-ተኮር ማዛመጃን ደብቅ'
                    : 'Hide Rule-Based Matcher'
                  : isAm
                    ? 'የሕግ-ተኮር ማዛመጃ ክፈት'
                    : 'Rule-Based Match Assistant'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAiMatcher((v) => !v);
                  if (!showAiMatcher) setShowMatcher(false);
                }}
                className="text-xs font-semibold text-[#0B1D3A] hover:text-[#9C751D]"
              >
                {showAiMatcher
                  ? isAm
                    ? 'AI ማዛመጃን ደብቅ'
                    : 'Hide AI Match Assistant'
                  : isAm
                    ? 'AI ማዛመጃ (10 መስፈርቶች)'
                    : 'AI Match Assistant'}
              </button>
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-xs text-slate-500 hover:text-[#0B1D3A] inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAm ? 'ማጣሪያ አጽዳ' : 'Clear Filters'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-600">
              <label htmlFor="sort-select" className="hidden sm:inline">
                {isAm ? 'ቅደም ተከተል፡' : 'Sort:'}
              </label>
              <select
                id="sort-select"
                value={filters.sortBy || 'relevance'}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    sortBy: e.target.value as WorkerFilterState['sortBy'],
                  }))
                }
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
              >
                <option value="relevance">{isAm ? 'ተዛማጅነት' : 'Relevance'}</option>
                <option value="experience_desc">{isAm ? 'ልምድ (ከፍተኛ መጀመሪያ)' : 'Experience (High to Low)'}</option>
                <option value="experience_asc">{isAm ? 'ልምድ (ዝቅተኛ መጀመሪያ)' : 'Experience (Low to High)'}</option>
                <option value="name_asc">{isAm ? 'ስም (A–Z)' : 'Name (A–Z)'}</option>
              </select>
            </div>
          </div>

          {showAdvanced && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-4 border-t border-slate-100">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {isAm ? 'ቋንቋ' : 'Language'}
                </label>
                <input
                  type="text"
                  value={filters.language || ''}
                  onChange={(e) => {
                    setFilters((f) => ({ ...f, language: e.target.value }));
                    setPage(1);
                  }}
                  placeholder={isAm ? 'ምሳሌ፡ አማርኛ' : 'e.g., Amharic, English'}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {isAm ? 'ዝቅተኛ ልምድ (ዓመት)' : 'Min. Experience (Years)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={filters.minExperience || 0}
                  onChange={(e) => {
                    setFilters((f) => ({ ...f, minExperience: Math.max(0, Number(e.target.value)) }));
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {isAm ? 'ከፍተኛ ደመወዝ (ETB)' : 'Max Salary (ETB, optional)'}
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={filters.maxSalary || ''}
                  onChange={(e) => {
                    setFilters((f) => ({ ...f, maxSalary: Math.max(0, Number(e.target.value)) }));
                    setPage(1);
                  }}
                  placeholder="e.g., 12000"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md maraki-focus"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {isAm ? 'ጾታ (ተገቢ በሆነበት)' : 'Gender (where appropriate)'}
                </label>
                <select
                  value={filters.gender || 'all'}
                  onChange={(e) => {
                    setFilters((f) => ({ ...f, gender: e.target.value as 'all' | 'female' | 'male' }));
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white maraki-focus"
                >
                  <option value="all">{isAm ? 'ማንኛውም' : 'Any'}</option>
                  <option value="female">{isAm ? 'ሴት' : 'Female'}</option>
                  <option value="male">{isAm ? 'ወንድ' : 'Male'}</option>
                </select>
              </div>
              <div className="flex items-end pb-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(filters.verificationOnly)}
                    onChange={(e) => {
                      setFilters((f) => ({ ...f, verificationOnly: e.target.checked }));
                      setPage(1);
                    }}
                    className="rounded border-slate-300 text-[#0B1D3A]"
                  />
                  <span>{isAm ? 'የተረጋገጡ ብቻ' : 'Verified records only'}</span>
                </label>
              </div>
            </div>
          )}

          {showMatcher && (
            <div className="pt-4 border-t border-slate-200 bg-[#F7F8FA] -mx-5 -mb-5 p-5 rounded-b-xl space-y-3">
              <div>
                <p className="text-xs font-semibold text-[#0B1D3A]">
                  {isAm ? 'የሕግ-ተኮር ማዛመጃ (AI አይደለም)' : 'Transparent Rule-Based Matching (Not AI)'}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {isAm
                    ? 'መገለጫዎችን በዘርፍ፣ በክህሎት፣ በአካባቢ፣ በመገኘት፣ በልምድና በደመወዝ ግምት ላይ ተመስርቶ ከ100 ነጥብ ደረጃ ያወጣል።'
                    : 'Ranks candidates out of 100 using deterministic weights across category (30), skills (20), location (15), availability (15), experience (10), employment model (5), and budget (5).'}
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={matchCategory}
                  onChange={(e) => setMatchCategory(e.target.value)}
                  placeholder={isAm ? 'የሚፈለግ ሙያ (ምሳሌ፡ Nanny)' : 'Target role (e.g., Nanny)'}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                />
                <input
                  type="text"
                  value={matchSkills}
                  onChange={(e) => setMatchSkills(e.target.value)}
                  placeholder={isAm ? 'ክህሎቶች በኮማ (ምሳሌ፡ Meal Prep)' : 'Skills comma-separated'}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                />
                <input
                  type="text"
                  value={matchCity}
                  onChange={(e) => setMatchCity(e.target.value)}
                  placeholder={isAm ? 'አካባቢ (ምሳሌ፡ Bole)' : 'Sub-city / City (e.g., Bole)'}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                />
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={matchMaxSalary}
                  onChange={(e) => setMatchMaxSalary(e.target.value)}
                  placeholder={isAm ? 'ከፍተኛ በጀት (ETB)' : 'Max budget (ETB)'}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleRunMatcher}
                  className="px-4 py-2 bg-[#0B1D3A] hover:bg-[#16315B] text-white text-xs font-semibold rounded-md"
                >
                  {isAm ? 'ውጤቶችን ደርድር' : 'Rank Matching Profiles'}
                </button>
                {matchActive && (
                  <button
                    type="button"
                    onClick={() => setMatchActive(false)}
                    className="text-xs text-slate-600 hover:text-[#0B1D3A]"
                  >
                    {isAm ? 'ደረጃ አሰጣጡን አንሳ' : 'Reset Match Order'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Honest Geographic Expansion Status Banner */}
        {filters.city && !selectedCityActive && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-start gap-2.5 text-sm text-amber-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <p>
              {isAm
                ? `${filters.city} በእቅድ ላይ ያለ የማስፋፊያ ከተማ ነው — አገልግሎቶች በአሁኑ ጊዜ በአዲስ አበባ ብቻ በሙሉ ሁኔታ ይሰራሉ።`
                : `${filters.city} is a planned expansion city — live Maraki operations are currently active in Addis Ababa only.`}
            </p>
          </div>
        )}

        {/* Phase 4: AI-Powered Matching Assistant */}
        {showAiMatcher && (
          <AiMatchingPanel
            candidates={sourceWorkers}
            onSelectCandidate={(worker) => setSelectedWorker(worker)}
          />
        )}

        {/* Results header + compare bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600 tabular-nums">
            {isAm
              ? `${displayedList.length} መገለጫዎች ተገኝተዋል`
              : `Showing ${displayedList.length} profile${displayedList.length === 1 ? '' : 's'}${matchActive ? ' (ranked by rule-based score)' : ''}`}
          </p>

          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCompare(true)}
              className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md inline-flex items-center gap-2"
            >
              <Scale className="w-3.5 h-3.5 text-[#D9B45B]" />
              <span>
                {isAm ? `አወዳድር (${compareIds.length})` : `Compare Selected (${compareIds.length})`}
              </span>
            </button>
          )}
        </div>

        {/* Grid */}
        {paginatedItems.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
            <h2 className="text-lg font-semibold text-[#0B1D3A]">
              {isAm ? 'ተዛማጅ መገለጫ አልተገኘም' : 'No Matching Profiles Found'}
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {isAm
                ? 'እባክዎ ማጣሪያዎችዎን ያስተካክሉ ወይም የፍለጋ ቃልዎን ያጽዱ።'
                : 'Try broadening your filters, removing the verification-only toggle, or clearing your search terms.'}
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-5 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md"
            >
              {isAm ? 'ሁሉንም ማጣሪያ አጽዳ' : 'Clear All Filters'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {paginatedItems.map(({ worker, score, reasons }) => (
              <WorkerCard
                key={worker.id}
                worker={worker}
                onViewDetails={setSelectedWorker}
                onInquire={setHiringWorker}
                isFavorite={favoriteIds.has(worker.id)}
                onToggleFavorite={handleToggleFavorite}
                isSelectedCompare={compareIds.includes(worker.id)}
                onToggleCompare={handleToggleCompare}
                matchScore={score}
                matchReasons={reasons}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-4">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-md disabled:opacity-40 hover:border-[#0B1D3A]"
            >
              {isAm ? 'ቀዳሚ' : 'Previous'}
            </button>
            <span className="text-xs text-slate-600 tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-md disabled:opacity-40 hover:border-[#0B1D3A]"
            >
              {isAm ? 'ቀጣይ' : 'Next'}
            </button>
          </div>
        )}
      </section>

      <WorkerDetailModal
        worker={selectedWorker}
        onClose={() => setSelectedWorker(null)}
        isFavorite={selectedWorker ? favoriteIds.has(selectedWorker.id) : false}
        onToggleFavorite={handleToggleFavorite}
        onRequestHiring={setHiringWorker}
        onScheduleInterview={setInterviewWorker}
      />

      <HiringRequestModal
        open={Boolean(hiringWorker)}
        onClose={() => setHiringWorker(null)}
        worker={hiringWorker}
      />

      <InterviewModal
        open={Boolean(interviewWorker)}
        onClose={() => setInterviewWorker(null)}
        workerId={interviewWorker?.id || ''}
        workerOwnerUid={interviewWorker?.ownerUid}
        workerName={interviewWorker?.displayName || ''}
      />

      <CompareWorkersModal
        open={showCompare}
        onClose={() => setShowCompare(false)}
        workers={compareWorkers}
        onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
        onRequest={setHiringWorker}
      />
    </div>
  );
}
