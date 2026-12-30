import {
  Beneficiaries,
  CROP_CATEGORIES,
  MONTHS,
  MprSections,
  ReminderConfig,
  SECTION_10_DETAILS,
  SECTION_15_ITEMS,
  SECTION_8_ACTIVITIES,
  SECTION_9_PARTICULARS,
  SummaryMetrics,
} from '../types/mpr';

export function makeId(prefix = 'row'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function emptyBeneficiaries(): Beneficiaries {
  return {
    scM: 0,
    scF: 0,
    stM: 0,
    stF: 0,
    obcM: 0,
    obcF: 0,
    otherM: 0,
    otherF: 0,
  };
}

export function calcBeneficiaryTotals(b?: Partial<Beneficiaries>) {
  const scM = toNonNegInt(b?.scM);
  const scF = toNonNegInt(b?.scF);
  const stM = toNonNegInt(b?.stM);
  const stF = toNonNegInt(b?.stF);
  const obcM = toNonNegInt(b?.obcM);
  const obcF = toNonNegInt(b?.obcF);
  const otherM = toNonNegInt(b?.otherM);
  const otherF = toNonNegInt(b?.otherF);

  const totalM = scM + stM + obcM + otherM;
  const totalF = scF + stF + obcF + otherF;
  return {
    scM,
    scF,
    stM,
    stF,
    obcM,
    obcF,
    otherM,
    otherF,
    totalM,
    totalF,
    grandTotal: totalM + totalF,
  };
}

export function toNonNegInt(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

export function toNonNegFloat(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

export function formatPeriodKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function formatPeriodLabel(year: number, month: number): string {
  const name = MONTHS[Math.max(0, Math.min(11, month - 1))];
  return `${name} ${year}`;
}

export function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildReportDocId(year: number, month: number, uid: string): string {
  const cleanUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 28);
  return `mpr_${year}_${String(month).padStart(2, '0')}_${cleanUid}`;
}

export function buildSafeSlugId(prefix: string): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function createEmptySections(): MprSections {
  return {
    s1Oft: [],
    s2Fld: [],
    s3FieldDays: [],
    s4Diagnostics: [],
    s5Trainings: [],
    s6SdpShort: [],
    s7SdpLong: [],
    s8OtherExtension: SECTION_8_ACTIVITIES.map((activity) => ({
      activity,
      no: '',
      venue: '',
      beneficiaries: emptyBeneficiaries(),
      extMale: 0,
      extFemale: 0,
      objectives: '',
      aboutEvent: '',
      beneficiaryName: '',
    })),
    s9OtherActivities: SECTION_9_PARTICULARS.map((particulars) => ({
      particulars,
      achievements: '',
    })),
    s10SamplesAnalyzed: SECTION_10_DETAILS.map((details) => ({
      details,
      no: '',
      noOfFarmers: '',
      noOfVillages: '',
      amountRealized: '',
      beneficiaryName: '',
    })),
    s11MobileAdvisory: [],
    s12SeedProduced: CROP_CATEGORIES.map((crop) => ({
      crop,
      cropBreedName: '',
      quantityQuintals: '',
      beneficiaries: emptyBeneficiaries(),
    })),
    s13SaplingsProduced: CROP_CATEGORIES.map((crop) => ({
      crop,
      cropVarietyName: '',
      quantityNumbers: '',
      beneficiaries: emptyBeneficiaries(),
    })),
    s14Livestock: [],
    s15SoilHealth: SECTION_15_ITEMS.map((item) => ({
      code: item.code,
      activity: item.activity,
      isGroupHeader: Boolean(item.isGroupHeader),
      noOfPrograms: '',
      noOfParticipants: '',
      thematicAreas: '',
      venue: '',
      date: '',
      beneficiaryName: '',
    })),
    s16Others: [],
  };
}

export function hasBeneficiariesOrText(b: Beneficiaries, ...fields: string[]): boolean {
  const t = calcBeneficiaryTotals(b);
  if (t.grandTotal > 0) return true;
  return fields.some((f) => f && f.trim().length > 0);
}

export function computeSummaryMetrics(sections: MprSections): SummaryMetrics {
  let totalMale = 0;
  let totalFemale = 0;
  let scTotal = 0;
  let stTotal = 0;
  let obcTotal = 0;
  let otherTotal = 0;

  const addB = (b?: Beneficiaries) => {
    if (!b) return;
    const t = calcBeneficiaryTotals(b);
    totalMale += t.totalM;
    totalFemale += t.totalF;
    scTotal += t.scM + t.scF;
    stTotal += t.stM + t.stF;
    obcTotal += t.obcM + t.obcF;
    otherTotal += t.otherM + t.otherF;
  };

  let oftCount = 0;
  for (const r of sections.s1Oft || []) {
    if (r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.cropVariety, r.venue)) {
      oftCount++;
      addB(r.beneficiaries);
    }
  }

  let fldCount = 0;
  for (const r of sections.s2Fld || []) {
    if (r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.fldCount, r.venue)) {
      fldCount += toNonNegInt(r.fldCount) || 1;
      addB(r.beneficiaries);
    }
  }

  let fieldDayCount = 0;
  for (const r of sections.s3FieldDays || []) {
    if (hasBeneficiariesOrText(r.beneficiaries, r.noOfActivity, r.venue, r.objectives)) {
      fieldDayCount += toNonNegInt(r.noOfActivity) || 1;
      addB(r.beneficiaries);
    }
  }

  let diagnosticCount = 0;
  for (const r of sections.s4Diagnostics || []) {
    if (hasBeneficiariesOrText(r.beneficiaries, r.venue, r.dateOfVisit, r.objectives)) {
      diagnosticCount++;
      addB(r.beneficiaries);
    }
  }

  let trainingCount = 0;
  for (const r of sections.s5Trainings || []) {
    if (r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue, r.date)) {
      trainingCount++;
      addB(r.beneficiaries);
    }
  }

  let sdpShortCount = 0;
  for (const r of sections.s6SdpShort || []) {
    if (r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue, r.noOfDays)) {
      sdpShortCount++;
      addB(r.beneficiaries);
    }
  }

  let sdpLongCount = 0;
  for (const r of sections.s7SdpLong || []) {
    if (r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue, r.noOfDays)) {
      sdpLongCount++;
      addB(r.beneficiaries);
    }
  }

  let extensionCount = 0;
  for (const r of sections.s8OtherExtension || []) {
    if (r.no.trim() || r.extMale > 0 || r.extFemale > 0 || hasBeneficiariesOrText(r.beneficiaries, r.venue, r.objectives)) {
      extensionCount += toNonNegInt(r.no) || 1;
      addB(r.beneficiaries);
    }
  }

  const revenueRow = sections.s9OtherActivities?.find((r) =>
    r.particulars.toLowerCase().includes('revenue')
  );
  const revenueRs = revenueRow
    ? toNonNegFloat(revenueRow.achievements.replace(/[^0-9.]/g, ''))
    : 0;

  const soilRow = sections.s10SamplesAnalyzed?.find((r) =>
    r.details.toLowerCase().includes('soil samples tested')
  );
  const soilSamplesTested = soilRow ? toNonNegInt(soilRow.no) : 0;

  let smsSent = 0;
  for (const r of sections.s11MobileAdvisory || []) {
    smsSent += toNonNegInt(r.noOfAdvisories);
  }
  const s15Sms = sections.s15SoilHealth?.find((r) => r.code === '10');
  if (s15Sms) {
    smsSent += toNonNegInt(s15Sms.noOfPrograms);
  }

  let seedQuintals = 0;
  for (const r of sections.s12SeedProduced || []) {
    seedQuintals += toNonNegFloat(r.quantityQuintals);
    addB(r.beneficiaries);
  }

  let saplingsCount = 0;
  for (const r of sections.s13SaplingsProduced || []) {
    saplingsCount += toNonNegInt(r.quantityNumbers);
    addB(r.beneficiaries);
  }

  for (const r of sections.s14Livestock || []) {
    if (r.particulars.trim() || hasBeneficiariesOrText(r.beneficiaries)) {
      addB(r.beneficiaries);
    }
  }

  for (const r of sections.s16Others || []) {
    if (r.beneficiaries) {
      addB(r.beneficiaries);
    }
  }

  return {
    totalBeneficiaries: totalMale + totalFemale,
    totalMale,
    totalFemale,
    scTotal,
    stTotal,
    obcTotal,
    otherTotal,
    oftCount,
    fldCount,
    fieldDayCount,
    diagnosticCount,
    trainingCount,
    sdpShortCount,
    sdpLongCount,
    extensionCount,
    soilSamplesTested,
    smsSent,
    seedQuintals: Math.round(seedQuintals * 100) / 100,
    saplingsCount,
    revenueRs: Math.round(revenueRs * 100) / 100,
  };
}

export interface ConsolidatedSectionRow {
  section: string;
  scM: number;
  scF: number;
  stM: number;
  stF: number;
  obcM: number;
  obcF: number;
  otherM: number;
  otherF: number;
  totalM: number;
  totalF: number;
  grandTotal: number;
}

export function computeConsolidatedBreakdown(sections: MprSections): {
  rows: ConsolidatedSectionRow[];
  grand: ConsolidatedSectionRow;
} {
  const sumList = (label: string, items: Array<{ beneficiaries?: Beneficiaries }>): ConsolidatedSectionRow => {
    const acc: ConsolidatedSectionRow = {
      section: label,
      scM: 0,
      scF: 0,
      stM: 0,
      stF: 0,
      obcM: 0,
      obcF: 0,
      otherM: 0,
      otherF: 0,
      totalM: 0,
      totalF: 0,
      grandTotal: 0,
    };
    for (const item of items) {
      if (!item.beneficiaries) continue;
      const t = calcBeneficiaryTotals(item.beneficiaries);
      acc.scM += t.scM;
      acc.scF += t.scF;
      acc.stM += t.stM;
      acc.stF += t.stF;
      acc.obcM += t.obcM;
      acc.obcF += t.obcF;
      acc.otherM += t.otherM;
      acc.otherF += t.otherF;
      acc.totalM += t.totalM;
      acc.totalF += t.totalF;
      acc.grandTotal += t.grandTotal;
    }
    return acc;
  };

  const rows: ConsolidatedSectionRow[] = [
    sumList('1. On Farm Trials (OFT)', sections.s1Oft || []),
    sumList('2. Frontline Demonstrations (FLDs)', sections.s2Fld || []),
    sumList('3. Field Days / Kissan Gosthi (FLDs)', sections.s3FieldDays || []),
    sumList('4. Diagnostic Services', sections.s4Diagnostics || []),
    sumList('5. Trainings Conducted', sections.s5Trainings || []),
    sumList('6. Skill Dev. (16–200 Hrs)', sections.s6SdpShort || []),
    sumList('7. Skill Dev. (200+ Hrs)', sections.s7SdpLong || []),
    sumList('8. Other Extension Activities', sections.s8OtherExtension || []),
    sumList('12. Crop Seed Produced', sections.s12SeedProduced || []),
    sumList('13. Crop-wise Saplings Produced', sections.s13SaplingsProduced || []),
    sumList('14. Livestock Strains & Fingerlings', sections.s14Livestock || []),
    sumList('16. Others', sections.s16Others || []),
  ];

  const grand: ConsolidatedSectionRow = rows.reduce(
    (acc, r) => ({
      section: 'Consolidated Grand Total',
      scM: acc.scM + r.scM,
      scF: acc.scF + r.scF,
      stM: acc.stM + r.stM,
      stF: acc.stF + r.stF,
      obcM: acc.obcM + r.obcM,
      obcF: acc.obcF + r.obcF,
      otherM: acc.otherM + r.otherM,
      otherF: acc.otherF + r.otherF,
      totalM: acc.totalM + r.totalM,
      totalF: acc.totalF + r.totalF,
      grandTotal: acc.grandTotal + r.grandTotal,
    }),
    {
      section: 'Consolidated Grand Total',
      scM: 0,
      scF: 0,
      stM: 0,
      stF: 0,
      obcM: 0,
      obcF: 0,
      otherM: 0,
      otherF: 0,
      totalM: 0,
      totalF: 0,
      grandTotal: 0,
    }
  );

  return { rows, grand };
}

export function countFilledSections(sections: MprSections): Record<string, number> {
  return {
    'sec-1': sections.s1Oft.filter((r) => r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue)).length,
    'sec-2': sections.s2Fld.filter((r) => r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue)).length,
    'sec-3': sections.s3FieldDays.filter((r) => hasBeneficiariesOrText(r.beneficiaries, r.noOfActivity, r.venue)).length,
    'sec-4': sections.s4Diagnostics.filter((r) => hasBeneficiariesOrText(r.beneficiaries, r.venue, r.dateOfVisit)).length,
    'sec-5': sections.s5Trainings.filter((r) => r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue)).length,
    'sec-6': sections.s6SdpShort.filter((r) => r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue)).length,
    'sec-7': sections.s7SdpLong.filter((r) => r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue)).length,
    'sec-8': sections.s8OtherExtension.filter((r) => r.no.trim() || r.extMale > 0 || r.extFemale > 0 || hasBeneficiariesOrText(r.beneficiaries, r.venue)).length,
    'sec-9': sections.s9OtherActivities.filter((r) => r.achievements.trim().length > 0).length,
    'sec-10': sections.s10SamplesAnalyzed.filter((r) => r.no.trim() || r.noOfFarmers.trim() || r.amountRealized.trim()).length,
    'sec-11': sections.s11MobileAdvisory.filter((r) => r.farmerName.trim() || r.noOfAdvisories.trim() || r.msgContent.trim()).length,
    'sec-12': sections.s12SeedProduced.filter((r) => r.cropBreedName.trim() || r.quantityQuintals.trim() || hasBeneficiariesOrText(r.beneficiaries)).length,
    'sec-13': sections.s13SaplingsProduced.filter((r) => r.cropVarietyName.trim() || r.quantityNumbers.trim() || hasBeneficiariesOrText(r.beneficiaries)).length,
    'sec-14': sections.s14Livestock.filter((r) => r.particulars.trim() || hasBeneficiariesOrText(r.beneficiaries)).length,
    'sec-15': sections.s15SoilHealth.filter((r) => !r.isGroupHeader && (r.noOfPrograms.trim() || r.noOfParticipants.trim() || r.venue.trim() || r.thematicAreas.trim())).length,
    'sec-16': (sections.s16Others || []).filter((r) =>
      r.title.trim() ||
      r.details.trim() ||
      r.remarks.trim() ||
      (r.beneficiaries ? hasBeneficiariesOrText(r.beneficiaries) : false)
    ).length,
  };
}

export const DEFAULT_REMINDER_CONFIG: Omit<ReminderConfig, 'updatedAt'> = {
  enabled: true,
  firstReminderDay: 25,
  secondReminderDay: 28,
  deadlineDay: 30,
  sendHourIst: 9,
  senderName: 'Programme Coordinator, KVK Pulwama',
  replyToEmail: 'pcpulwama@gmail.com',
  subjectTemplate: 'Reminder: Submit Monthly Progress Report for {month} — KVK Pulwama',
  bodyTemplate: `Dear {name},

This is a gentle reminder to submit your Monthly Progress Report (MPR) for {month} through the KVK Pulwama online reporting portal.

Discipline: {discipline}
Portal Link: {link}

Please complete all applicable sections (Sections 1–15) and submit your report before the monthly deadline so the consolidated district report can be compiled on time.

Regards,
Programme Coordinator
Krishi Vigyan Kendra, Pulwama`,
};
