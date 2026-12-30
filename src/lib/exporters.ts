import * as XLSX from 'xlsx';
import { MonthlyReport, Scientist } from '../types/mpr';
import {
  calcBeneficiaryTotals,
  computeConsolidatedBreakdown,
  emptyBeneficiaries,
} from './mprHelpers';

function benCols(b: {
  scM: number;
  scF: number;
  stM: number;
  stF: number;
  obcM: number;
  obcF: number;
  otherM: number;
  otherF: number;
}) {
  const t = calcBeneficiaryTotals(b);
  return {
    'SC (M)': t.scM,
    'SC (F)': t.scF,
    'ST (M)': t.stM,
    'ST (F)': t.stF,
    'OBC (M)': t.obcM,
    'OBC (F)': t.obcF,
    'Other (M)': t.otherM,
    'Other (F)': t.otherF,
    'Total (M)': t.totalM,
    'Total (F)': t.totalF,
    'Grand Total': t.grandTotal,
  };
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportReportsToExcel(
  reports: MonthlyReport[],
  scientists: Scientist[],
  label: string
) {
  const wb = XLSX.utils.book_new();

  // Sheet 0: Summary Tracker
  const summaryRows = reports.map((r, idx) => ({
    'S.No': idx + 1,
    Period: r.periodLabel,
    'Period Key': r.periodKey,
    'Scientist Name': r.scientistName,
    Discipline: r.discipline,
    Email: r.ownerEmail,
    Status: r.status.toUpperCase(),
    'Submission Date': r.submissionDate,
    'Total Beneficiaries': r.summaryMetrics.totalBeneficiaries,
    'Male Total': r.summaryMetrics.totalMale,
    'Female Total': r.summaryMetrics.totalFemale,
    SC: r.summaryMetrics.scTotal,
    ST: r.summaryMetrics.stTotal,
    OBC: r.summaryMetrics.obcTotal,
    Other: r.summaryMetrics.otherTotal,
    'OFT Count': r.summaryMetrics.oftCount,
    'FLD Count': r.summaryMetrics.fldCount,
    'Field Days/Goshti': r.summaryMetrics.fieldDayCount,
    'Diagnostic Visits': r.summaryMetrics.diagnosticCount,
    Trainings: r.summaryMetrics.trainingCount,
    'SDP (16-200h)': r.summaryMetrics.sdpShortCount,
    'SDP (200+h)': r.summaryMetrics.sdpLongCount,
    'Other Extension': r.summaryMetrics.extensionCount,
    'Soil Samples Tested': r.summaryMetrics.soilSamplesTested,
    'SMS/Advisories': r.summaryMetrics.smsSent,
    'Seed Produced (q)': r.summaryMetrics.seedQuintals,
    'Saplings Produced': r.summaryMetrics.saplingsCount,
    'Revenue (Rs.)': r.summaryMetrics.revenueRs,
    'Coordinator Remark': r.adminRemark || '',
  }));

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(summaryRows.length ? summaryRows : [{ Info: 'No reports in selected filter' }]),
    'Summary'
  );

  // If scientist roster exists, include Compliance Tracker sheet
  if (scientists.length > 0) {
    const trackerRows = scientists.map((s, idx) => {
      const matched = reports.filter(
        (r) => r.ownerEmail.toLowerCase() === s.email.toLowerCase()
      );
      return {
        'S.No': idx + 1,
        'Scientist Name': s.name,
        Email: s.email,
        Discipline: s.discipline,
        Active: s.active ? 'Yes' : 'No',
        'Reports Found': matched.length,
        'Latest Status': matched[0]?.status.toUpperCase() || 'PENDING',
        'Latest Period': matched[0]?.periodLabel || '-',
      };
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(trackerRows), 'Scientist_Tracker');
  }

  // Section 1: OFT
  const s1: Record<string, unknown>[] = [];
  for (const rep of reports) {
    for (const r of rep.sections.s1Oft || []) {
      s1.push({
        Period: rep.periodLabel,
        Scientist: rep.scientistName,
        Discipline: rep.discipline,
        'Title of OFT': r.title,
        'Crop (Variety)': r.cropVariety,
        'Date of Execution': r.dateExecution,
        'Date of Completion': r.dateCompletion,
        'Area (ha)': r.areaHectares,
        Venue: r.venue,
        ...benCols(r.beneficiaries),
        Objectives: r.objectives,
        'About the Event': r.aboutEvent,
        'Beneficiary Name': r.beneficiaryName,
      });
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s1.length ? s1 : [{ Info: 'No OFT records' }]),
    '1_OFT'
  );

  // Section 2: FLD
  const s2: Record<string, unknown>[] = [];
  for (const rep of reports) {
    for (const r of rep.sections.s2Fld || []) {
      s2.push({
        Period: rep.periodLabel,
        Scientist: rep.scientistName,
        Discipline: rep.discipline,
        'Title of FLD': r.title,
        'No. of FLD Conducted': r.fldCount,
        'Date of Execution': r.dateExecution,
        'Date of Completion': r.dateCompletion,
        'Area (ha)': r.areaHectares,
        Venue: r.venue,
        ...benCols(r.beneficiaries),
        Objectives: r.objectives,
        'About the Event': r.aboutEvent,
        'Beneficiary Name': r.beneficiaryName,
      });
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s2.length ? s2 : [{ Info: 'No FLD records' }]),
    '2_FLDs'
  );

  // Section 3: Field Days / Kissan Gosthi
  const s3: Record<string, unknown>[] = [];
  for (const rep of reports) {
    for (const r of rep.sections.s3FieldDays || []) {
      s3.push({
        Period: rep.periodLabel,
        Scientist: rep.scientistName,
        'Name of Activity': r.activity,
        'No. of Activity': r.noOfActivity,
        ...benCols(r.beneficiaries),
        Venue: r.venue,
        'Date of Visit': r.dateOfVisit,
        Objectives: r.objectives,
        'About the Event': r.aboutEvent,
        'Beneficiary Name': r.beneficiaryName,
      });
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s3.length ? s3 : [{ Info: 'No Field Day records' }]),
    '3_FieldDays_Gosthi'
  );

  // Section 4: Diagnostic Services
  const s4: Record<string, unknown>[] = [];
  for (const rep of reports) {
    for (const r of rep.sections.s4Diagnostics || []) {
      s4.push({
        Period: rep.periodLabel,
        Scientist: rep.scientistName,
        Particulars: r.particulars,
        Venue: r.venue,
        ...benCols(r.beneficiaries),
        'Date of Visit': r.dateOfVisit,
        Objectives: r.objectives,
        'About the Event': r.aboutEvent,
        'Beneficiary Name': r.beneficiaryName,
      });
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s4.length ? s4 : [{ Info: 'No Diagnostic records' }]),
    '4_Diagnostic'
  );

  // Section 5: Trainings
  const s5: Record<string, unknown>[] = [];
  for (const rep of reports) {
    for (const r of rep.sections.s5Trainings || []) {
      s5.push({
        Period: rep.periodLabel,
        Scientist: rep.scientistName,
        Trainees: r.trainees,
        'Title of Training': r.title,
        ...benCols(r.beneficiaries),
        Date: r.date,
        Venue: r.venue,
        Objectives: r.objectives,
        'About the Event': r.aboutEvent,
        'Beneficiary Name': r.beneficiaryName,
      });
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s5.length ? s5 : [{ Info: 'No Training records' }]),
    '5_Trainings'
  );

  // Section 6 & 7: Skill Development
  const s6: Record<string, unknown>[] = [];
  const s7: Record<string, unknown>[] = [];
  for (const rep of reports) {
    for (const r of rep.sections.s6SdpShort || []) {
      s6.push({
        Period: rep.periodLabel,
        Scientist: rep.scientistName,
        'Title of Training': r.title,
        Date: r.date,
        Venue: r.venue,
        ...benCols(r.beneficiaries),
        'No. of Days': r.noOfDays,
        Objectives: r.objectives,
        'About the Event': r.aboutEvent,
        'Beneficiary Name': r.beneficiaryName,
      });
    }
    for (const r of rep.sections.s7SdpLong || []) {
      s7.push({
        Period: rep.periodLabel,
        Scientist: rep.scientistName,
        'Title of Training': r.title,
        Date: r.date,
        Venue: r.venue,
        ...benCols(r.beneficiaries),
        'No. of Days': r.noOfDays,
        Objectives: r.objectives,
        'About the Event': r.aboutEvent,
        'Beneficiary Name': r.beneficiaryName,
      });
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s6.length ? s6 : [{ Info: 'No SDP (16-200h) records' }]),
    '6_SDP_16_200Hrs'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s7.length ? s7 : [{ Info: 'No SDP (200+h) records' }]),
    '7_SDP_200PlusHrs'
  );

  // Section 8: Other Extension Activities (only filled rows)
  const s8: Record<string, unknown>[] = [];
  for (const rep of reports) {
    for (const r of rep.sections.s8OtherExtension || []) {
      const t = calcBeneficiaryTotals(r.beneficiaries);
      if (r.no || r.venue || t.grandTotal > 0 || r.extMale > 0 || r.extFemale > 0 || r.objectives) {
        s8.push({
          Period: rep.periodLabel,
          Scientist: rep.scientistName,
          Activity: r.activity,
          No: r.no,
          Venue: r.venue,
          ...benCols(r.beneficiaries),
          'Ext. Personnel (M)': r.extMale,
          'Ext. Personnel (F)': r.extFemale,
          Objectives: r.objectives,
          'About the Event': r.aboutEvent,
          'Beneficiary Name': r.beneficiaryName,
        });
      }
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s8.length ? s8 : [{ Info: 'No Other Extension records' }]),
    '8_Other_Extension'
  );

  // Section 9 & 10
  const s9: Record<string, unknown>[] = [];
  const s10: Record<string, unknown>[] = [];
  for (const rep of reports) {
    for (const r of rep.sections.s9OtherActivities || []) {
      if (r.achievements.trim()) {
        s9.push({
          Period: rep.periodLabel,
          Scientist: rep.scientistName,
          Particulars: r.particulars,
          Achievements: r.achievements,
        });
      }
    }
    for (const r of rep.sections.s10SamplesAnalyzed || []) {
      if (r.no || r.noOfFarmers || r.noOfVillages || r.amountRealized) {
        s10.push({
          Period: rep.periodLabel,
          Scientist: rep.scientistName,
          Details: r.details,
          No: r.no,
          'No. of Farmers': r.noOfFarmers,
          'No. of Villages': r.noOfVillages,
          'Amount Realized (Rs.)': r.amountRealized,
          'Beneficiary Name': r.beneficiaryName,
        });
      }
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s9.length ? s9 : [{ Info: 'No Other Activity records' }]),
    '9_Other_Activities'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s10.length ? s10 : [{ Info: 'No Sample Analysis records' }]),
    '10_Samples_Analyzed'
  );

  // Section 11: Mobile / m-Kisan Advisories
  const s11: Record<string, unknown>[] = [];
  for (const rep of reports) {
    for (const r of rep.sections.s11MobileAdvisory || []) {
      s11.push({
        Period: rep.periodLabel,
        Scientist: rep.scientistName,
        'Farmer Covered': r.farmerName,
        'Advisories Issued': r.noOfAdvisories,
        'MSG Content': r.msgContent,
        'Voice Message': r.voiceMessage,
        Crop: r.typeCrop,
        Livestock: r.typeLivestock,
        Weather: r.typeWeather,
        Marketing: r.typeMarketing,
        Awareness: r.typeAwareness,
        'Other Enterprises': r.typeOtherEnterprises,
        'Any Other': r.typeAnyOther,
      });
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s11.length ? s11 : [{ Info: 'No Mobile Advisory records' }]),
    '11_Mobile_Advisory'
  );

  // Section 12, 13, 14
  const s12: Record<string, unknown>[] = [];
  const s13: Record<string, unknown>[] = [];
  const s14: Record<string, unknown>[] = [];
  for (const rep of reports) {
    for (const r of rep.sections.s12SeedProduced || []) {
      const t = calcBeneficiaryTotals(r.beneficiaries);
      if (r.cropBreedName || r.quantityQuintals || t.grandTotal > 0) {
        s12.push({
          Period: rep.periodLabel,
          Scientist: rep.scientistName,
          Crop: r.crop,
          'Crop/Breed': r.cropBreedName,
          'Quantity (Quintals)': r.quantityQuintals,
          ...benCols(r.beneficiaries),
        });
      }
    }
    for (const r of rep.sections.s13SaplingsProduced || []) {
      const t = calcBeneficiaryTotals(r.beneficiaries);
      if (r.cropVarietyName || r.quantityNumbers || t.grandTotal > 0) {
        s13.push({
          Period: rep.periodLabel,
          Scientist: rep.scientistName,
          Crop: r.crop,
          'Crop Variety': r.cropVarietyName,
          'Quantity (Numbers)': r.quantityNumbers,
          ...benCols(r.beneficiaries),
        });
      }
    }
    for (const r of rep.sections.s14Livestock || []) {
      s14.push({
        Period: rep.periodLabel,
        Scientist: rep.scientistName,
        Particulars: r.particulars,
        ...benCols(r.beneficiaries),
      });
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s12.length ? s12 : [{ Info: 'No Crop Seed records' }]),
    '12_Crop_Seed'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s13.length ? s13 : [{ Info: 'No Sapling records' }]),
    '13_Saplings'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s14.length ? s14 : [{ Info: 'No Livestock/Fingerling records' }]),
    '14_Livestock'
  );

  // Section 15: Soil Health
  const s15: Record<string, unknown>[] = [];
  for (const rep of reports) {
    for (const r of rep.sections.s15SoilHealth || []) {
      if (!r.isGroupHeader && (r.noOfPrograms || r.noOfParticipants || r.thematicAreas || r.venue)) {
        s15.push({
          Period: rep.periodLabel,
          Scientist: rep.scientistName,
          Code: r.code,
          'Activity/Action Plan': r.activity,
          'No. of Programs': r.noOfPrograms,
          'No. of Participants': r.noOfParticipants,
          'Thematic Areas': r.thematicAreas,
          Venue: r.venue,
          Date: r.date,
          'Beneficiary Name': r.beneficiaryName,
        });
      }
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s15.length ? s15 : [{ Info: 'No Soil Health records' }]),
    '15_Soil_Health'
  );

  // Section 16: Others
  const s16: Record<string, unknown>[] = [];
  for (const rep of reports) {
    for (const r of rep.sections.s16Others || []) {
      const t = calcBeneficiaryTotals(r.beneficiaries || emptyBeneficiaries());
      if (r.title || r.details || r.remarks || t.grandTotal > 0) {
        s16.push({
          Period: rep.periodLabel,
          Scientist: rep.scientistName,
          Discipline: rep.discipline,
          'Title / Particulars': r.title,
          Date: r.date,
          Venue: r.venue,
          ...benCols(r.beneficiaries || emptyBeneficiaries()),
          Details: r.details,
          Remarks: r.remarks,
          'Beneficiary Name': r.beneficiaryName,
        });
      }
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s16.length ? s16 : [{ Info: 'No Others records' }]),
    '16_Others'
  );

  // Section 17: Consolidated Total (Male, Female & Total of Both)
  let sumM = 0;
  let sumF = 0;
  let sumScM = 0;
  let sumScF = 0;
  let sumStM = 0;
  let sumStF = 0;
  let sumObcM = 0;
  let sumObcF = 0;
  let sumOthM = 0;
  let sumOthF = 0;
  const s17 = reports.map((rep, idx) => {
    const { grand } = computeConsolidatedBreakdown(rep.sections);
    sumM += grand.totalM;
    sumF += grand.totalF;
    sumScM += grand.scM;
    sumScF += grand.scF;
    sumStM += grand.stM;
    sumStF += grand.stF;
    sumObcM += grand.obcM;
    sumObcF += grand.obcF;
    sumOthM += grand.otherM;
    sumOthF += grand.otherF;
    return {
      'S.No': idx + 1,
      Period: rep.periodLabel,
      Scientist: rep.scientistName,
      Discipline: rep.discipline,
      'SC (M)': grand.scM,
      'SC (F)': grand.scF,
      'ST (M)': grand.stM,
      'ST (F)': grand.stF,
      'OBC (M)': grand.obcM,
      'OBC (F)': grand.obcF,
      'Other (M)': grand.otherM,
      'Other (F)': grand.otherF,
      'Total Male': grand.totalM,
      'Total Female': grand.totalF,
      'Total (M + F)': grand.grandTotal,
    };
  });
  if (s17.length > 0) {
    s17.push({
      'S.No': '' as unknown as number,
      Period: 'CONSOLIDATED',
      Scientist: 'ALL SCIENTISTS',
      Discipline: '',
      'SC (M)': sumScM,
      'SC (F)': sumScF,
      'ST (M)': sumStM,
      'ST (F)': sumStF,
      'OBC (M)': sumObcM,
      'OBC (F)': sumObcF,
      'Other (M)': sumOthM,
      'Other (F)': sumOthF,
      'Total Male': sumM,
      'Total Female': sumF,
      'Total (M + F)': sumM + sumF,
    });
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(s17.length ? s17 : [{ Info: 'No reports in selected filter' }]),
    '17_Consolidated_Total'
  );

  const safeLabel = label.replace(/[^a-zA-Z0-9_-]+/g, '_');
  XLSX.writeFile(wb, `KVK_Pulwama_MPR_${safeLabel}.xlsx`);
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportSummaryToCsv(reports: MonthlyReport[], label: string) {
  const headers = [
    'Period',
    'Period Key',
    'Scientist Name',
    'Discipline',
    'Email',
    'Status',
    'Submission Date',
    'Total Beneficiaries',
    'Male',
    'Female',
    'SC',
    'ST',
    'OBC',
    'Other',
    'OFT',
    'FLD',
    'Field Days/Gosthi',
    'Diagnostic Visits',
    'Trainings',
    'SDP (16-200h)',
    'SDP (200+h)',
    'Extension Activities',
    'Soil Samples Tested',
    'SMS/Advisories',
    'Seed Produced (q)',
    'Saplings',
    'Revenue (Rs)',
    'Coordinator Remark',
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...reports.map((r) =>
      [
        r.periodLabel,
        r.periodKey,
        r.scientistName,
        r.discipline,
        r.ownerEmail,
        r.status,
        r.submissionDate,
        r.summaryMetrics.totalBeneficiaries,
        r.summaryMetrics.totalMale,
        r.summaryMetrics.totalFemale,
        r.summaryMetrics.scTotal,
        r.summaryMetrics.stTotal,
        r.summaryMetrics.obcTotal,
        r.summaryMetrics.otherTotal,
        r.summaryMetrics.oftCount,
        r.summaryMetrics.fldCount,
        r.summaryMetrics.fieldDayCount,
        r.summaryMetrics.diagnosticCount,
        r.summaryMetrics.trainingCount,
        r.summaryMetrics.sdpShortCount,
        r.summaryMetrics.sdpLongCount,
        r.summaryMetrics.extensionCount,
        r.summaryMetrics.soilSamplesTested,
        r.summaryMetrics.smsSent,
        r.summaryMetrics.seedQuintals,
        r.summaryMetrics.saplingsCount,
        r.summaryMetrics.revenueRs,
        r.adminRemark || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]+/g, '_');
  downloadBlob(blob, `KVK_Pulwama_MPR_Summary_${safeLabel}.csv`);
}

export function exportReminderIcsFile(dayOfMonth: number, hourIst: number, portalUrl: string) {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(Math.min(28, Math.max(1, dayOfMonth))).padStart(2, '0');
  const h = String(Math.min(23, Math.max(0, hourIst))).padStart(2, '0');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KVK Pulwama//MPR Portal//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:kvk-pulwama-mpr-${y}${m}@portal`,
    `DTSTART:${y}${m}${d}T${h}0000`,
    `DTEND:${y}${m}${d}T${h}3000`,
    'RRULE:FREQ=MONTHLY',
    'SUMMARY:KVK Pulwama — Monthly Progress Report Reminder',
    `DESCRIPTION:Send monthly reminders and track scientist MPR submissions at ${portalUrl}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8;' });
  downloadBlob(blob, 'KVK_Pulwama_Monthly_MPR_Reminder.ics');
}
