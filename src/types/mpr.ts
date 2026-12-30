export type ReportStatus = 'draft' | 'submitted' | 'reviewed' | 'returned';

export interface Beneficiaries {
  scM: number;
  scF: number;
  stM: number;
  stF: number;
  obcM: number;
  obcF: number;
  otherM: number;
  otherF: number;
}

export interface OftRow {
  id: string;
  title: string;
  cropVariety: string;
  dateExecution: string;
  dateCompletion: string;
  areaHectares: string;
  venue: string;
  beneficiaries: Beneficiaries;
  objectives: string; // max 400
  aboutEvent: string; // max 1000
  beneficiaryName: string;
}

export interface FldRow {
  id: string;
  title: string;
  fldCount: string;
  dateExecution: string;
  dateCompletion: string;
  areaHectares: string;
  venue: string;
  beneficiaries: Beneficiaries;
  objectives: string; // max 400
  aboutEvent: string; // max 1000
  beneficiaryName: string;
}

export interface FieldDayRow {
  id: string;
  activity: 'Field Day' | 'Kissan Gosthi';
  noOfActivity: string;
  beneficiaries: Beneficiaries;
  venue: string;
  dateOfVisit: string;
  objectives: string;
  aboutEvent: string;
  beneficiaryName: string;
}

export interface DiagnosticRow {
  id: string;
  particulars: "Scientist's Visit to Farmers' Fields" | "Farmers' Visit to KVK";
  venue: string;
  beneficiaries: Beneficiaries;
  dateOfVisit: string;
  objectives: string;
  aboutEvent: string;
  beneficiaryName: string;
}

export interface TrainingRow {
  id: string;
  trainees: 'PF/FW' | 'RY' | 'Extension Personnel';
  title: string;
  beneficiaries: Beneficiaries;
  date: string;
  venue: string;
  objectives: string;
  aboutEvent: string;
  beneficiaryName: string;
}

export interface SkillDevRow {
  id: string;
  title: string;
  date: string;
  venue: string;
  beneficiaries: Beneficiaries;
  noOfDays: string;
  objectives: string;
  aboutEvent: string;
  beneficiaryName: string;
}

export interface OtherExtensionRow {
  activity: string;
  no: string;
  venue: string;
  beneficiaries: Beneficiaries;
  extMale: number;
  extFemale: number;
  objectives: string;
  aboutEvent: string;
  beneficiaryName: string;
}

export interface OtherActivityRow {
  particulars: string;
  achievements: string;
}

export interface SampleAnalyzedRow {
  details: string;
  no: string;
  noOfFarmers: string;
  noOfVillages: string;
  amountRealized: string;
  beneficiaryName: string;
}

export interface MobileAdvisoryRow {
  id: string;
  farmerName: string;
  noOfAdvisories: string;
  msgContent: string;
  voiceMessage: string;
  typeCrop: string;
  typeLivestock: string;
  typeWeather: string;
  typeMarketing: string;
  typeAwareness: string;
  typeOtherEnterprises: string;
  typeAnyOther: string;
}

export interface SeedProducedRow {
  crop: string;
  cropBreedName: string;
  quantityQuintals: string;
  beneficiaries: Beneficiaries;
}

export interface SaplingProducedRow {
  crop: string;
  cropVarietyName: string;
  quantityNumbers: string;
  beneficiaries: Beneficiaries;
}

export interface LivestockRow {
  id: string;
  particulars: string;
  beneficiaries: Beneficiaries;
}

export interface SoilHealthRow {
  code: string;
  activity: string;
  isGroupHeader?: boolean;
  noOfPrograms: string;
  noOfParticipants: string;
  thematicAreas: string;
  venue: string;
  date: string;
  beneficiaryName: string;
}

export interface OtherEntryRow {
  id: string;
  title: string;
  date: string;
  venue: string;
  beneficiaries?: Beneficiaries;
  details: string; // max 1000
  remarks: string; // max 400
  beneficiaryName: string;
}

export interface MprSections {
  s1Oft: OftRow[];
  s2Fld: FldRow[];
  s3FieldDays: FieldDayRow[];
  s4Diagnostics: DiagnosticRow[];
  s5Trainings: TrainingRow[];
  s6SdpShort: SkillDevRow[];
  s7SdpLong: SkillDevRow[];
  s8OtherExtension: OtherExtensionRow[];
  s9OtherActivities: OtherActivityRow[];
  s10SamplesAnalyzed: SampleAnalyzedRow[];
  s11MobileAdvisory: MobileAdvisoryRow[];
  s12SeedProduced: SeedProducedRow[];
  s13SaplingsProduced: SaplingProducedRow[];
  s14Livestock: LivestockRow[];
  s15SoilHealth: SoilHealthRow[];
  s16Others: OtherEntryRow[];
}

export interface SummaryMetrics {
  totalBeneficiaries: number;
  totalMale: number;
  totalFemale: number;
  scTotal: number;
  stTotal: number;
  obcTotal: number;
  otherTotal: number;
  oftCount: number;
  fldCount: number;
  fieldDayCount: number;
  diagnosticCount: number;
  trainingCount: number;
  sdpShortCount: number;
  sdpLongCount: number;
  extensionCount: number;
  soilSamplesTested: number;
  smsSent: number;
  seedQuintals: number;
  saplingsCount: number;
  revenueRs: number;
}

export interface MonthlyReport {
  id: string;
  ownerId: string;
  ownerEmail: string;
  scientistName: string;
  discipline: string;
  year: number;
  month: number; // 1..12
  periodKey: string; // YYYY-MM
  periodLabel: string; // e.g., November 2026
  submissionDate: string; // YYYY-MM-DD
  status: ReportStatus;
  adminRemark?: string;
  summaryMetrics: SummaryMetrics;
  sections: MprSections;
  submittedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Scientist {
  id: string;
  name: string;
  email: string;
  discipline: string;
  designation?: string;
  phone?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  discipline: string;
  designation?: string;
  role: 'scientist';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReminderConfig {
  enabled: boolean;
  firstReminderDay: number;
  secondReminderDay: number;
  deadlineDay: number;
  sendHourIst: number;
  senderName: string;
  replyToEmail?: string;
  subjectTemplate: string;
  bodyTemplate: string;
  updatedAt?: unknown;
}

export interface ReminderLog {
  id: string;
  periodKey: string;
  periodLabel: string;
  recipientName: string;
  recipientEmail: string;
  deliveryMode: 'smtp' | 'mailto' | 'copy';
  status: 'sent' | 'failed' | 'drafted';
  triggerType: 'manual' | 'bulk_pending' | 'automated';
  subject: string;
  errorMessage?: string;
  createdBy: string;
  createdAt?: unknown;
}

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const DISCIPLINES = [
  'Agronomy',
  'Horticulture / Fruit Science',
  'Vegetable Science',
  'Plant Protection / Entomology',
  'Plant Pathology',
  'Soil Science',
  'Animal Science / Veterinary',
  'Home Science / Community Science',
  'Agricultural Extension',
  'Agricultural Engineering',
  'Fisheries',
  'Agroforestry',
  'Programme Coordinator / Head',
  'Other',
] as const;

export const SECTION_8_ACTIVITIES: string[] = [
  'Exposure Visits of farmers by KVK to other place',
  'Exposure visits of farmers at KVK',
  'Animal Camps',
  'Advisory/Consultancy Services',
  'Diagnostic / Scientific visit to farmers field',
  'Agricultural Camps',
  'Other result/Method Demonstrations',
  'Extension Literature Distributed',
  'Kissan Gosthi (Other Than FLDs)',
  'Field Days',
  'Farmer Scientist Interaction',
  'Technology Week',
  'Important Days',
  'Lecture Delivered',
  'Exhibitions',
  'Film Show',
  'Kisan Mela',
  'TV Mela',
  'Radio Talk',
  'Publications',
  'Extension Literature',
  'Magazines/Newsletter',
  'Papers/Articles',
  'Reports',
  'Press Releases',
  'Soil Sample Analyzed',
  'Other',
];

export const SECTION_9_PARTICULARS: string[] = [
  'Training Received by Staff of KVK (No.)',
  'Revenue Generated from Sale of Products (Rs.)',
];

export const SECTION_10_DETAILS: string[] = [
  'Soil Samples Tested',
  'Soil Health Card Issued',
];

export const CROP_CATEGORIES: string[] = ['Cereals', 'Oilseed', 'Pulses', 'Any Others'];

export const SECTION_15_ITEMS: Array<{
  code: string;
  activity: string;
  isGroupHeader?: boolean;
}> = [
  {
    code: '1',
    activity:
      'Training of Rural Youths/farmers in the areas of soil and water management at KVKs/SAUs and also in the collection of soil samples and its analysis at each of the identified soil testing Centers/KVKs.',
    isGroupHeader: true,
  },
  { code: '1.a', activity: 'Training to extension personnels' },
  { code: '1.b', activity: 'Advisories to Farmers' },
  { code: '1.c', activity: 'Any other intervention (GD, Sponsored Training)' },
  {
    code: '2',
    activity: 'Training of Rural Youths/Farmers in The Soil and Water Management at KVKs',
    isGroupHeader: true,
  },
  {
    code: '2.a',
    activity:
      'Training of Rural Youths/farmers in the areas of soil and water management at KVKs/SAUs and also in the collection of soil samples and its analysis at each of the identified soil testing centres/KVKs.',
  },
  {
    code: '2.b',
    activity: 'Numbers of soil samples collected and analyzed by each of the KVKs having soil and water labs',
  },
  {
    code: '3',
    activity: "Number of Demonstrations conducted in farmer's field on profitability of proven technologies",
  },
  {
    code: '4',
    activity: 'Animal Husbandry programmes technologies including feeding and management of animals',
    isGroupHeader: true,
  },
  { code: '4.a', activity: 'Training programmes organized' },
  { code: '4.b', activity: 'Demonstration conducted' },
  { code: '5', activity: 'Demonstration conducted', isGroupHeader: true },
  { code: '5.a', activity: 'Demonstrations on micro-irrigation' },
  { code: '5.b', activity: 'Demonstrations on water conservation practices' },
  { code: '6', activity: 'Training of Farmers', isGroupHeader: true },
  { code: '6.a', activity: 'Training of Farmers on Balanced Use of Fertilizer' },
  { code: '6.b', activity: 'Training of Farmers on Integrated Nutrient Management' },
  { code: '6.c', activity: 'Training of Farmers on Liquid Fertilizer' },
  { code: '7', activity: 'Promotional activity on organic farming', isGroupHeader: true },
  { code: '7.a', activity: 'OFT Completed during the month' },
  { code: '7.b', activity: 'Demonstrations on organic farming' },
  { code: '7.c', activity: 'Training on organic farming for farmers, farm women, rural youth' },
  { code: '7.d', activity: 'Training to extension personnels' },
  { code: '7.e', activity: 'Extension activities' },
  { code: '7.f', activity: 'Organic certification done' },
  { code: '7.g', activity: 'Any other promotional activity on organic farming' },
  { code: '8', activity: 'Swachh Bharat Abhiyan (Specify type of Activity)' },
  {
    code: '9',
    activity: 'Numbers of farmers provided information and advisors through various extension programmes',
  },
  { code: '10', activity: 'Numbers of SMSs sent by KVKs to farmers through Farmers Portal' },
];

export const SECTION_NAV = [
  { id: 'sec-meta', short: 'Header', title: 'Scientist & Reporting Period' },
  { id: 'sec-1', short: '1. OFT', title: 'On Farm Trials (OFT)' },
  { id: 'sec-2', short: '2. FLDs', title: 'Frontline Demonstrations' },
  { id: 'sec-3', short: '3. Field Days', title: 'Field Days / Kissan Gosthi (FLD)' },
  { id: 'sec-4', short: '4. Diagnostic', title: 'Diagnostic Services' },
  { id: 'sec-5', short: '5. Trainings', title: 'Trainings Conducted' },
  { id: 'sec-6', short: '6. SDP (<200h)', title: 'Skill Dev. (16–200 Hrs)' },
  { id: 'sec-7', short: '7. SDP (≥200h)', title: 'Skill Dev. (200+ Hrs)' },
  { id: 'sec-8', short: '8. Extension', title: 'Other Extension Activities' },
  { id: 'sec-9', short: '9. Other', title: 'Other Activities & Revenue' },
  { id: 'sec-10', short: '10. Samples', title: 'Soil Samples Analyzed' },
  { id: 'sec-11', short: '11. m-Kisan', title: 'Mobile / m-Kisan Advisories' },
  { id: 'sec-12', short: '12. Seeds', title: 'Crop Seed Produced' },
  { id: 'sec-13', short: '13. Saplings', title: 'Crop-wise Saplings Produced' },
  { id: 'sec-14', short: '14. Livestock', title: 'Livestock & Fingerlings' },
  { id: 'sec-15', short: '15. Soil Health', title: 'Soil Health Programmes' },
  { id: 'sec-16', short: '16. Others', title: 'Others' },
  { id: 'sec-17', short: '17. Total', title: 'Consolidated Total (M / F / Both)' },
] as const;
