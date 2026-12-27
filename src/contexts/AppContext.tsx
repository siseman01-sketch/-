import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, testConnection } from '../lib/firebase';
import {
  checkIsAdminUser,
  fetchPublicWorkers,
  fetchServiceCategories,
  fetchSiteContent,
  getUserAccount,
  upsertUserAccount,
} from '../lib/db';
import { DEFAULT_SERVICE_CATEGORIES, DEMO_WORKERS } from '../lib/constants';
import { TRANSLATIONS, type Translations } from '../lib/i18n';
import type {
  AppRoute,
  Language,
  PublicWorker,
  ServiceCategoryItem,
  SiteContentRecord,
  UserAccount,
} from '../lib/types';

const ROUTE_META: Record<AppRoute, { titleEn: string; titleAm: string; descEn: string }> = {
  '/': {
    titleEn: 'Maraki Domestic & Security Services – Ethiopia Staffing',
    titleAm: 'ማራኪ የቤት ውስጥና የደህንነት አገልግሎቶች',
    descEn: 'Hire trusted domestic staff and residential security personnel in Ethiopia through Maraki-managed staffing or approved independent marketplace profiles.',
  },
  '/about': {
    titleEn: 'About Maraki – Domestic & Security Services',
    titleAm: 'ስለ ማራኪ – የቤት ውስጥና የደህንነት አገልግሎቶች',
    descEn: 'Learn about Maraki’s hybrid employment model, mission, and commitment to dignity and safety for Ethiopian families and workers.',
  },
  '/domestic-services': {
    titleEn: 'Domestic Staff Services – Maraki',
    titleAm: 'የቤት ውስጥ ሠራተኞች አገልግሎቶች – ማራኪ',
    descEn: 'Housekeepers, cleaners, nannies, babysitters, cooks, caregivers, housemaids, gardeners, and drivers for Ethiopian households.',
  },
  '/security-services': {
    titleEn: 'Residential Security Services – Maraki',
    titleAm: 'የመኖሪያ ደህንነት አገልግሎቶች – ማራኪ',
    descEn: 'Residential guards, home security personnel, gate security, and property protection staff for family compounds in Ethiopia.',
  },
  '/find-worker': {
    titleEn: 'Find a Worker – Maraki Directory',
    titleAm: 'ሠራተኛ ይፈልጉ – ማራኪ',
    descEn: 'Browse approved Maraki-managed employees and independent marketplace workers with transparent employment labels.',
  },
  '/hire-staff': {
    titleEn: 'Hire Staff – Maraki Domestic & Security Services',
    titleAm: 'ሠራተኛ ይቅጠሩ – ማራኪ',
    descEn: 'Submit a domestic staffing or residential security hiring request tailored to your home schedule and location.',
  },
  '/apply': {
    titleEn: 'Apply for a Job – Maraki Careers',
    titleAm: 'ለሥራ ያመልክቱ – ማራኪ',
    descEn: 'Apply online for domestic service and residential security positions across Ethiopia.',
  },
  '/training-center': {
    titleEn: 'Training Center – Maraki Standards',
    titleAm: 'ስልጠና ማዕከል – ማራኪ',
    descEn: 'Explore Maraki’s household care, childcare, workplace ethics, and residential security training modules.',
  },
  '/pricing': {
    titleEn: 'Pricing Guidance – Maraki',
    titleAm: 'የዋጋ መረጃ – ማራኪ',
    descEn: 'Understand how Maraki structures managed staffing and independent marketplace pricing transparently.',
  },
  '/how-it-works': {
    titleEn: 'How Maraki Works – Hybrid Staffing Process',
    titleAm: 'ማራኪ እንዴት ይሰራል',
    descEn: 'Step-by-step guide for employers hiring staff and workers submitting profiles on Maraki.',
  },
  '/faq': {
    titleEn: 'Frequently Asked Questions – Maraki',
    titleAm: 'ተደጋጋሚ ጥያቄዎች – ማራኪ',
    descEn: 'Clear answers about verification, privacy, managed employment, independent workers, and job applications.',
  },
  '/contact': {
    titleEn: 'Contact Us – Maraki Domestic & Security Services',
    titleAm: 'ያግኙን – ማራኪ',
    descEn: 'Reach Maraki Domestic & Security Services with your staffing, worker profile, or general inquiry.',
  },
  '/privacy': {
    titleEn: 'Privacy Policy – Maraki',
    titleAm: 'የግላዊነት ፖሊሲ – ማራኪ',
    descEn: 'How Maraki protects worker phone numbers, addresses, CVs, and employer inquiry data.',
  },
  '/terms': {
    titleEn: 'Terms & Conditions – Maraki',
    titleAm: 'ውሎች እና ሁኔታዎች – ማራኪ',
    descEn: 'Platform terms governing Maraki-managed staffing and independent marketplace participation.',
  },
  '/login': {
    titleEn: 'Login – Maraki Account',
    titleAm: 'ግባ – ማራኪ',
    descEn: 'Sign in securely to manage your worker profile, job applications, or employer inquiries.',
  },
  '/register': {
    titleEn: 'Register – Maraki Account',
    titleAm: 'ተመዝገብ – ማራኪ',
    descEn: 'Create an Employer or Worker account with Maraki Domestic & Security Services.',
  },
  '/worker-profile': {
    titleEn: 'Worker Profile Submission – Maraki',
    titleAm: 'የሠራተኛ መገለጫ ማስገቢያ – ማራኪ',
    descEn: 'Submit or update your private worker profile for administrator review.',
  },
  '/employer-dashboard': {
    titleEn: 'Employer Dashboard – Maraki',
    titleAm: 'የአሠሪ ዳሽቦርድ – ማራኪ',
    descEn: 'Manage saved workers, hiring requests, interviews, messages, and employer account settings.',
  },
  '/worker-dashboard': {
    titleEn: 'Worker Dashboard – Maraki',
    titleAm: 'የሠራተኛ ዳሽቦርድ – ማራኪ',
    descEn: 'Manage your worker profile, availability, hiring requests, interviews, applications, and messages.',
  },
  '/admin': {
    titleEn: 'Admin Dashboard – Maraki',
    titleAm: 'የአስተዳዳሪ ዳሽቦርድ – ማራኪ',
    descEn: 'Restricted administration portal for Maraki worker approvals, applications, categories, and inquiries.',
  },
};

const VALID_ROUTES = new Set<string>(Object.keys(ROUTE_META));

function resolveRoute(pathname: string): AppRoute {
  const cleaned = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  if (VALID_ROUTES.has(cleaned)) return cleaned as AppRoute;
  return '/';
}

interface AppContextValue {
  route: AppRoute;
  navigate: (to: AppRoute, options?: { prefillCategory?: string }) => void;
  prefillCategory: string;
  clearPrefillCategory: () => void;
  lang: Language;
  setLang: (next: Language) => void;
  t: Translations;
  user: User | null;
  account: UserAccount | null;
  isAdmin: boolean;
  authReady: boolean;
  refreshAccount: () => Promise<void>;
  categories: ServiceCategoryItem[];
  publicWorkers: PublicWorker[];
  isUsingDemoWorkers: boolean;
  siteContent: Record<string, SiteContentRecord>;
  dataLoading: boolean;
  refreshCatalog: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? resolveRoute(window.location.pathname) : '/',
  );
  const [prefillCategory, setPrefillCategory] = useState('');
  const [lang, setLangState] = useState<Language>(() => {
    if (typeof window === 'undefined') return 'en';
    const saved = window.localStorage.getItem('maraki_lang');
    return saved === 'am' ? 'am' : 'en';
  });

  const [user, setUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  const [categories, setCategories] = useState<ServiceCategoryItem[]>(DEFAULT_SERVICE_CATEGORIES);
  const [publicWorkers, setPublicWorkers] = useState<PublicWorker[]>(DEMO_WORKERS);
  const [isUsingDemoWorkers, setIsUsingDemoWorkers] = useState(true);
  const [siteContent, setSiteContent] = useState<Record<string, SiteContentRecord>>({});
  const [dataLoading, setDataLoading] = useState(false);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('maraki_lang', next);
      document.documentElement.lang = next;
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const meta = ROUTE_META[route];
    document.title = lang === 'am' ? meta.titleAm : meta.titleEn;
    const descTag = document.querySelector('meta[name="description"]');
    if (descTag) descTag.setAttribute('content', meta.descEn);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', meta.titleEn);
  }, [route, lang]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRoute(window.location.pathname));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: AppRoute, options?: { prefillCategory?: string }) => {
    if (options?.prefillCategory !== undefined) {
      setPrefillCategory(options.prefillCategory);
    }
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setRoute(to);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const clearPrefillCategory = useCallback(() => setPrefillCategory(''), []);

  const loadAccountAndRole = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setAccount(null);
      setIsAdmin(false);
      return;
    }
    try {
      const adminFlag = await checkIsAdminUser(
        firebaseUser.uid,
        firebaseUser.email,
        firebaseUser.emailVerified,
      );
      setIsAdmin(adminFlag);
      let userDoc = await getUserAccount(firebaseUser.uid);
      if (!userDoc && firebaseUser.email && firebaseUser.emailVerified) {
        userDoc = await upsertUserAccount({
          uid: firebaseUser.uid,
          fullName: firebaseUser.displayName || firebaseUser.email.split('@')[0],
          email: firebaseUser.email,
          role: 'employer',
        });
      }
      setAccount(userDoc);
    } catch (err) {
      console.warn('Could not load account profile:', err);
    }
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      await loadAccountAndRole(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, [loadAccountAndRole]);

  const refreshAccount = useCallback(async () => {
    await loadAccountAndRole(auth.currentUser);
  }, [loadAccountAndRole]);

  const refreshCatalog = useCallback(async () => {
    setDataLoading(true);
    try {
      const [dbCats, dbWorkers, dbContent] = await Promise.all([
        fetchServiceCategories(),
        fetchPublicWorkers(),
        fetchSiteContent(),
      ]);
      if (dbCats.length > 0) {
        setCategories(dbCats);
      } else {
        setCategories(DEFAULT_SERVICE_CATEGORIES);
      }
      if (dbWorkers.length > 0) {
        setPublicWorkers(dbWorkers);
        setIsUsingDemoWorkers(false);
      } else {
        setPublicWorkers(DEMO_WORKERS);
        setIsUsingDemoWorkers(true);
      }
      const map: Record<string, SiteContentRecord> = {};
      for (const item of dbContent) {
        map[item.key] = item;
      }
      setSiteContent(map);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  const value = useMemo<AppContextValue>(
    () => ({
      route,
      navigate,
      prefillCategory,
      clearPrefillCategory,
      lang,
      setLang,
      t: TRANSLATIONS[lang],
      user,
      account,
      isAdmin,
      authReady,
      refreshAccount,
      categories,
      publicWorkers,
      isUsingDemoWorkers,
      siteContent,
      dataLoading,
      refreshCatalog,
    }),
    [
      route,
      navigate,
      prefillCategory,
      clearPrefillCategory,
      lang,
      setLang,
      user,
      account,
      isAdmin,
      authReady,
      refreshAccount,
      categories,
      publicWorkers,
      isUsingDemoWorkers,
      siteContent,
      dataLoading,
      refreshCatalog,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
