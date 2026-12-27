import type {
  AutomationSettings,
  MarketingTemplateRecord,
  RecruitmentStage,
  ReferralSettings,
  ServiceLocationRecord,
  StaffRole,
  WhatsAppTemplateRecord,
} from './phase4Types';

export const DEFAULT_AUTOMATION_SETTINGS: AutomationSettings = {
  aiMatching: true,
  recruitmentReminders: true,
  socialDraftGeneration: true,
  socialPublishingIntegration: false,
  whatsappIntegration: false,
  crmReminders: true,
  referralProgram: true,
  branchManagement: false,
  automatedAnalyticsReports: true,
};

export const DEFAULT_REFERRAL_SETTINGS: ReferralSettings = {
  enabled: true,
  employerRewardEtb: 500,
  workerRewardEtb: 300,
  maxRewardsPerUser: 10,
  requireVerifiedCompletion: true,
  eligibilityNoteEn:
    'Rewards are only issued after administrator verification and a completed, non-duplicate placement. Never auto-disbursed.',
  eligibilityNoteAm:
    'ሽልማቶች የሚሰጡት በአስተዳዳሪ ማረጋገጫ እና ከተጠናቀቀ ህጋዊ ቅጥር በኋላ ብቻ ነው። በራስ-ሰር ክፍያ አይፈጸምም።',
};

export const RECRUITMENT_STAGES: Array<{
  id: RecruitmentStage;
  order: number;
  labelEn: string;
  labelAm: string;
  requiresHumanGate?: 'contract' | 'payment';
}> = [
  { id: 'job_request_received', order: 1, labelEn: 'Job Request Received', labelAm: 'የሥራ ጥያቄ ደርሷል' },
  { id: 'requirements_reviewed', order: 2, labelEn: 'Requirements Reviewed', labelAm: 'መስፈርቶች ተገምግመዋል' },
  { id: 'suitable_candidates_identified', order: 3, labelEn: 'Suitable Candidates Identified', labelAm: 'ተስማሚ ዕጩዎች ተለይተዋል' },
  { id: 'candidate_contacted', order: 4, labelEn: 'Candidate Contacted', labelAm: 'ዕጩ ተገናኝቷል' },
  { id: 'interview_scheduled', order: 5, labelEn: 'Interview Scheduled', labelAm: 'ቃለ-መጠይቅ ተይዟል' },
  { id: 'interview_completed', order: 6, labelEn: 'Interview Completed', labelAm: 'ቃለ-መጠይቅ ተጠናቋል' },
  { id: 'employer_decision', order: 7, labelEn: 'Employer Decision', labelAm: 'የአሠሪ ውሳኔ' },
  {
    id: 'contract_preparation',
    order: 8,
    labelEn: 'Contract Preparation',
    labelAm: 'የውል ዝግጅት',
    requiresHumanGate: 'contract',
  },
  {
    id: 'payment_process',
    order: 9,
    labelEn: 'Payment Process',
    labelAm: 'የክፍያ ሂደት',
    requiresHumanGate: 'payment',
  },
  { id: 'placement_completed', order: 10, labelEn: 'Placement Completed', labelAm: 'ቅጥር ተጠናቋል' },
  {
    id: 'followup_satisfaction_review',
    order: 11,
    labelEn: 'Follow-up & Satisfaction Review',
    labelAm: 'ክትትልና የእርካታ ግምገማ',
  },
];

export const STAFF_ROLE_META: Record<
  StaffRole,
  { labelEn: string; labelAm: string; descEn: string; allowedTabs: string[] }
> = {
  super_admin: {
    labelEn: 'Super Admin',
    labelAm: 'ዋና አስተዳዳሪ',
    descEn: 'Full nationwide oversight, automation settings, branch creation, and financial controls.',
    allowedTabs: ['*'],
  },
  branch_manager: {
    labelEn: 'Branch Manager',
    labelAm: 'የቅርንጫፍ ሥራ አስኪያጅ',
    descEn: 'Scoped strictly to assigned branch workers, hiring requests, pipeline, CRM, and reports.',
    allowedTabs: [
      'overview', 'workers', 'requests', 'interviews', 'pipeline',
      'crm', 'analytics', 'locations', 'reports', 'matching', 'applications', 'inquiries',
    ],
  },
  recruitment_officer: {
    labelEn: 'Recruitment Officer',
    labelAm: 'የምልመላ ባለሙያ',
    descEn: 'Manages worker approvals, AI matching, interviews, pipeline stages, and applications.',
    allowedTabs: ['overview', 'workers', 'requests', 'interviews', 'pipeline', 'matching', 'applications', 'training'],
  },
  finance_officer: {
    labelEn: 'Finance Officer',
    labelAm: 'የፋይናንስ ባለሙያ',
    descEn: 'Manages payment models, transactions, refunds, payouts, referrals, and financial analytics.',
    allowedTabs: ['overview', 'payments', 'contracts', 'referrals', 'analytics'],
  },
  customer_support: {
    labelEn: 'Customer Support',
    labelAm: 'የደንበኞች ድጋፍ',
    descEn: 'Handles inquiries, CRM tickets, WhatsApp drafts, reviews, and replacements.',
    allowedTabs: ['overview', 'inquiries', 'crm', 'whatsapp', 'reports', 'reviews', 'replacements'],
  },
};

/**
 * Ethiopian Geographic Expansion Hierarchy.
 * Stage 1 (Addis Ababa) starts ACTIVE for launch.
 * Stage 2 (Major Cities) and Stage 3 (Nationwide Regions) start INACTIVE until activated by Super Admin.
 */
export const ETHIOPIA_LOCATION_SEED: ServiceLocationRecord[] = [
  // Stage 1: Addis Ababa (ACTIVE)
  { id: 'aa-bole', region: 'Addis Ababa', regionAm: 'አዲስ አበባ', zone: 'Addis Ababa', city: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCity: 'Bole', subCityAm: 'ቦሌ', woreda: 'Woreda 03', neighborhood: 'Bole Medhanialem', stage: 'stage_1_addis', active: true },
  { id: 'aa-yeka', region: 'Addis Ababa', regionAm: 'አዲስ አበባ', zone: 'Addis Ababa', city: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCity: 'Yeka', subCityAm: 'የካ', woreda: 'Woreda 08', neighborhood: 'CMC / Megenagna', stage: 'stage_1_addis', active: true },
  { id: 'aa-kirkos', region: 'Addis Ababa', regionAm: 'አዲስ አበባ', zone: 'Addis Ababa', city: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCity: 'Kirkos', subCityAm: 'ቂርቆስ', woreda: 'Woreda 04', neighborhood: 'Kazanchis / Olympia', stage: 'stage_1_addis', active: true },
  { id: 'aa-arada', region: 'Addis Ababa', regionAm: 'አዲስ አበባ', zone: 'Addis Ababa', city: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCity: 'Arada', subCityAm: 'አራዳ', woreda: 'Woreda 06', neighborhood: 'Piassa / 4 Kilo', stage: 'stage_1_addis', active: true },
  { id: 'aa-lideta', region: 'Addis Ababa', regionAm: 'አዲስ አበባ', zone: 'Addis Ababa', city: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCity: 'Lideta', subCityAm: 'ልደታ', woreda: 'Woreda 07', neighborhood: 'Mexico / Torhailoch', stage: 'stage_1_addis', active: true },
  { id: 'aa-nifas-silk', region: 'Addis Ababa', regionAm: 'አዲስ አበባ', zone: 'Addis Ababa', city: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCity: 'Nifas Silk-Lafto', subCityAm: 'ንፋስ ስልክ ላፍቶ', woreda: 'Woreda 05', neighborhood: 'Sarbet / Jemo', stage: 'stage_1_addis', active: true },
  { id: 'aa-kolfe', region: 'Addis Ababa', regionAm: 'አዲስ አበባ', zone: 'Addis Ababa', city: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCity: 'Kolfe Keranio', subCityAm: 'ኮልፌ ቀራኒዮ', woreda: 'Woreda 09', neighborhood: 'Ayertena / Bethel', stage: 'stage_1_addis', active: true },
  { id: 'aa-gullele', region: 'Addis Ababa', regionAm: 'አዲስ አበባ', zone: 'Addis Ababa', city: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCity: 'Gullele', subCityAm: 'ጉለሌ', woreda: 'Woreda 02', neighborhood: 'Shiro Meda / Addisu Gebeya', stage: 'stage_1_addis', active: true },
  { id: 'aa-akaky', region: 'Addis Ababa', regionAm: 'አዲስ አበባ', zone: 'Addis Ababa', city: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCity: 'Akaky Kaliti', subCityAm: 'አቃቂ ቃሊቲ', woreda: 'Woreda 01', neighborhood: 'Kality / Gelan', stage: 'stage_1_addis', active: true },
  { id: 'aa-addis-ketema', region: 'Addis Ababa', regionAm: 'አዲስ አበባ', zone: 'Addis Ababa', city: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCity: 'Addis Ketema', subCityAm: 'አዲስ ከተማ', woreda: 'Woreda 04', neighborhood: 'Merkato / Autobus Tera', stage: 'stage_1_addis', active: true },
  { id: 'aa-lemi-kura', region: 'Addis Ababa', regionAm: 'አዲስ አበባ', zone: 'Addis Ababa', city: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCity: 'Lemi Kura', subCityAm: 'ለሚ ኩራ', woreda: 'Woreda 10', neighborhood: 'Ayat / Summit', stage: 'stage_1_addis', active: true },

  // Stage 2: Major Ethiopian Cities (INACTIVE by default)
  { id: 'or-adama', region: 'Oromia', regionAm: 'ኦሮሚያ', zone: 'East Shewa', city: 'Adama', cityAm: 'አዳማ', subCity: 'Bole / Central', woreda: 'Woreda 01', neighborhood: 'Posta Bet', stage: 'stage_2_major_cities', active: false, notes: 'Planned Stage 2 expansion.' },
  { id: 'or-bishoftu', region: 'Oromia', regionAm: 'ኦሮሚያ', zone: 'East Shewa', city: 'Bishoftu', cityAm: 'ቢሾፍቱ', subCity: 'Central', woreda: 'Woreda 01', neighborhood: 'Babogaya Area', stage: 'stage_2_major_cities', active: false, notes: 'Planned Stage 2 expansion.' },
  { id: 'am-bahir-dar', region: 'Amhara', regionAm: 'አማራ', zone: 'West Gojjam', city: 'Bahir Dar', cityAm: 'ባህር ዳር', subCity: 'Fasilo', woreda: 'Kebele 04', neighborhood: 'Lake Tana Shore', stage: 'stage_2_major_cities', active: false, notes: 'Planned Stage 2 expansion.' },
  { id: 'si-hawassa', region: 'Sidama', regionAm: 'ሲዳማ', zone: 'Hawassa City', city: 'Hawassa', cityAm: 'ሀዋሳ', subCity: 'Tabor', woreda: 'Kebele 02', neighborhood: 'Piassa / Piazza', stage: 'stage_2_major_cities', active: false, notes: 'Planned Stage 2 expansion.' },
  { id: 'ti-mekelle', region: 'Tigray', regionAm: 'ትግራይ', zone: 'Mekelle Special', city: 'Mekelle', cityAm: 'መቀሌ', subCity: 'Kedamay Weyane', woreda: 'Central', neighborhood: 'Romanat', stage: 'stage_2_major_cities', active: false, notes: 'Planned Stage 2 expansion.' },
  { id: 'dd-dire-dawa', region: 'Dire Dawa', regionAm: 'ድሬዳዋ', zone: 'Dire Dawa', city: 'Dire Dawa', cityAm: 'ድሬዳዋ', subCity: 'Kezira', woreda: 'Kebele 02', neighborhood: 'Kezira Center', stage: 'stage_2_major_cities', active: false, notes: 'Planned Stage 2 expansion.' },
  { id: 'am-gondar', region: 'Amhara', regionAm: 'አማራ', zone: 'Central Gondar', city: 'Gondar', cityAm: 'ጎንደር', subCity: 'Arada', woreda: 'Kebele 06', neighborhood: 'Piassa', stage: 'stage_2_major_cities', active: false, notes: 'Planned Stage 2 expansion.' },
  { id: 'or-jimma', region: 'Oromia', regionAm: 'ኦሮሚያ', zone: 'Jimma', city: 'Jimma', cityAm: 'ጅማ', subCity: 'Central', woreda: 'Kebele 01', neighborhood: 'Merkato Area', stage: 'stage_2_major_cities', active: false, notes: 'Planned Stage 2 expansion.' },

  // Stage 3: Nationwide Regions (INACTIVE by default)
  { id: 'so-jigjiga', region: 'Somali', regionAm: 'ሶማሌ', zone: 'Fafan', city: 'Jigjiga', cityAm: 'ጅግጅጋ', subCity: 'Central', woreda: 'Woreda 01', neighborhood: 'Main Avenue', stage: 'stage_3_nationwide', active: false },
  { id: 'af-semera', region: 'Afar', regionAm: 'አፋር', zone: 'Awsi Rasu', city: 'Semera', cityAm: 'ሰመራ', subCity: 'Central', woreda: 'Woreda 01', neighborhood: 'Regional Center', stage: 'stage_3_nationwide', active: false },
  { id: 'bg-assosa', region: 'Benishangul-Gumuz', regionAm: 'ቤኒሻንጉል ጉሙዝ', zone: 'Assosa', city: 'Assosa', cityAm: 'አሶሳ', subCity: 'Central', woreda: 'Woreda 01', neighborhood: 'Center', stage: 'stage_3_nationwide', active: false },
  { id: 'ga-gambela', region: 'Gambela', regionAm: 'ጋምቤላ', zone: 'Anywaa', city: 'Gambela', cityAm: 'ጋምቤላ', subCity: 'Central', woreda: 'Woreda 01', neighborhood: 'Center', stage: 'stage_3_nationwide', active: false },
  { id: 'ha-harar', region: 'Harari', regionAm: 'ሀረሪ', zone: 'Harari', city: 'Harar', cityAm: 'ሀረር', subCity: 'Abadir', woreda: 'Woreda 01', neighborhood: 'Jugol / Arategna', stage: 'stage_3_nationwide', active: false },
  { id: 'se-arba-minch', region: 'South Ethiopia', regionAm: 'ደቡብ ኢትዮጵያ', zone: 'Gamo', city: 'Arba Minch', cityAm: 'አርባ ምንጭ', subCity: 'Sikela', woreda: 'Woreda 01', neighborhood: 'Sikela Center', stage: 'stage_3_nationwide', active: false },
  { id: 'ce-hosanna', region: 'Central Ethiopia', regionAm: 'ማዕከላዊ ኢትዮጵያ', zone: 'Hadiya', city: 'Hosanna', cityAm: 'ሆሳዕና', subCity: 'Central', woreda: 'Woreda 01', neighborhood: 'Sech Duna', stage: 'stage_3_nationwide', active: false },
  { id: 'sw-bonga', region: 'Southwest Ethiopia', regionAm: 'ደቡብ ምዕራብ ኢትዮጵያ', zone: 'Kaffa', city: 'Bonga', cityAm: 'ቦንጋ', subCity: 'Central', woreda: 'Woreda 01', neighborhood: 'Town Center', stage: 'stage_3_nationwide', active: false },
];

export const DEFAULT_MARKETING_TEMPLATES: MarketingTemplateRecord[] = [
  {
    id: 'tpl-domestic-managed',
    name: 'Domestic Staffing — Managed Service',
    platform: 'facebook',
    sourceType: 'service',
    captionEn:
      'Looking for dependable household support in Addis Ababa? Maraki Domestic & Security Services connects families with interviewed Maraki-Managed employees and approved independent professionals—always transparently labelled.',
    captionAm:
      'በአዲስ አበባ አስተማማኝ የቤት ውስጥ ሠራተኛ ይፈልጋሉ? ማራኪ ቤተሰቦችን በግልጽነት ከሚተዳደሩ ሠራተኞች እና ከጸደቁ የግል ባለሙያዎች ጋር ያገናኛል።',
    promoTextEn: 'Start with a private household request today.',
    promoTextAm: 'ዛሬውኑ በግልጽ የቅጥር ጥያቄ ይጀምሩ።',
    hashtags: ['#MarakiEthiopia', '#AddisAbaba', '#DomesticStaff', '#TrustedHomes', '#Ethiopia'],
    active: true,
  },
  {
    id: 'tpl-security-residential',
    name: 'Residential Security Awareness',
    platform: 'telegram',
    sourceType: 'service',
    captionEn:
      'Calm, disciplined gate access and residential protection for homes and family compounds in Addis Ababa. Request a Maraki-Managed security officer with clear written terms.',
    captionAm:
      'ለመኖሪያ ቤቶች እና ግቢዎች የሰከነ እና ሥነ-ምግባር ያለው የበር ቁጥጥርና የንብረት ጥበቃ በአዲስ አበባ። ግልጽ የጽሑፍ ውል ያለው የማራኪ ሠራተኛ ይጠይቁ።',
    promoTextEn: 'Verified status is shown only after completed admin checks.',
    promoTextAm: 'የተረጋገጠ ሁኔታ የሚታየው የአስተዳዳሪ ምርመራ ከተጠናቀቀ በኋላ ብቻ ነው።',
    hashtags: ['#MarakiSecurity', '#ResidentialSecurity', '#AddisAbaba', '#SafeHomes'],
    active: true,
  },
  {
    id: 'tpl-worker-recruitment',
    name: 'Independent Worker Recruitment Call',
    platform: 'tiktok',
    sourceType: 'job',
    captionEn:
      'Experienced housekeeper, nanny, cook, driver, or residential guard in Addis Ababa? Create your Maraki profile privately. Personal contact details are never exposed publicly.',
    captionAm:
      'በአዲስ አበባ ልምድ ያለዎት የቤት ሠራተኛ፣ ሞግዚት፣ ምግብ አብሳይ፣ ሾፌር ወይም የጥበቃ ሠራተኛ ነዎት? መገለጫዎን በግላዊነት ያስመዝግቡ። ስልክ ቁጥርዎ በህዝብ ገጽ አይታይም።',
    promoTextEn: 'Apply online in English or Amharic.',
    promoTextAm: 'በአማርኛ ወይም በእንግሊዝኛ በመስመር ላይ ያመልክቱ።',
    hashtags: ['#EthiopiaJobs', '#AddisAbabaJobs', '#MarakiCareers', '#ApplyNow'],
    active: true,
  },
];

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplateRecord[] = [
  {
    id: 'wa-inquiry-ack',
    name: 'Employer Inquiry Acknowledgment',
    purpose: 'inquiry_ack',
    language: 'both',
    bodyEn:
      'Hello {{name}}, thank you for contacting Maraki Domestic & Security Services. Your inquiry (Ref: {{ref}}) has been logged for review. Our Addis Ababa team will respond during business hours.',
    bodyAm:
      'ሰላም {{name}}፣ ማራኪ የቤት ውስጥና የደህንነት አገልግሎቶችን ስላገኙን እናመሰግናለን። ጥያቄዎ (መለያ፡ {{ref}}) ለግምገማ ተመዝግቧል።',
    metaApprovalStatus: 'approved_local_draft',
  },
  {
    id: 'wa-app-received',
    name: 'Worker Application Received',
    purpose: 'application_received',
    language: 'both',
    bodyEn:
      'Hello {{name}}, we received your job application for {{role}}. Your profile stays private while our administrators complete review.',
    bodyAm:
      'ሰላም {{name}}፣ ለ{{role}} ያቀረቡት ማመልከቻ ደርሶናል። የአስተዳዳሪ ግምገማ እስኪጠናቀቅ መረጃዎ በግል ይቆያል።',
    metaApprovalStatus: 'approved_local_draft',
  },
  {
    id: 'wa-interview-reminder',
    name: 'Interview Schedule Reminder',
    purpose: 'interview_reminder',
    language: 'both',
    bodyEn:
      'Reminder from Maraki: Your interview for {{role}} is scheduled on {{date}} at {{time}} ({{method}}). Please confirm inside your dashboard.',
    bodyAm:
      'የማራኪ ማስታወሻ፡ ለ{{role}} ያለዎት ቃለ-መጠይቅ በ{{date}} ከ{{time}} ({{method}}) ተይዟል። እባክዎ በዳሽቦርድዎ ያረጋግጡ።',
    metaApprovalStatus: 'approved_local_draft',
  },
  {
    id: 'wa-hiring-update',
    name: 'Hiring Request Status Update',
    purpose: 'hiring_update',
    language: 'both',
    bodyEn:
      'Maraki update: Your hiring request for {{role}} has moved to status "{{status}}". Sign in to view details securely.',
    bodyAm:
      'የማራኪ ማሻሻያ፡ ለ{{role}} የላኩት የቅጥር ጥያቄ ወደ «{{status}}» ተሸጋግሯል። ዝርዝሩን በዳሽቦርድዎ ይመልከቱ።',
    metaApprovalStatus: 'approved_local_draft',
  },
  {
    id: 'wa-support-reply',
    name: 'Customer Support Follow-up',
    purpose: 'support_reply',
    language: 'both',
    bodyEn:
      'Hello {{name}}, regarding support ticket {{ref}}: {{message}} Reply here or open your Maraki dashboard for next steps.',
    bodyAm:
      'ሰላም {{name}}፣ ስለ ድጋፍ ጥያቄ {{ref}}፡ {{message}} ለቀጣይ እርምጃ በዳሽቦርድዎ ይመልከቱ።',
    metaApprovalStatus: 'approved_local_draft',
  },
];
