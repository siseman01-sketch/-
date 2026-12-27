import type { Language } from './types';

export interface Translations {
  brand: string;
  brandFull: string;
  nav: {
    services: string;
    findWorker: string;
    apply: string;
    pricing: string;
    contact: string;
    hireStaff: string;
    about: string;
    domestic: string;
    security: string;
    training: string;
    howItWorks: string;
    faq: string;
    privacy: string;
    terms: string;
    login: string;
    register: string;
    workerProfile: string;
    admin: string;
    signOut: string;
  };
  hero: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    ctaHire: string;
    ctaApply: string;
    ctaExplore: string;
  };
  model: {
    title: string;
    subtitle: string;
    managedTitle: string;
    managedLabel: string;
    managedDesc: string;
    managedPoints: string[];
    independentTitle: string;
    independentLabel: string;
    independentDesc: string;
    independentPoints: string[];
  };
  home: {
    domesticTitle: string;
    domesticSubtitle: string;
    securityTitle: string;
    securitySubtitle: string;
    viewAllDomestic: string;
    viewAllSecurity: string;
    featuredTitle: string;
    featuredSubtitle: string;
    demoBanner: string;
    whyTitle: string;
    whyItems: Array<{ num: string; title: string; desc: string }>;
    howTitle: string;
    howSteps: Array<{ num: string; title: string; desc: string }>;
    trustTitle: string;
    trustDesc: string;
    trustBullets: string[];
    testimonialsTitle: string;
    testimonialsNote: string;
    contactTitle: string;
    contactSubtitle: string;
  };
  common: {
    loading: string;
    errorTitle: string;
    retry: string;
    submit: string;
    submitting: string;
    cancel: string;
    save: string;
    delete: string;
    approve: string;
    reject: string;
    backHome: string;
    placeholderNotice: string;
    required: string;
    optional: string;
    demoLabel: string;
    managedBadge: string;
    independentBadge: string;
    unverified: string;
    pendingReview: string;
    verified: string;
    fullTime: string;
    partTime: string;
    liveIn: string;
    shiftBased: string;
    yearsExp: string;
    requestStaff: string;
    viewProfile: string;
    close: string;
    signInRequired: string;
    signInGoogle: string;
  };
  footer: {
    tagline: string;
    colServices: string;
    colCompany: string;
    colLegal: string;
    colContact: string;
    copyright: string;
    phaseNotice: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    brand: 'MARAKI',
    brandFull: 'Maraki Domestic & Security Services',
    nav: {
      services: 'Services',
      findWorker: 'Find a Worker',
      apply: 'Apply',
      pricing: 'Pricing',
      contact: 'Contact',
      hireStaff: 'Hire Staff',
      about: 'About Maraki',
      domestic: 'Domestic Staff',
      security: 'Residential Security',
      training: 'Training Center',
      howItWorks: 'How It Works',
      faq: 'FAQ',
      privacy: 'Privacy Policy',
      terms: 'Terms & Conditions',
      login: 'Login',
      register: 'Register',
      workerProfile: 'Worker Profile',
      admin: 'Admin',
      signOut: 'Sign Out',
    },
    hero: {
      eyebrow: 'Ethiopia · Domestic Staffing & Residential Security',
      headline: 'Reliable care and protection for your Ethiopian home.',
      subheadline:
        'Maraki connects households with managed domestic staff, residential security personnel, and approved independent professionals — with clear employment terms and strict privacy.',
      ctaHire: 'Hire a Worker',
      ctaApply: 'Apply for a Job',
      ctaExplore: 'Browse Worker Directory',
    },
    model: {
      title: 'Two clear ways to hire',
      subtitle:
        'Maraki operates a transparent hybrid model. We never mix or misrepresent independent marketplace workers as Maraki employees.',
      managedTitle: 'Direct Recruitment & Managed Employment',
      managedLabel: 'Maraki-Managed Employee',
      managedDesc:
        'Staff recruited, coordinated, and assigned directly through Maraki under a structured household service agreement.',
      managedPoints: [
        'Recruited and interviewed directly by Maraki',
        'Coordinated replacement and ongoing supervision',
        'Written scope of work and attendance expectations',
      ],
      independentTitle: 'Digital Worker Marketplace',
      independentLabel: 'Independent Marketplace Worker',
      independentDesc:
        'Independent professionals who submit profiles for review so households can discover and connect directly after approval.',
      independentPoints: [
        'Clearly labelled as independent — not Maraki employees',
        'Profiles remain private until reviewed by an administrator',
        'Private phone numbers and addresses stay hidden publicly',
      ],
    },
    home: {
      domesticTitle: 'Domestic Staff Services',
      domesticSubtitle:
        'Dependable household support tailored for families across Addis Ababa and growing Ethiopian cities.',
      securityTitle: 'Residential Security Services',
      securitySubtitle:
        'Calm, disciplined gate access and property protection personnel for homes and family compounds.',
      viewAllDomestic: 'Explore domestic services',
      viewAllSecurity: 'Explore security services',
      featuredTitle: 'Worker Directory Preview',
      featuredSubtitle:
        'Illustrative demo listings showing how Maraki separates managed employees from independent marketplace workers.',
      demoBanner:
        'Demo preview only: No real worker contact details are shown, and no profile is labelled verified until an administrator records completed checks.',
      whyTitle: 'Why families choose Maraki',
      whyItems: [
        {
          num: '01',
          title: 'Honest verification status',
          desc: 'We never claim a worker is licensed, certified, or background-checked unless an authorized check is actually completed and logged.',
        },
        {
          num: '02',
          title: 'Strict privacy protection',
          desc: 'Phone numbers, street addresses, identity records, and CVs are never displayed on public pages.',
        },
        {
          num: '03',
          title: 'Bilingual accessibility',
          desc: 'Full English and Amharic experience designed to load reliably on mobile phones and lower-bandwidth connections.',
        },
        {
          num: '04',
          title: 'Clear employment boundaries',
          desc: 'Every listing visibly states whether the candidate is a Maraki-managed employee or an independent worker.',
        },
      ],
      howTitle: 'How Maraki works',
      howSteps: [
        {
          num: '01',
          title: 'Share your household need',
          desc: 'Tell us the role, schedule, location, and whether you prefer a managed employee or an independent worker.',
        },
        {
          num: '02',
          title: 'Private review & matching',
          desc: 'Our team reviews active profiles and confirms availability before introducing suitable candidates.',
        },
        {
          num: '03',
          title: 'Interview & agreement',
          desc: 'Meet candidates privately and align on duties, schedule, compensation, and household expectations.',
        },
        {
          num: '04',
          title: 'Ongoing support',
          desc: 'For managed placements, Maraki stays reachable for follow-ups, shift coordination, and feedback.',
        },
      ],
      trustTitle: 'Trust, privacy & verification standards',
      trustDesc:
        'Safety begins with honest records. Every profile submitted to Maraki remains private in pending review until an administrator evaluates submitted details.',
      trustBullets: [
        'Zero public exposure of personal phone numbers or home addresses',
        'Documented admin audit trail for identity, reference, and training checks',
        'Explicit role distinction between managed staff and independent workers',
      ],
      testimonialsTitle: 'Client feedback',
      testimonialsNote:
        'No fabricated reviews are published. Real verified client testimonials will appear here after Phase 1 launch.',
      contactTitle: 'Speak with Maraki',
      contactSubtitle:
        'Contact details below are placeholders until the business owner confirms official phone, WhatsApp, email, and office details.',
    },
    common: {
      loading: 'Loading...',
      errorTitle: 'Something went wrong',
      retry: 'Try again',
      submit: 'Submit',
      submitting: 'Submitting...',
      cancel: 'Cancel',
      save: 'Save changes',
      delete: 'Delete',
      approve: 'Approve',
      reject: 'Reject',
      backHome: 'Back to Home',
      placeholderNotice: 'Placeholder — pending owner confirmation',
      required: 'Required',
      optional: 'Optional',
      demoLabel: 'Demo profile',
      managedBadge: 'Maraki-Managed Employee',
      independentBadge: 'Independent Marketplace Worker',
      unverified: 'Not yet verified',
      pendingReview: 'Review pending',
      verified: 'Verified',
      fullTime: 'Full-time',
      partTime: 'Part-time',
      liveIn: 'Live-in',
      shiftBased: 'Shift-based',
      yearsExp: 'yrs experience',
      requestStaff: 'Inquire about this role',
      viewProfile: 'View summary',
      close: 'Close',
      signInRequired: 'Please sign in to access this page.',
      signInGoogle: 'Continue with Google',
    },
    footer: {
      tagline:
        'Trusted domestic staffing, residential security, and transparent worker connections in Ethiopia.',
      colServices: 'Services',
      colCompany: 'Company',
      colLegal: 'Legal & Access',
      colContact: 'Contact (Pending)',
      copyright: '© 2026 Maraki Domestic & Security Services. All rights reserved.',
      phaseNotice: 'Phase 4 growth, AI & automation platform',
    },
  },
  am: {
    brand: 'ማራኪ',
    brandFull: 'ማራኪ የቤት ውስጥና የደህንነት አገልግሎቶች',
    nav: {
      services: 'አገልግሎቶች',
      findWorker: 'ሠራተኛ ይፈልጉ',
      apply: 'ያመልክቱ',
      pricing: 'ዋጋ',
      contact: 'ያግኙን',
      hireStaff: 'ሠራተኛ ይቅጠሩ',
      about: 'ስለ ማራኪ',
      domestic: 'የቤት ውስጥ ሠራተኞች',
      security: 'የመኖሪያ ደህንነት',
      training: 'ስልጠና ማዕከል',
      howItWorks: 'እንዴት ይሰራል',
      faq: 'ጥያቄዎች',
      privacy: 'የግላዊነት ፖሊሲ',
      terms: 'ውሎች እና ሁኔታዎች',
      login: 'ግባ',
      register: 'ተመዝገብ',
      workerProfile: 'የሠራተኛ መገለጫ',
      admin: 'አስተዳዳሪ',
      signOut: 'ውጣ',
    },
    hero: {
      eyebrow: 'ኢትዮጵያ · የቤት ውስጥ ሠራተኞችና የመኖሪያ ደህንነት',
      headline: 'ለኢትዮጵያዊ ቤትዎ አስተማማኝ እንክብካቤና ጥበቃ።',
      subheadline:
        'ማራኪ ቤተሰቦችን ከሚተዳደሩ የቤት ውስጥ ሠራተኞች፣ የመኖሪያ ደህንነት ሠራተኞች እና ከተገመገሙ የግል ባለሙያዎች ጋር በግልጽነትና በከፍተኛ ግላዊነት ያገናኛል።',
      ctaHire: 'ሠራተኛ ይቅጠሩ',
      ctaApply: 'ለሥራ ያመልክቱ',
      ctaExplore: 'የሠራተኞችን ዝርዝር ይመልከቱ',
    },
    model: {
      title: 'ሁለት ግልጽ የቅጥር አማራጮች',
      subtitle:
        'ማራኪ ግልጽ ድብልቅ አሠራርን ይከተላል። የግል የገበያ መድረክ ሠራተኞችን እንደ ማራኪ ሠራተኛ በፍጹም አናቀርብም።',
      managedTitle: 'ቀጥተኛ ምልመላና የሚተዳደር ቅጥር',
      managedLabel: 'በማራኪ የሚተዳደር ሠራተኛ',
      managedDesc:
        'በማራኪ በቀጥታ ተመልምለው፣ ተደራጅተውና በግልጽ የአገልግሎት ውል ለቤተሰቦች የሚመደቡ ሠራተኞች።',
      managedPoints: [
        'በማራኪ በቀጥታ የተመለመሉና ቃለ መጠይቅ ያደረጉ',
        'የተቀናጀ ምትክና ቀጣይነት ያለው ክትትል',
        'በጽሑፍ የተቀመጠ የሥራ ድርሻና የሰዓት አሠራር',
      ],
      independentTitle: 'ዲጂታል የሠራተኞች ገበያ',
      independentLabel: 'የግል የገበያ መድረክ ሠራተኛ',
      independentDesc:
        'መገለጫቸውን አቅርበው ከጸደቀ በኋላ ከአሠሪዎች ጋር በቀጥታ የሚገናኙ የግል ባለሙያዎች።',
      independentPoints: [
        'በግልጽ «የግል ሠራተኛ» ተብለው ይለያሉ — የማራኪ ሠራተኞች አይደሉም',
        'መገለጫዎች በአስተዳዳሪ እስኪጸድቁ ድረስ በግል ይቆያሉ',
        'የግል ስልክ ቁጥርና አድራሻ በህዝብ ገጽ ላይ አይታይም',
      ],
    },
    home: {
      domesticTitle: 'የቤት ውስጥ ሠራተኞች አገልግሎት',
      domesticSubtitle:
        'በአዲስ አበባና በተለያዩ የኢትዮጵያ ከተሞች ለሚገኙ ቤተሰቦች የተዘጋጀ አስተማማኝ ድጋፍ።',
      securityTitle: 'የመኖሪያ ደህንነት አገልግሎቶች',
      securitySubtitle:
        'ለመኖሪያ ቤቶችና ለግቢዎች የሰከነ፣ ሥነ-ምግባር ያለው የበር ቁጥጥርና የንብረት ጥበቃ።',
      viewAllDomestic: 'የቤት ውስጥ አገልግሎቶችን ይመልከቱ',
      viewAllSecurity: 'የደህንነት አገልግሎቶችን ይመልከቱ',
      featuredTitle: 'የሠራተኞች ዝርዝር ቅድመ-እይታ',
      featuredSubtitle:
        'ማራኪ የሚተዳደሩ ሠራተኞችንና የግል ሠራተኞችን እንዴት እንደሚለይ የሚያሳይ የናሙና እይታ።',
      demoBanner:
        'የናሙና እይታ ብቻ፡ ምንም እውነተኛ የሠራተኛ ስልክ ወይም አድራሻ አልተካተተም፤ ምርመራ ሳይጠናቀቅ «የተረጋገጠ» አይባልም።',
      whyTitle: 'ቤተሰቦች ማራኪን የሚመርጡበት ምክንያት',
      whyItems: [
        {
          num: '01',
          title: 'እውነተኛ የማረጋገጫ ሁኔታ',
          desc: 'በተፈቀደለት አስተዳዳሪ ሳይረጋገጥና ሳይመዘገብ ማንኛውንም ሠራተኛ «ፈቃድ ያለው» ወይም «የተረጋገጠ» አንልም።',
        },
        {
          num: '02',
          title: 'ጥብቅ የግላዊነት ጥበቃ',
          desc: 'ስልክ ቁጥሮች፣ የመኖሪያ አድራሻዎች፣ መታወቂያዎች እና ሲቪዎች በህዝብ ገጾች ላይ አይወጡም።',
        },
        {
          num: '03',
          title: 'በሁለት ቋንቋ (አማርኛና እንግሊዝኛ)',
          desc: 'በስልክና በዝቅተኛ ኢንተርኔት ፍጥነት በፍጥነት እንዲከፈት ተደርጎ የተገነባ።',
        },
        {
          num: '04',
          title: 'ግልጽ የቅጥር ልዩነት',
          desc: 'እያንዳንዱ መገለጫ ሠራተኛው የማራኪ ሠራተኛ ወይም የግል ሠራተኛ መሆኑን በግልጽ ያሳያል።',
        },
      ],
      howTitle: 'ማራኪ እንዴት ይሰራል',
      howSteps: [
        {
          num: '01',
          title: 'ፍላጎትዎን ያጋሩ',
          desc: 'የሚፈልጉትን የሥራ ዓይነት፣ ሰዓት፣ አካባቢ እና የሚተዳደር ወይም የግል ሠራተኛ ምርጫዎን ይንገሩን።',
        },
        {
          num: '02',
          title: 'ግል ግምገማና ማዛመድ',
          desc: 'ቡድናችን ዝግጁ መገለጫዎችን ገምግሞ ተስማሚ ዕጩዎችን ያረጋግጣል።',
        },
        {
          num: '03',
          title: 'ቃለ መጠይቅና ስምምነት',
          desc: 'ዕጩዎችን በግል ተገናኝተው የሥራ ድርሻ፣ ሰዓት እና ክፍያ ይስማማሉ።',
        },
        {
          num: '04',
          title: 'ቀጣይነት ያለው ድጋፍ',
          desc: 'በማራኪ ለሚተዳደሩ ቅጥሮች ማራኪ ለክትትልና ለፈረቃ ቅንጅት ዝግጁ ይሆናል።',
        },
      ],
      trustTitle: 'እምነት፣ ግላዊነትና የማረጋገጫ መስፈርቶች',
      trustDesc:
        'ደህንነት የሚጀምረው በእውነተኛ መረጃ ነው። እያንዳንዱ መገለጫ በአስተዳዳሪ እስኪገመገም በግል ይቆያል።',
      trustBullets: [
        'የግል ስልክ ቁጥርና አድራሻ በህዝብ ገጽ ላይ በፍጹም አይታይም',
        'ለመታወቂያ፣ ለዋስትናና ለስልጠና የተመዘገበ የአስተዳዳሪ ኦዲት',
        'በሚተዳደሩና በግል ሠራተኞች መካከል ግልጽ የሆነ መለያ',
      ],
      testimonialsTitle: 'የደንበኞች አስተያየት',
      testimonialsNote:
        'ምንም የተፈጠሩ አስተያየቶች አይታተሙም። ትክክለኛ የደንበኞች ምስክርነቶች ከምዕራፍ 1 ጅምር በኋላ እዚህ ይታያሉ።',
      contactTitle: 'ማራኪን ያግኙ',
      contactSubtitle:
        'ከዚህ በታች ያሉት የመገኛ አድራሻዎች ባለቤቱ ትክክለኛውን ስልክ፣ ዋትስአፕ፣ ኢሜይልና ቢሮ እስኪያረጋግጥ ድረስ ጊዜያዊ ናቸው።',
    },
    common: {
      loading: 'በመጫን ላይ...',
      errorTitle: 'ችግር አጋጥሟል',
      retry: 'እንደገና ይሞክሩ',
      submit: 'ላክ',
      submitting: 'በመላክ ላይ...',
      cancel: 'ሰርዝ',
      save: 'ለውጦችን አስቀምጥ',
      delete: 'አጥፋ',
      approve: 'አጽድቅ',
      reject: 'ውድቅ አድርግ',
      backHome: 'ወደ መነሻ ተመለስ',
      placeholderNotice: 'ጊዜያዊ — የባለቤቱን ማረጋገጫ ይጠብቃል',
      required: 'አስፈላጊ',
      optional: 'አማራጭ',
      demoLabel: 'የናሙና መገለጫ',
      managedBadge: 'በማራኪ የሚተዳደር ሠራተኛ',
      independentBadge: 'የግል የገበያ መድረክ ሠራተኛ',
      unverified: 'ገና አልተረጋገጠም',
      pendingReview: 'ግምገማ ላይ',
      verified: 'የተረጋገጠ',
      fullTime: 'ሙሉ ጊዜ',
      partTime: 'ትርፍ ጊዜ',
      liveIn: 'አዳሪ',
      shiftBased: 'በፈረቃ',
      yearsExp: 'ዓመት ልምድ',
      requestStaff: 'ስለዚህ ሥራ ይጠይቁ',
      viewProfile: 'ማጠቃለያ ይመልከቱ',
      close: 'ዝጋ',
      signInRequired: 'ይህን ገጽ ለማየት እባክዎ ይግቡ።',
      signInGoogle: 'በGoogle ይቀጥሉ',
    },
    footer: {
      tagline:
        'በኢትዮጵያ አስተማማኝ የቤት ውስጥ ሠራተኞች፣ የመኖሪያ ደህንነትና ግልጽ የሥራ ትስስር።',
      colServices: 'አገልግሎቶች',
      colCompany: 'ድርጅቱ',
      colLegal: 'ሕግና መግቢያ',
      colContact: 'ያግኙን (ጊዜያዊ)',
      copyright: '© 2026 ማራኪ የቤት ውስጥና የደህንነት አገልግሎቶች። መብቱ በሕግ የተጠበቀ ነው።',
      phaseNotice: 'ምዕራፍ 4 እድገት፣ AI እና አውቶሜሽን መድረክ',
    },
  },
};
