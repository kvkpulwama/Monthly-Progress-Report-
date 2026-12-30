import React, { useMemo, useState } from 'react';
import {
  Printer,
  FileSpreadsheet,
  FileDown,
  FileText,
  Users,
  Calendar,
} from 'lucide-react';
import {
  Beneficiaries,
  MONTHS,
  MonthlyReport,
  SECTION_10_DETAILS,
  SECTION_15_ITEMS,
  SECTION_8_ACTIVITIES,
} from '../types/mpr';
import {
  calcBeneficiaryTotals,
  computeConsolidatedBreakdown,
  emptyBeneficiaries,
  formatPeriodLabel,
  hasBeneficiariesOrText,
  toNonNegFloat,
  toNonNegInt,
} from '../lib/mprHelpers';
import { exportReportsToExcel } from '../lib/exporters';
import { exportConsolidatedReportToPdf } from '../lib/pdfExporter';

interface ConsolidatedReportViewProps {
  reports: MonthlyReport[];
  year: number;
  month: number; // 1..12
  availableYears: number[];
  onChangePeriod: (year: number, month: number) => void;
  onPreviewReport?: (report: MonthlyReport) => void;
}

const TH_GREEN =
  'border border-[#4a5568] bg-[#b7e1a1] text-[#111827] font-semibold px-1.5 py-1.5 text-[10px] leading-tight align-middle print-color';
const TH_PEACH =
  'border border-[#4a5568] bg-[#f8cbad] text-[#111827] font-semibold px-1 py-1 text-[10px] leading-tight text-center align-middle print-color';
const TD_CELL =
  'border border-[#64748b] px-1.5 py-1 text-[10px] leading-snug text-[#111827] align-top';
const TD_NUM =
  'border border-[#64748b] px-1 py-1 text-[10px] leading-snug text-[#111827] text-center font-mono tabular-nums align-middle';
const TD_TOTAL_ROSE =
  'border border-[#4a5568] bg-[#f3d1dc] text-[#111827] font-bold px-1 py-1 text-[10px] text-center font-mono tabular-nums align-middle print-color';
const TD_TOTAL_LABEL_ROSE =
  'border border-[#4a5568] bg-[#f3d1dc] text-[#111827] font-bold px-2 py-1 text-[10px] align-middle print-color';
const TD_SUB_GREEN =
  'border border-[#4a5568] bg-[#d9ead3] text-[#111827] font-bold px-1 py-1 text-[10px] text-center font-mono tabular-nums align-middle print-color';
const TD_SUB_LABEL_GREEN =
  'border border-[#4a5568] bg-[#d9ead3] text-[#111827] font-bold px-2 py-1 text-[10px] align-middle print-color';

interface BenSum {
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

function emptyBenSum(): BenSum {
  return {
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
}

function addBen(acc: BenSum, b?: Partial<Beneficiaries>): BenSum {
  const t = calcBeneficiaryTotals(b);
  return {
    scM: acc.scM + t.scM,
    scF: acc.scF + t.scF,
    stM: acc.stM + t.stM,
    stF: acc.stF + t.stF,
    obcM: acc.obcM + t.obcM,
    obcF: acc.obcF + t.obcF,
    otherM: acc.otherM + t.otherM,
    otherF: acc.otherF + t.otherF,
    totalM: acc.totalM + t.totalM,
    totalF: acc.totalF + t.totalF,
    grandTotal: acc.grandTotal + t.grandTotal,
  };
}

const BenSubHeaders: React.FC<{ withGrand?: boolean }> = ({ withGrand = false }) => (
  <>
    <th className={TH_PEACH}>M</th>
    <th className={TH_PEACH}>F</th>
    <th className={TH_PEACH}>M</th>
    <th className={TH_PEACH}>F</th>
    <th className={TH_PEACH}>M</th>
    <th className={TH_PEACH}>F</th>
    <th className={TH_PEACH}>M</th>
    <th className={TH_PEACH}>F</th>
    <th className={TH_PEACH}>M</th>
    <th className={TH_PEACH}>F</th>
    {withGrand && <th className={TH_PEACH}>T</th>}
  </>
);

const BenCells: React.FC<{ b?: Partial<Beneficiaries>; withGrand?: boolean }> = ({
  b,
  withGrand = false,
}) => {
  const t = calcBeneficiaryTotals(b);
  return (
    <>
      <td className={TD_NUM}>{t.scM}</td>
      <td className={TD_NUM}>{t.scF}</td>
      <td className={TD_NUM}>{t.stM}</td>
      <td className={TD_NUM}>{t.stF}</td>
      <td className={TD_NUM}>{t.obcM}</td>
      <td className={TD_NUM}>{t.obcF}</td>
      <td className={TD_NUM}>{t.otherM}</td>
      <td className={TD_NUM}>{t.otherF}</td>
      <td className={`${TD_NUM} font-bold`}>{t.totalM}</td>
      <td className={`${TD_NUM} font-bold`}>{t.totalF}</td>
      {withGrand && <td className={`${TD_NUM} font-bold bg-[#f8fafc]`}>{t.grandTotal}</td>}
    </>
  );
};

const BenTotalCells: React.FC<{
  sum: BenSum;
  variant?: 'rose' | 'green';
  withGrand?: boolean;
}> = ({ sum, variant = 'rose', withGrand = false }) => {
  const cls = variant === 'green' ? TD_SUB_GREEN : TD_TOTAL_ROSE;
  return (
    <>
      <td className={cls}>{sum.scM}</td>
      <td className={cls}>{sum.scF}</td>
      <td className={cls}>{sum.stM}</td>
      <td className={cls}>{sum.stF}</td>
      <td className={cls}>{sum.obcM}</td>
      <td className={cls}>{sum.obcF}</td>
      <td className={cls}>{sum.otherM}</td>
      <td className={cls}>{sum.otherF}</td>
      <td className={cls}>{sum.totalM}</td>
      <td className={cls}>{sum.totalF}</td>
      {withGrand && <td className={cls}>{sum.grandTotal}</td>}
    </>
  );
};

function todaySlash(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export const ConsolidatedReportView: React.FC<ConsolidatedReportViewProps> = ({
  reports,
  year,
  month,
  availableYears,
  onChangePeriod,
  onPreviewReport,
}) => {
  const [fullYearMode, setFullYearMode] = useState(false);
  const [showCoverLetter, setShowCoverLetter] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'submitted' | 'reviewed'>('all');
  const [letterRef, setLetterRef] = useState(`AU/KVK/Tech./MPR-200/${year}/`);
  const [letterDate, setLetterDate] = useState(todaySlash());
  const [headName, setHeadName] = useState('(Dr. Zaffar Afroz Badri)');
  const [headTitle, setHeadTitle] = useState('Prof. & Head, KVK/ETC Malangpora Pulwama');
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const periodTitle = fullYearMode
    ? `Year ${year} (Consolidated)`
    : `${MONTHS[Math.max(0, Math.min(11, month - 1))]}-${year}`;
  const periodLabel = fullYearMode ? `Full Year ${year}` : formatPeriodLabel(year, month);

  const periodReports = useMemo(() => {
    return reports
      .filter((r) => r.year === year && (fullYearMode || r.month === month))
      .filter((r) => {
        if (statusFilter === 'all') return r.status !== 'draft';
        return r.status === statusFilter;
      })
      .sort((a, b) => a.scientistName.localeCompare(b.scientistName));
  }, [reports, year, month, fullYearMode, statusFilter]);

  // Helper to attach scientist metadata to merged rows
  const s1Rows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s1Oft || [])
        .filter((r) => r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.cropVariety, r.venue))
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
  }, [periodReports]);

  const s1Total = useMemo(() => {
    return s1Rows.reduce(
      (acc, r) => ({
        ben: addBen(acc.ben, r.beneficiaries),
        area: acc.area + toNonNegFloat(r.areaHectares),
      }),
      { ben: emptyBenSum(), area: 0 }
    );
  }, [s1Rows]);

  const s2Rows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s2Fld || [])
        .filter((r) => r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.fldCount, r.venue))
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
  }, [periodReports]);

  const s2Total = useMemo(() => {
    return s2Rows.reduce(
      (acc, r) => ({
        ben: addBen(acc.ben, r.beneficiaries),
        count: acc.count + toNonNegInt(r.fldCount),
        area: acc.area + toNonNegFloat(r.areaHectares),
      }),
      { ben: emptyBenSum(), count: 0, area: 0 }
    );
  }, [s2Rows]);

  const s3FieldDayRows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s3FieldDays || [])
        .filter(
          (r) =>
            r.activity === 'Field Day' &&
            hasBeneficiariesOrText(r.beneficiaries, r.noOfActivity, r.venue, r.objectives)
        )
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
  }, [periodReports]);

  const s3KissanRows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s3FieldDays || [])
        .filter(
          (r) =>
            r.activity === 'Kissan Gosthi' &&
            hasBeneficiariesOrText(r.beneficiaries, r.noOfActivity, r.venue, r.objectives)
        )
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
  }, [periodReports]);

  const s3FieldTotal = useMemo(
    () =>
      s3FieldDayRows.reduce(
        (acc, r) => ({
          ben: addBen(acc.ben, r.beneficiaries),
          count: acc.count + toNonNegInt(r.noOfActivity),
        }),
        { ben: emptyBenSum(), count: 0 }
      ),
    [s3FieldDayRows]
  );

  const s3KissanTotal = useMemo(
    () =>
      s3KissanRows.reduce(
        (acc, r) => ({
          ben: addBen(acc.ben, r.beneficiaries),
          count: acc.count + toNonNegInt(r.noOfActivity),
        }),
        { ben: emptyBenSum(), count: 0 }
      ),
    [s3KissanRows]
  );

  const s4SciRows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s4Diagnostics || [])
        .filter(
          (r) =>
            r.particulars === "Scientist's Visit to Farmers' Fields" &&
            hasBeneficiariesOrText(r.beneficiaries, r.venue, r.dateOfVisit, r.objectives)
        )
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
  }, [periodReports]);

  const s4FarmerRows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s4Diagnostics || [])
        .filter(
          (r) =>
            r.particulars === "Farmers' Visit to KVK" &&
            hasBeneficiariesOrText(r.beneficiaries, r.venue, r.dateOfVisit, r.objectives)
        )
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
  }, [periodReports]);

  const s4SciTotal = useMemo(
    () => s4SciRows.reduce((acc, r) => addBen(acc, r.beneficiaries), emptyBenSum()),
    [s4SciRows]
  );
  const s4FarmerTotal = useMemo(
    () => s4FarmerRows.reduce((acc, r) => addBen(acc, r.beneficiaries), emptyBenSum()),
    [s4FarmerRows]
  );

  const s5Groups = useMemo(() => {
    const groups: Array<'PF/FW' | 'RY' | 'Extension Personnel'> = [
      'PF/FW',
      'RY',
      'Extension Personnel',
    ];
    return groups.map((trainees) => {
      const rows = periodReports.flatMap((rep) =>
        (rep.sections?.s5Trainings || [])
          .filter(
            (r) =>
              r.trainees === trainees &&
              (r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue, r.date))
          )
          .map((r) => ({ ...r, scientistName: rep.scientistName, discipline: rep.discipline }))
      );
      const total = rows.reduce((acc, r) => addBen(acc, r.beneficiaries), emptyBenSum());
      return { trainees, rows, total };
    });
  }, [periodReports]);

  const s6Rows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s6SdpShort || [])
        .filter((r) => r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue, r.noOfDays))
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
  }, [periodReports]);
  const s6Total = useMemo(
    () => s6Rows.reduce((acc, r) => addBen(acc, r.beneficiaries), emptyBenSum()),
    [s6Rows]
  );

  const s7Rows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s7SdpLong || [])
        .filter((r) => r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue, r.noOfDays))
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
  }, [periodReports]);
  const s7Total = useMemo(
    () => s7Rows.reduce((acc, r) => addBen(acc, r.beneficiaries), emptyBenSum()),
    [s7Rows]
  );

  const s8Groups = useMemo(() => {
    return SECTION_8_ACTIVITIES.map((activity) => {
      const rows = periodReports.flatMap((rep) =>
        (rep.sections?.s8OtherExtension || [])
          .filter(
            (r) =>
              r.activity === activity &&
              (r.no.trim() ||
                r.extMale > 0 ||
                r.extFemale > 0 ||
                hasBeneficiariesOrText(r.beneficiaries, r.venue, r.objectives))
          )
          .map((r) => ({ ...r, scientistName: rep.scientistName }))
      );
      const total = rows.reduce(
        (acc, r) => ({
          ben: addBen(acc.ben, r.beneficiaries),
          no: acc.no + toNonNegInt(r.no),
          extM: acc.extM + toNonNegInt(r.extMale),
          extF: acc.extF + toNonNegInt(r.extFemale),
        }),
        { ben: emptyBenSum(), no: 0, extM: 0, extF: 0 }
      );
      return { activity, rows, total };
    }).filter((g) => g.rows.length > 0);
  }, [periodReports]);

  const s9Rows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s9OtherActivities || [])
        .filter((r) => r.achievements.trim().length > 0)
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
  }, [periodReports]);

  const s9RevenueTotal = useMemo(() => {
    return s9Rows
      .filter((r) => r.particulars.toLowerCase().includes('revenue'))
      .reduce((acc, r) => acc + toNonNegFloat(r.achievements.replace(/[^0-9.]/g, '')), 0);
  }, [s9Rows]);

  const s10Consolidated = useMemo(() => {
    return SECTION_10_DETAILS.map((detail) => {
      const rows = periodReports.flatMap((rep) =>
        (rep.sections?.s10SamplesAnalyzed || [])
          .filter(
            (r) =>
              r.details === detail &&
              (r.no.trim() || r.noOfFarmers.trim() || r.noOfVillages.trim() || r.amountRealized.trim())
          )
          .map((r) => ({ ...r, scientistName: rep.scientistName }))
      );
      const totalNo = rows.reduce((a, r) => a + toNonNegInt(r.no), 0);
      const totalFarmers = rows.reduce((a, r) => a + toNonNegInt(r.noOfFarmers), 0);
      const totalVillages = rows.reduce((a, r) => a + toNonNegInt(r.noOfVillages), 0);
      const totalAmt = rows.reduce(
        (a, r) => a + toNonNegFloat(r.amountRealized.replace(/[^0-9.]/g, '')),
        0
      );
      const names = Array.from(new Set(rows.map((r) => r.beneficiaryName).filter(Boolean))).join(', ');
      const sciNames = Array.from(new Set(rows.map((r) => r.scientistName))).join(', ');
      return { detail, totalNo, totalFarmers, totalVillages, totalAmt, names, sciNames, count: rows.length };
    });
  }, [periodReports]);

  const s11Rows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s11MobileAdvisory || [])
        .filter((r) => r.farmerName.trim() || r.noOfAdvisories.trim() || r.msgContent.trim())
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
  }, [periodReports]);

  const s12Rows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s12SeedProduced || [])
        .filter(
          (r) =>
            r.cropBreedName.trim() ||
            r.quantityQuintals.trim() ||
            hasBeneficiariesOrText(r.beneficiaries)
        )
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
  }, [periodReports]);
  const s12Total = useMemo(
    () =>
      s12Rows.reduce(
        (acc, r) => ({
          ben: addBen(acc.ben, r.beneficiaries),
          qty: acc.qty + toNonNegFloat(r.quantityQuintals),
        }),
        { ben: emptyBenSum(), qty: 0 }
      ),
    [s12Rows]
  );

  const s13Rows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s13SaplingsProduced || [])
        .filter(
          (r) =>
            r.cropVarietyName.trim() ||
            r.quantityNumbers.trim() ||
            hasBeneficiariesOrText(r.beneficiaries)
        )
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
  }, [periodReports]);
  const s13Total = useMemo(
    () =>
      s13Rows.reduce(
        (acc, r) => ({
          ben: addBen(acc.ben, r.beneficiaries),
          qty: acc.qty + toNonNegInt(r.quantityNumbers),
        }),
        { ben: emptyBenSum(), qty: 0 }
      ),
    [s13Rows]
  );

  const s14Rows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s14Livestock || [])
        .filter((r) => r.particulars.trim() || hasBeneficiariesOrText(r.beneficiaries))
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
  }, [periodReports]);
  const s14Total = useMemo(
    () => s14Rows.reduce((acc, r) => addBen(acc, r.beneficiaries), emptyBenSum()),
    [s14Rows]
  );

  const s15Consolidated = useMemo(() => {
    return SECTION_15_ITEMS.map((item) => {
      if (item.isGroupHeader) {
        return { ...item, isGroupHeader: true, programs: 0, participants: 0, themes: '', venues: '', dates: '', benNames: '', sciNames: '' };
      }
      const matches = periodReports.flatMap((rep) =>
        (rep.sections?.s15SoilHealth || [])
          .filter(
            (r) =>
              r.code === item.code &&
              (r.noOfPrograms.trim() ||
                r.noOfParticipants.trim() ||
                r.thematicAreas.trim() ||
                r.venue.trim() ||
                r.date.trim() ||
                r.beneficiaryName.trim())
          )
          .map((r) => ({ ...r, scientistName: rep.scientistName }))
      );
      return {
        ...item,
        isGroupHeader: false,
        programs: matches.reduce((a, r) => a + toNonNegInt(r.noOfPrograms), 0),
        participants: matches.reduce((a, r) => a + toNonNegInt(r.noOfParticipants), 0),
        themes: Array.from(new Set(matches.map((r) => r.thematicAreas.trim()).filter(Boolean))).join('; '),
        venues: Array.from(new Set(matches.map((r) => r.venue.trim()).filter(Boolean))).join('; '),
        dates: Array.from(new Set(matches.map((r) => r.date.trim()).filter(Boolean))).join('; '),
        benNames: Array.from(new Set(matches.map((r) => r.beneficiaryName.trim()).filter(Boolean))).join('; '),
        sciNames: Array.from(new Set(matches.map((r) => r.scientistName))).join(', '),
      };
    });
  }, [periodReports]);

  const s16Rows = useMemo(() => {
    return periodReports.flatMap((rep) =>
      (rep.sections?.s16Others || [])
        .filter(
          (r) =>
            r.title.trim() ||
            r.details.trim() ||
            r.remarks.trim() ||
            (r.beneficiaries ? hasBeneficiariesOrText(r.beneficiaries) : false)
        )
        .map((r) => ({
          ...r,
          beneficiaries: r.beneficiaries || emptyBeneficiaries(),
          scientistName: rep.scientistName,
        }))
    );
  }, [periodReports]);
  const s16Total = useMemo(
    () => s16Rows.reduce((acc, r) => addBen(acc, r.beneficiaries), emptyBenSum()),
    [s16Rows]
  );

  // Grand Consolidated Total across ALL submitted scientists (Section 17)
  const grandConsolidated = useMemo(() => {
    const extPersM = s8Groups.reduce((a, g) => a + g.total.extM, 0);
    const extPersF = s8Groups.reduce((a, g) => a + g.total.extF, 0);

    const sectionsOrder: Array<{ section: string; sum: BenSum }> = [
      { section: '1. On Farm Trials (OFT)', sum: s1Total.ben },
      { section: '2. Frontline Demonstrations (FLDs)', sum: s2Total.ben },
      {
        section: '3. Field Days / Kissan Gosthi (under FLDs)',
        sum: addBen(s3FieldTotal.ben, {
          scM: s3KissanTotal.ben.scM,
          scF: s3KissanTotal.ben.scF,
          stM: s3KissanTotal.ben.stM,
          stF: s3KissanTotal.ben.stF,
          obcM: s3KissanTotal.ben.obcM,
          obcF: s3KissanTotal.ben.obcF,
          otherM: s3KissanTotal.ben.otherM,
          otherF: s3KissanTotal.ben.otherF,
        }),
      },
      {
        section: '4. Diagnostic Services',
        sum: addBen(s4SciTotal, {
          scM: s4FarmerTotal.scM,
          scF: s4FarmerTotal.scF,
          stM: s4FarmerTotal.stM,
          stF: s4FarmerTotal.stF,
          obcM: s4FarmerTotal.obcM,
          obcF: s4FarmerTotal.obcF,
          otherM: s4FarmerTotal.otherM,
          otherF: s4FarmerTotal.otherF,
        }),
      },
      {
        section: '5. Trainings Conducted (PF/FW, RY, Ext.)',
        sum: s5Groups.reduce(
          (acc, g) =>
            addBen(acc, {
              scM: g.total.scM,
              scF: g.total.scF,
              stM: g.total.stM,
              stF: g.total.stF,
              obcM: g.total.obcM,
              obcF: g.total.obcF,
              otherM: g.total.otherM,
              otherF: g.total.otherF,
            }),
          emptyBenSum()
        ),
      },
      { section: '6. Skill Development (16–200 Hrs)', sum: s6Total },
      { section: '7. Skill Development (200+ Hrs)', sum: s7Total },
      {
        section: '8. Other Extension Activities (Farmers)',
        sum: s8Groups.reduce(
          (acc, g) =>
            addBen(acc, {
              scM: g.total.ben.scM,
              scF: g.total.ben.scF,
              stM: g.total.ben.stM,
              stF: g.total.ben.stF,
              obcM: g.total.ben.obcM,
              obcF: g.total.ben.obcF,
              otherM: g.total.ben.otherM,
              otherF: g.total.ben.otherF,
            }),
          emptyBenSum()
        ),
      },
      { section: '12. Crop Seed Produced', sum: s12Total.ben },
      { section: '13. Crop-wise Saplings Produced', sum: s13Total.ben },
      { section: '14. Livestock Strains & Fingerlings', sum: s14Total },
      { section: '16. Others (Participants)', sum: s16Total },
    ];

    const farmersGrand = sectionsOrder.reduce(
      (acc, r) => ({
        scM: acc.scM + r.sum.scM,
        scF: acc.scF + r.sum.scF,
        stM: acc.stM + r.sum.stM,
        stF: acc.stF + r.sum.stF,
        obcM: acc.obcM + r.sum.obcM,
        obcF: acc.obcF + r.sum.obcF,
        otherM: acc.otherM + r.sum.otherM,
        otherF: acc.otherF + r.sum.otherF,
        totalM: acc.totalM + r.sum.totalM,
        totalF: acc.totalF + r.sum.totalF,
        grandTotal: acc.grandTotal + r.sum.grandTotal,
      }),
      emptyBenSum()
    );

    return {
      rows: sectionsOrder,
      farmersGrand,
      extPersM,
      extPersF,
      extPersTotal: extPersM + extPersF,
      overallMale: farmersGrand.totalM + extPersM,
      overallFemale: farmersGrand.totalF + extPersF,
      overallBoth: farmersGrand.grandTotal + extPersM + extPersF,
    };
  }, [
    s1Total,
    s2Total,
    s3FieldTotal,
    s3KissanTotal,
    s4SciTotal,
    s4FarmerTotal,
    s5Groups,
    s6Total,
    s7Total,
    s8Groups,
    s12Total,
    s13Total,
    s14Total,
    s16Total,
  ]);

  const scientistSummary = useMemo(() => {
    return periodReports.map((rep) => {
      const { grand } = computeConsolidatedBreakdown(rep.sections);
      const extM = (rep.sections?.s8OtherExtension || []).reduce(
        (a, r) => a + toNonNegInt(r.extMale),
        0
      );
      const extF = (rep.sections?.s8OtherExtension || []).reduce(
        (a, r) => a + toNonNegInt(r.extFemale),
        0
      );
      return {
        report: rep,
        totalM: grand.totalM,
        totalF: grand.totalF,
        grandTotal: grand.grandTotal,
        extM,
        extF,
      };
    });
  }, [periodReports]);

  const handleExportExcel = () => {
    if (periodReports.length === 0) return;
    exportReportsToExcel(
      periodReports,
      [],
      `KVK_Pulwama_Consolidated_${fullYearMode ? year : `${year}_${String(month).padStart(2, '0')}`}`
    );
  };

  const handleDownloadPdf = () => {
    if (periodReports.length === 0 || generatingPdf) return;
    setGeneratingPdf(true);
    window.setTimeout(() => {
      try {
        exportConsolidatedReportToPdf({
          reports: periodReports,
          periodTitle,
          fileName: `KVK_Pulwama_Consolidated_MPR_${fullYearMode ? year : `${year}_${String(month).padStart(2, '0')}`}`,
          showCoverLetter,
          letterRef,
          letterDate,
          headName,
          headTitle,
        });
      } finally {
        setGeneratingPdf(false);
      }
    }, 30);
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Control Toolbar (hidden when printing) */}
      <div className="no-print bg-white border border-[#e2e5e2] rounded-lg p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[#151b18]">
              Consolidated Monthly Progress Report
            </h1>
            <p className="text-xs text-[#535e58] mt-0.5">
              Official ATARI format combining all submitted scientist reports for{' '}
              <strong>{periodLabel}</strong>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {periodReports.length} report{periodReports.length === 1 ? '' : 's'} merged
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={periodReports.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#d5dad5] text-[#151b18] rounded-md hover:bg-[#f2f4f2] disabled:opacity-45 whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={periodReports.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#d5dad5] text-[#151b18] rounded-md hover:bg-[#f2f4f2] disabled:opacity-45 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={periodReports.length === 0 || generatingPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] disabled:opacity-45 whitespace-nowrap cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              {generatingPdf ? 'Generating PDF...' : 'Download Official PDF (Fit A4)'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-[#ecefec]">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-[#535e58]" />
            <select
              aria-label="Select Year"
              value={year}
              onChange={(e) => {
                const nextYear = Number(e.target.value);
                onChangePeriod(nextYear, month);
                setLetterRef(`AU/KVK/Tech./MPR-200/${nextYear}/`);
              }}
              className="h-8 px-2.5 text-xs bg-white border border-[#d5dad5] rounded-md text-[#151b18]"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <select
              aria-label="Select Month"
              value={fullYearMode ? 'all' : String(month)}
              onChange={(e) => {
                if (e.target.value === 'all') {
                  setFullYearMode(true);
                } else {
                  setFullYearMode(false);
                  onChangePeriod(year, Number(e.target.value));
                }
              }}
              className="h-8 px-2.5 text-xs bg-white border border-[#d5dad5] rounded-md text-[#151b18]"
            >
              <option value="all">All Months (Full Year)</option>
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <select
            aria-label="Filter Report Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'submitted' | 'reviewed')}
            className="h-8 px-2.5 text-xs bg-white border border-[#d5dad5] rounded-md text-[#151b18]"
          >
            <option value="all">All Submitted &amp; Reviewed</option>
            <option value="submitted">Submitted Only</option>
            <option value="reviewed">Reviewed Only</option>
          </select>

          <label className="inline-flex items-center gap-1.5 text-xs text-[#3b443f] cursor-pointer ml-1">
            <input
              type="checkbox"
              checked={showCoverLetter}
              onChange={(e) => setShowCoverLetter(e.target.checked)}
              className="accent-[#14532d]"
            />
            Include ATARI Cover Letter
          </label>
        </div>

        {showCoverLetter && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-[#ecefec]">
            <div>
              <label className="block text-[11px] font-medium text-[#535e58] mb-1">
                Letter Ref No.
              </label>
              <input
                type="text"
                value={letterRef}
                onChange={(e) => setLetterRef(e.target.value)}
                className="w-full h-8 px-2.5 text-xs bg-white border border-[#d5dad5] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#535e58] mb-1">
                Letter Date
              </label>
              <input
                type="text"
                value={letterDate}
                onChange={(e) => setLetterDate(e.target.value)}
                className="w-full h-8 px-2.5 text-xs bg-white border border-[#d5dad5] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#535e58] mb-1">
                Head Name
              </label>
              <input
                type="text"
                value={headName}
                onChange={(e) => setHeadName(e.target.value)}
                className="w-full h-8 px-2.5 text-xs bg-white border border-[#d5dad5] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#535e58] mb-1">
                Designation &amp; Unit
              </label>
              <input
                type="text"
                value={headTitle}
                onChange={(e) => setHeadTitle(e.target.value)}
                className="w-full h-8 px-2.5 text-xs bg-white border border-[#d5dad5] rounded-md"
              />
            </div>
          </div>
        )}
      </div>

      {/* Quick KPI Summary Strip (no-print) */}
      <div className="no-print grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-[#e2e5e2] rounded-lg p-4">
          <div className="text-xs text-[#535e58]">Reports Merged</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#151b18] mt-1">
            {periodReports.length}
          </div>
        </div>
        <div className="bg-white border border-[#e2e5e2] rounded-lg p-4">
          <div className="text-xs text-[#535e58]">Consolidated Total Males</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#151b18] mt-1">
            {grandConsolidated.farmersGrand.totalM}
          </div>
        </div>
        <div className="bg-white border border-[#e2e5e2] rounded-lg p-4">
          <div className="text-xs text-[#535e58]">Consolidated Total Females</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#151b18] mt-1">
            {grandConsolidated.farmersGrand.totalF}
          </div>
        </div>
        <div className="bg-[#edf3ef] border border-[#b7d0bf] rounded-lg p-4">
          <div className="text-xs font-medium text-[#14532d]">Total of Both (M + F)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#14532d] mt-1">
            {grandConsolidated.farmersGrand.grandTotal}
          </div>
        </div>
      </div>

      {periodReports.length === 0 ? (
        <div className="bg-white border border-[#e2e5e2] rounded-lg p-12 text-center space-y-2">
          <FileText className="w-8 h-8 text-[#9aa39e] mx-auto" />
          <div className="text-sm font-medium text-[#151b18]">
            No submitted reports found for {periodLabel}
          </div>
          <p className="text-xs text-[#535e58]">
            Select a different month or year above, or wait for scientists to submit their Monthly Progress Reports.
          </p>
        </div>
      ) : (
        /* ============ PRINTABLE OFFICIAL CONSOLIDATED REPORT DOCUMENT ============ */
        <div className="print-sheet bg-white border border-[#cfd5cf] rounded-lg p-5 sm:p-8 space-y-7 text-[#111827] shadow-xs">
          {/* PAGE 1: Official Cover Letter */}
          {showCoverLetter && (
            <section className="print-page-break pb-8 border-b-2 border-[#14532d] space-y-8">
              <div className="text-center border-b-2 border-[#14532d] pb-4 space-y-1">
                <div className="text-sm sm:text-base font-bold tracking-wide text-[#111827]">
                  KRISHI VIGYAN KENDRA
                </div>
                <div className="text-xs sm:text-sm font-bold text-[#111827]">
                  PULWAMA, MALANGPORA 192308 J&amp;K
                </div>
                <div className="text-xs sm:text-sm font-bold text-[#111827]">
                  SHER-E-KASHMIR UNIVERSITY OF AGRICULTURAL SCIENCES AND TECHNOLOGY OF KASHMIR
                </div>
                <div className="text-[11px] text-[#374151] pt-0.5">
                  Phone: 01933-286952 · Fax: 01933-286952 · http://www.kvkmalangpora.com · Email: pcpulwama@gmail.com
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-between gap-2 text-xs font-medium">
                <div>No: {letterRef}</div>
                <div>Dated: {letterDate}</div>
              </div>

              <div className="text-xs leading-relaxed space-y-0.5">
                <div className="font-semibold">Director,</div>
                <div>ATARI,</div>
                <div>Zone-1 PAU Campus Ludhiana.</div>
              </div>

              <div className="text-xs font-bold">
                Sub: - Monthly Progress report for the Month of {periodTitle}.
              </div>

              <div className="text-xs leading-relaxed space-y-2">
                <div>Sir,</div>
                <p className="indent-8">
                  Kindly find enclosed Monthly Progress Report for the month of{' '}
                  <strong>{periodTitle}</strong> for favour of information &amp; necessary action at your end please.
                </p>
              </div>

              <div className="pt-8 flex justify-end">
                <div className="text-right text-xs space-y-1">
                  <div className="pb-6">Yours faithfully</div>
                  <div className="font-bold">{headName}</div>
                  <div>{headTitle}</div>
                </div>
              </div>

              <div className="text-xs space-y-1 pt-4">
                <div className="font-semibold">Copy to: -</div>
                <ul className="list-disc pl-6">
                  <li>Director Extension, SKUAST-K for favor of information.</li>
                </ul>
              </div>
            </section>
          )}

          {/* MAIN CONSOLIDATED HEADER */}
          <div className="text-center space-y-1 border-b border-[#cbd5e1] pb-3">
            <h2 className="text-sm sm:text-base font-bold text-[#111827]">
              Monthly Progress Report for the Month of {periodTitle}
            </h2>
            <div className="text-xs font-semibold text-[#1f2937]">
              Name of the KVK: Pulwama, Kashmir
            </div>
            <div className="text-[11px] text-[#4b5563]">
              Consolidated from {periodReports.length} submitted scientist report
              {periodReports.length === 1 ? '' : 's'} ({periodReports.map((r) => r.scientistName).join(', ')})
            </div>
          </div>

          {/* 1. Details of On Farm Trials (OFT) */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              1. Details of On Farm Trials (OFT) — {periodTitle}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[900px]">
                <thead>
                  <tr>
                    <th rowSpan={3} className={`${TH_GREEN} w-8`}>S. No</th>
                    <th rowSpan={3} className={TH_GREEN}>Title of OFT</th>
                    <th rowSpan={3} className={TH_GREEN}>Crop (Variety)</th>
                    <th rowSpan={3} className={TH_GREEN}>Date of Execution</th>
                    <th rowSpan={3} className={TH_GREEN}>Date of Completion</th>
                    <th rowSpan={3} className={TH_GREEN}>Village / Venue</th>
                    <th colSpan={11} className={TH_GREEN}>Achievements</th>
                    <th rowSpan={3} className={TH_GREEN}>Scientist Name</th>
                  </tr>
                  <tr>
                    <th rowSpan={2} className={TH_GREEN}>Area (ha)</th>
                    <th colSpan={2} className={TH_PEACH}>SC</th>
                    <th colSpan={2} className={TH_PEACH}>ST</th>
                    <th colSpan={2} className={TH_PEACH}>OBC</th>
                    <th colSpan={2} className={TH_PEACH}>Others</th>
                    <th colSpan={2} className={TH_PEACH}>Total</th>
                  </tr>
                  <tr>
                    <BenSubHeaders />
                  </tr>
                </thead>
                <tbody>
                  {s1Rows.length === 0 ? (
                    <tr>
                      <td colSpan={18} className={`${TD_CELL} text-center text-[#64748b]`}>
                        No OFT entries reported for this period.
                      </td>
                    </tr>
                  ) : (
                    s1Rows.map((r, i) => (
                      <tr key={r.id + i}>
                        <td className={TD_NUM}>{i + 1}.</td>
                        <td className={TD_CELL}>{r.title}</td>
                        <td className={TD_CELL}>{r.cropVariety}</td>
                        <td className={TD_CELL}>{r.dateExecution}</td>
                        <td className={TD_CELL}>{r.dateCompletion}</td>
                        <td className={TD_CELL}>{r.venue}</td>
                        <td className={TD_NUM}>{r.areaHectares}</td>
                        <BenCells b={r.beneficiaries} />
                        <td className={`${TD_CELL} font-medium`}>{r.scientistName}</td>
                      </tr>
                    ))
                  )}
                  <tr>
                    <td colSpan={6} className={TD_TOTAL_LABEL_ROSE}>Total</td>
                    <td className={TD_TOTAL_ROSE}>{s1Total.area ? s1Total.area.toFixed(2) : '0'}</td>
                    <BenTotalCells sum={s1Total.ben} />
                    <td className={TD_TOTAL_ROSE}>{s1Total.ben.grandTotal}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 2. Details of Frontline Demonstrations (FLDs) */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              2. Details of Frontline Demonstrations (FLDs) —
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[900px]">
                <thead>
                  <tr>
                    <th rowSpan={3} className={`${TH_GREEN} w-8`}>S. No</th>
                    <th rowSpan={3} className={TH_GREEN}>Title of FLD</th>
                    <th rowSpan={3} className={TH_GREEN}>No. of FLD Conducted</th>
                    <th rowSpan={3} className={TH_GREEN}>Date of Execution</th>
                    <th rowSpan={3} className={TH_GREEN}>Date of Completion</th>
                    <th rowSpan={3} className={TH_GREEN}>Venue</th>
                    <th colSpan={11} className={TH_GREEN}>Achievements</th>
                    <th rowSpan={3} className={TH_GREEN}>Scientist Name</th>
                  </tr>
                  <tr>
                    <th rowSpan={2} className={TH_GREEN}>Area (ha)</th>
                    <th colSpan={2} className={TH_PEACH}>SC</th>
                    <th colSpan={2} className={TH_PEACH}>ST</th>
                    <th colSpan={2} className={TH_PEACH}>OBC</th>
                    <th colSpan={2} className={TH_PEACH}>Others</th>
                    <th colSpan={2} className={TH_PEACH}>Total</th>
                  </tr>
                  <tr>
                    <BenSubHeaders />
                  </tr>
                </thead>
                <tbody>
                  {s2Rows.length === 0 ? (
                    <tr>
                      <td colSpan={18} className={`${TD_CELL} text-center text-[#64748b]`}>
                        No FLD entries reported for this period.
                      </td>
                    </tr>
                  ) : (
                    s2Rows.map((r, i) => (
                      <tr key={r.id + i}>
                        <td className={TD_NUM}>{i + 1}.</td>
                        <td className={TD_CELL}>{r.title}</td>
                        <td className={TD_NUM}>{r.fldCount}</td>
                        <td className={TD_CELL}>{r.dateExecution}</td>
                        <td className={TD_CELL}>{r.dateCompletion}</td>
                        <td className={TD_CELL}>{r.venue}</td>
                        <td className={TD_NUM}>{r.areaHectares}</td>
                        <BenCells b={r.beneficiaries} />
                        <td className={`${TD_CELL} font-medium`}>{r.scientistName}</td>
                      </tr>
                    ))
                  )}
                  <tr>
                    <td colSpan={2} className={TD_TOTAL_LABEL_ROSE}>Total</td>
                    <td className={TD_TOTAL_ROSE}>{s2Total.count}</td>
                    <td colSpan={3} className={TD_TOTAL_ROSE} />
                    <td className={TD_TOTAL_ROSE}>{s2Total.area ? s2Total.area.toFixed(2) : '0'}</td>
                    <BenTotalCells sum={s2Total.ben} />
                    <td className={TD_TOTAL_ROSE}>{s2Total.ben.grandTotal}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 3. Field Days / Kisan Gosthi under FLDs */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              3. Field days / Kisan Goshti organized under FLDs during the reported month —
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[900px]">
                <thead>
                  <tr>
                    <th rowSpan={3} className={TH_GREEN}>Name of Activity</th>
                    <th rowSpan={3} className={TH_GREEN}>No. of Activity</th>
                    <th rowSpan={3} className={TH_GREEN}>Date of Visit</th>
                    <th rowSpan={3} className={TH_GREEN}>Venue</th>
                    <th colSpan={11} className={TH_GREEN}>No. of Beneficiaries</th>
                    <th rowSpan={3} className={TH_GREEN}>Scientist Name</th>
                  </tr>
                  <tr>
                    <th colSpan={2} className={TH_PEACH}>SC</th>
                    <th colSpan={2} className={TH_PEACH}>ST</th>
                    <th colSpan={2} className={TH_PEACH}>OBC</th>
                    <th colSpan={2} className={TH_PEACH}>Others</th>
                    <th colSpan={3} className={TH_PEACH}>Total</th>
                  </tr>
                  <tr>
                    <BenSubHeaders withGrand />
                  </tr>
                </thead>
                <tbody>
                  {s3FieldDayRows.length === 0 ? (
                    <tr>
                      <td className={`${TD_CELL} font-semibold`}>Field Day</td>
                      <td colSpan={15} className={`${TD_CELL} text-center text-[#64748b]`}>Nil</td>
                    </tr>
                  ) : (
                    s3FieldDayRows.map((r, i) => (
                      <tr key={r.id + i}>
                        <td className={`${TD_CELL} font-semibold`}>{i === 0 ? 'Field Day' : ''}</td>
                        <td className={TD_NUM}>{r.noOfActivity}</td>
                        <td className={TD_CELL}>{r.dateOfVisit}</td>
                        <td className={TD_CELL}>{r.venue}</td>
                        <BenCells b={r.beneficiaries} withGrand />
                        <td className={`${TD_CELL} font-medium`}>{r.scientistName}</td>
                      </tr>
                    ))
                  )}
                  <tr>
                    <td className={TD_TOTAL_LABEL_ROSE}>Total (Field Day)</td>
                    <td className={TD_TOTAL_ROSE}>{s3FieldTotal.count}</td>
                    <td colSpan={2} className={TD_TOTAL_ROSE} />
                    <BenTotalCells sum={s3FieldTotal.ben} withGrand />
                    <td className={TD_TOTAL_ROSE} />
                  </tr>

                  {s3KissanRows.length === 0 ? (
                    <tr>
                      <td className={`${TD_CELL} font-semibold`}>Kissan Gosthi</td>
                      <td colSpan={15} className={`${TD_CELL} text-center text-[#64748b]`}>Nil</td>
                    </tr>
                  ) : (
                    s3KissanRows.map((r, i) => (
                      <tr key={r.id + i}>
                        <td className={`${TD_CELL} font-semibold`}>{i === 0 ? 'Kissan Gosthi' : ''}</td>
                        <td className={TD_NUM}>{r.noOfActivity}</td>
                        <td className={TD_CELL}>{r.dateOfVisit}</td>
                        <td className={TD_CELL}>{r.venue}</td>
                        <BenCells b={r.beneficiaries} withGrand />
                        <td className={`${TD_CELL} font-medium`}>{r.scientistName}</td>
                      </tr>
                    ))
                  )}
                  <tr>
                    <td className={TD_TOTAL_LABEL_ROSE}>Total (Kissan Gosthi)</td>
                    <td className={TD_TOTAL_ROSE}>{s3KissanTotal.count}</td>
                    <td colSpan={2} className={TD_TOTAL_ROSE} />
                    <BenTotalCells sum={s3KissanTotal.ben} withGrand />
                    <td className={TD_TOTAL_ROSE} />
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Diagnostic Services */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              4. Diagnostic Services during the reported month — {periodTitle}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[900px]">
                <thead>
                  <tr>
                    <th rowSpan={3} className={TH_GREEN}>Particulars</th>
                    <th rowSpan={3} className={TH_GREEN}>Villages / Venue</th>
                    <th rowSpan={3} className={TH_GREEN}>Dates</th>
                    <th colSpan={11} className={TH_GREEN}>No. of Beneficiaries</th>
                    <th rowSpan={3} className={TH_GREEN}>Scientist Name</th>
                  </tr>
                  <tr>
                    <th colSpan={2} className={TH_PEACH}>SC</th>
                    <th colSpan={2} className={TH_PEACH}>ST</th>
                    <th colSpan={2} className={TH_PEACH}>OBC</th>
                    <th colSpan={2} className={TH_PEACH}>Others</th>
                    <th colSpan={3} className={TH_PEACH}>Total</th>
                  </tr>
                  <tr>
                    <BenSubHeaders withGrand />
                  </tr>
                </thead>
                <tbody>
                  {s4SciRows.length === 0 ? (
                    <tr>
                      <td className={`${TD_CELL} font-semibold`}>Scientist&apos;s Visit to Farmers&apos; Fields</td>
                      <td colSpan={14} className={`${TD_CELL} text-center text-[#64748b]`}>Nil</td>
                    </tr>
                  ) : (
                    s4SciRows.map((r, i) => (
                      <tr key={r.id + i}>
                        <td className={`${TD_CELL} font-semibold`}>
                          {i === 0 ? "Scientist's Visit to Farmers' Fields" : ''}
                        </td>
                        <td className={TD_CELL}>{r.venue}</td>
                        <td className={TD_CELL}>{r.dateOfVisit}</td>
                        <BenCells b={r.beneficiaries} withGrand />
                        <td className={`${TD_CELL} font-medium`}>{r.scientistName}</td>
                      </tr>
                    ))
                  )}
                  <tr>
                    <td colSpan={3} className={TD_TOTAL_LABEL_ROSE}>Total</td>
                    <BenTotalCells sum={s4SciTotal} withGrand />
                    <td className={TD_TOTAL_ROSE}>{s4SciRows.length} entries</td>
                  </tr>

                  {s4FarmerRows.length === 0 ? (
                    <tr>
                      <td className={`${TD_CELL} font-semibold`}>Farmers&apos; Visit to KVK</td>
                      <td colSpan={14} className={`${TD_CELL} text-center text-[#64748b]`}>Nil</td>
                    </tr>
                  ) : (
                    s4FarmerRows.map((r, i) => (
                      <tr key={r.id + i}>
                        <td className={`${TD_CELL} font-semibold`}>
                          {i === 0 ? "Farmers' Visit to KVK" : ''}
                        </td>
                        <td className={TD_CELL}>{r.venue}</td>
                        <td className={TD_CELL}>{r.dateOfVisit}</td>
                        <BenCells b={r.beneficiaries} withGrand />
                        <td className={`${TD_CELL} font-medium`}>{r.scientistName}</td>
                      </tr>
                    ))
                  )}
                  <tr>
                    <td colSpan={3} className={TD_TOTAL_LABEL_ROSE}>Total</td>
                    <BenTotalCells sum={s4FarmerTotal} withGrand />
                    <td className={TD_TOTAL_ROSE}>{s4FarmerRows.length} entries</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 5. Trainings Conducted */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              5. Trainings conducted during the reported Month ({periodTitle}): —
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[960px]">
                <thead>
                  <tr>
                    <th rowSpan={3} className={TH_GREEN}>Date</th>
                    <th rowSpan={3} className={TH_GREEN}>Clientele</th>
                    <th rowSpan={3} className={TH_GREEN}>Discipline</th>
                    <th rowSpan={3} className={TH_GREEN}>Title of the Training Programme</th>
                    <th rowSpan={3} className={TH_GREEN}>Venue</th>
                    <th colSpan={11} className={TH_GREEN}>No. of Beneficiaries / Farmers Benefitted</th>
                    <th rowSpan={3} className={TH_GREEN}>Scientist Name</th>
                  </tr>
                  <tr>
                    <th colSpan={2} className={TH_PEACH}>SC</th>
                    <th colSpan={2} className={TH_PEACH}>ST</th>
                    <th colSpan={2} className={TH_PEACH}>OBC</th>
                    <th colSpan={2} className={TH_PEACH}>Others</th>
                    <th colSpan={3} className={TH_PEACH}>Total</th>
                  </tr>
                  <tr>
                    <BenSubHeaders withGrand />
                  </tr>
                </thead>
                <tbody>
                  {s5Groups.map((g) => (
                    <React.Fragment key={g.trainees}>
                      {g.rows.length === 0 ? (
                        <tr>
                          <td className={TD_CELL}>—</td>
                          <td className={`${TD_CELL} font-semibold`}>{g.trainees}</td>
                          <td colSpan={15} className={`${TD_CELL} text-center text-[#64748b]`}>Nil</td>
                        </tr>
                      ) : (
                        g.rows.map((r, i) => (
                          <tr key={r.id + i}>
                            <td className={TD_CELL}>{r.date}</td>
                            <td className={`${TD_CELL} font-semibold`}>{g.trainees}</td>
                            <td className={TD_CELL}>{r.discipline}</td>
                            <td className={TD_CELL}>{r.title}</td>
                            <td className={TD_CELL}>{r.venue}</td>
                            <BenCells b={r.beneficiaries} withGrand />
                            <td className={`${TD_CELL} font-medium`}>{r.scientistName}</td>
                          </tr>
                        ))
                      )}
                      <tr>
                        <td colSpan={5} className={TD_TOTAL_LABEL_ROSE}>Total ({g.trainees})</td>
                        <BenTotalCells sum={g.total} withGrand />
                        <td className={TD_TOTAL_ROSE}>{g.rows.length}</td>
                      </tr>
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 6. Skill Dev (16–200 Hrs) */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              6. Skill Development Programme Conducted During the Reported Month (16 Hrs. &amp; Less Than 200 Hrs.): —
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[900px]">
                <thead>
                  <tr>
                    <th rowSpan={3} className={`${TH_GREEN} w-8`}>S. No</th>
                    <th rowSpan={3} className={TH_GREEN}>Title of the Training</th>
                    <th rowSpan={3} className={TH_GREEN}>Date</th>
                    <th rowSpan={3} className={TH_GREEN}>Venue</th>
                    <th colSpan={10} className={TH_GREEN}>No. of Beneficiaries / Farmers Benefitted</th>
                    <th rowSpan={3} className={TH_GREEN}>No. of Days</th>
                    <th rowSpan={3} className={TH_GREEN}>Scientist Name</th>
                  </tr>
                  <tr>
                    <th colSpan={2} className={TH_PEACH}>SC</th>
                    <th colSpan={2} className={TH_PEACH}>ST</th>
                    <th colSpan={2} className={TH_PEACH}>OBC</th>
                    <th colSpan={2} className={TH_PEACH}>Others</th>
                    <th colSpan={2} className={TH_PEACH}>Total</th>
                  </tr>
                  <tr>
                    <BenSubHeaders />
                  </tr>
                </thead>
                <tbody>
                  {s6Rows.length === 0 ? (
                    <tr>
                      <td colSpan={16} className={`${TD_CELL} text-center text-[#64748b]`}>Nil</td>
                    </tr>
                  ) : (
                    s6Rows.map((r, i) => (
                      <tr key={r.id + i}>
                        <td className={TD_NUM}>{i + 1}.</td>
                        <td className={TD_CELL}>{r.title}</td>
                        <td className={TD_CELL}>{r.date}</td>
                        <td className={TD_CELL}>{r.venue}</td>
                        <BenCells b={r.beneficiaries} />
                        <td className={TD_NUM}>{r.noOfDays}</td>
                        <td className={`${TD_CELL} font-medium`}>{r.scientistName}</td>
                      </tr>
                    ))
                  )}
                  <tr>
                    <td colSpan={4} className={TD_TOTAL_LABEL_ROSE}>Total</td>
                    <BenTotalCells sum={s6Total} />
                    <td colSpan={2} className={TD_TOTAL_ROSE}>{s6Total.grandTotal}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 7. Skill Dev (200+ Hrs) */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              7. Skill Development Programme Conducted During the Reported Month (200 Hrs. &amp; Above): —
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[900px]">
                <thead>
                  <tr>
                    <th rowSpan={3} className={`${TH_GREEN} w-8`}>S. No</th>
                    <th rowSpan={3} className={TH_GREEN}>Title of the Training</th>
                    <th rowSpan={3} className={TH_GREEN}>Date</th>
                    <th rowSpan={3} className={TH_GREEN}>Venue</th>
                    <th colSpan={10} className={TH_GREEN}>No. of Beneficiaries / Farmers Benefitted</th>
                    <th rowSpan={3} className={TH_GREEN}>No. of Days</th>
                    <th rowSpan={3} className={TH_GREEN}>Scientist Name</th>
                  </tr>
                  <tr>
                    <th colSpan={2} className={TH_PEACH}>SC</th>
                    <th colSpan={2} className={TH_PEACH}>ST</th>
                    <th colSpan={2} className={TH_PEACH}>OBC</th>
                    <th colSpan={2} className={TH_PEACH}>Others</th>
                    <th colSpan={2} className={TH_PEACH}>Total</th>
                  </tr>
                  <tr>
                    <BenSubHeaders />
                  </tr>
                </thead>
                <tbody>
                  {s7Rows.length === 0 ? (
                    <tr>
                      <td colSpan={16} className={`${TD_CELL} text-center text-[#64748b]`}>Nil</td>
                    </tr>
                  ) : (
                    s7Rows.map((r, i) => (
                      <tr key={r.id + i}>
                        <td className={TD_NUM}>{i + 1}.</td>
                        <td className={TD_CELL}>{r.title}</td>
                        <td className={TD_CELL}>{r.date}</td>
                        <td className={TD_CELL}>{r.venue}</td>
                        <BenCells b={r.beneficiaries} />
                        <td className={TD_NUM}>{r.noOfDays}</td>
                        <td className={`${TD_CELL} font-medium`}>{r.scientistName}</td>
                      </tr>
                    ))
                  )}
                  <tr>
                    <td colSpan={4} className={TD_TOTAL_LABEL_ROSE}>Total</td>
                    <BenTotalCells sum={s7Total} />
                    <td colSpan={2} className={TD_TOTAL_ROSE}>{s7Total.grandTotal}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 8. Other Extension Activities */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              8. Other extension activities carried out during the reported month —
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[960px]">
                <thead>
                  <tr>
                    <th rowSpan={3} className={TH_GREEN}>Activity</th>
                    <th rowSpan={3} className={TH_GREEN}>Venue</th>
                    <th rowSpan={3} className={TH_GREEN}>No.</th>
                    <th colSpan={11} className={TH_GREEN}>No. of Farmers Benefitted</th>
                    <th colSpan={2} className={TH_GREEN}>Ext. Personnel</th>
                    <th rowSpan={3} className={TH_GREEN}>Scientist Name</th>
                  </tr>
                  <tr>
                    <th colSpan={2} className={TH_PEACH}>SC</th>
                    <th colSpan={2} className={TH_PEACH}>ST</th>
                    <th colSpan={2} className={TH_PEACH}>OBC</th>
                    <th colSpan={2} className={TH_PEACH}>Others</th>
                    <th colSpan={3} className={TH_PEACH}>Total</th>
                    <th rowSpan={2} className={TH_PEACH}>M</th>
                    <th rowSpan={2} className={TH_PEACH}>F</th>
                  </tr>
                  <tr>
                    <BenSubHeaders withGrand />
                  </tr>
                </thead>
                <tbody>
                  {s8Groups.length === 0 ? (
                    <tr>
                      <td colSpan={17} className={`${TD_CELL} text-center text-[#64748b]`}>
                        No extension activities reported for this period.
                      </td>
                    </tr>
                  ) : (
                    s8Groups.map((g) => (
                      <React.Fragment key={g.activity}>
                        {g.rows.map((r, i) => (
                          <tr key={`${g.activity}-${i}`}>
                            <td className={`${TD_CELL} font-medium`}>{i === 0 ? g.activity : ''}</td>
                            <td className={TD_CELL}>{r.venue}</td>
                            <td className={TD_NUM}>{r.no}</td>
                            <BenCells b={r.beneficiaries} withGrand />
                            <td className={TD_NUM}>{r.extMale || 0}</td>
                            <td className={TD_NUM}>{r.extFemale || 0}</td>
                            <td className={`${TD_CELL} font-medium`}>{r.scientistName}</td>
                          </tr>
                        ))}
                        <tr>
                          <td colSpan={2} className={TD_SUB_LABEL_GREEN}>Total</td>
                          <td className={TD_SUB_GREEN}>{g.total.no}</td>
                          <BenTotalCells sum={g.total.ben} variant="green" withGrand />
                          <td className={TD_SUB_GREEN}>{g.total.extM}</td>
                          <td className={TD_SUB_GREEN}>{g.total.extF}</td>
                          <td className={TD_SUB_GREEN} />
                        </tr>
                      </React.Fragment>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 9. Other Activities & Revenue */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              9. Other Activities During the Reported Month: —
            </h3>
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={TH_GREEN}>Particulars</th>
                  <th className={TH_GREEN}>Achievements</th>
                  <th className={TH_GREEN}>Scientist Name</th>
                </tr>
              </thead>
              <tbody>
                {s9Rows.length === 0 ? (
                  <tr>
                    <td colSpan={3} className={`${TD_CELL} text-center text-[#64748b]`}>Nil</td>
                  </tr>
                ) : (
                  s9Rows.map((r, i) => (
                    <tr key={i}>
                      <td className={TD_CELL}>{r.particulars}</td>
                      <td className={`${TD_CELL} font-mono tabular-nums`}>{r.achievements}</td>
                      <td className={`${TD_CELL} font-medium`}>{r.scientistName}</td>
                    </tr>
                  ))
                )}
                <tr>
                  <td className={TD_TOTAL_LABEL_ROSE}>Total Revenue Generated (Rs.)</td>
                  <td colSpan={2} className={`${TD_TOTAL_ROSE} text-left px-2`}>
                    {s9RevenueTotal.toLocaleString('en-IN')}/-
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* 10. Soil Samples Analyzed */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              10. Details of samples analyzed during the reported month:
            </h3>
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={TH_GREEN}>Details</th>
                  <th className={TH_GREEN}>No.</th>
                  <th className={TH_GREEN}>No. of Farmers</th>
                  <th className={TH_GREEN}>No. of Villages</th>
                  <th className={TH_GREEN}>Amount Realized (Rs.)</th>
                  <th className={TH_GREEN}>Scientist(s)</th>
                </tr>
              </thead>
              <tbody>
                {s10Consolidated.map((r) => (
                  <tr key={r.detail}>
                    <td className={`${TD_CELL} font-medium`}>{r.detail}</td>
                    <td className={TD_NUM}>{r.totalNo}</td>
                    <td className={TD_NUM}>{r.totalFarmers}</td>
                    <td className={TD_NUM}>{r.totalVillages}</td>
                    <td className={TD_NUM}>{r.totalAmt.toLocaleString('en-IN')}</td>
                    <td className={TD_CELL}>{r.sciNames || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* 11. Mobile / m-Kisan Advisories */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              11. Messages / calls attended through Mobiles / m-Kisan Portal during the reported month
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[820px]">
                <thead>
                  <tr>
                    <th rowSpan={2} className={`${TH_GREEN} w-8`}>S. No</th>
                    <th rowSpan={2} className={TH_GREEN}>No. / Name of Farmers Covered</th>
                    <th rowSpan={2} className={TH_GREEN}>No. of Advisories</th>
                    <th rowSpan={2} className={TH_GREEN}>MSG / Voice</th>
                    <th colSpan={7} className={TH_GREEN}>Type of Messages</th>
                    <th rowSpan={2} className={TH_GREEN}>Scientist Name</th>
                  </tr>
                  <tr>
                    <th className={TH_PEACH}>Crop</th>
                    <th className={TH_PEACH}>Livestock</th>
                    <th className={TH_PEACH}>Weather</th>
                    <th className={TH_PEACH}>Marketing</th>
                    <th className={TH_PEACH}>Awareness</th>
                    <th className={TH_PEACH}>Other Ent.</th>
                    <th className={TH_PEACH}>Any Other</th>
                  </tr>
                </thead>
                <tbody>
                  {s11Rows.length === 0 ? (
                    <tr>
                      <td colSpan={12} className={`${TD_CELL} text-center text-[#64748b]`}>Nil</td>
                    </tr>
                  ) : (
                    s11Rows.map((r, i) => (
                      <tr key={r.id + i}>
                        <td className={TD_NUM}>{String(i + 1).padStart(2, '0')}</td>
                        <td className={TD_CELL}>{r.farmerName}</td>
                        <td className={TD_NUM}>{r.noOfAdvisories}</td>
                        <td className={TD_CELL}>{r.msgContent || r.voiceMessage}</td>
                        <td className={TD_NUM}>{r.typeCrop || '—'}</td>
                        <td className={TD_NUM}>{r.typeLivestock || '—'}</td>
                        <td className={TD_NUM}>{r.typeWeather || '—'}</td>
                        <td className={TD_NUM}>{r.typeMarketing || '—'}</td>
                        <td className={TD_NUM}>{r.typeAwareness || '—'}</td>
                        <td className={TD_NUM}>{r.typeOtherEnterprises || '—'}</td>
                        <td className={TD_NUM}>{r.typeAnyOther || '—'}</td>
                        <td className={`${TD_CELL} font-medium`}>{r.scientistName}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 12. Crop Seed Produced */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              12. Crop Seed Produced during the reported Month:
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[820px]">
                <thead>
                  <tr>
                    <th rowSpan={2} className={TH_GREEN}>Crop</th>
                    <th rowSpan={2} className={TH_GREEN}>Name of the Crop/Breed</th>
                    <th rowSpan={2} className={TH_GREEN}>Quantity (q)</th>
                    <th colSpan={2} className={TH_PEACH}>SC</th>
                    <th colSpan={2} className={TH_PEACH}>ST</th>
                    <th colSpan={2} className={TH_PEACH}>OBC</th>
                    <th colSpan={2} className={TH_PEACH}>Others</th>
                    <th colSpan={2} className={TH_PEACH}>Total</th>
                    <th rowSpan={2} className={TH_GREEN}>Scientist</th>
                  </tr>
                  <tr>
                    <BenSubHeaders />
                  </tr>
                </thead>
                <tbody>
                  {s12Rows.length === 0 ? (
                    <tr>
                      <td colSpan={14} className={`${TD_CELL} text-center text-[#64748b]`}>Nil</td>
                    </tr>
                  ) : (
                    s12Rows.map((r, i) => (
                      <tr key={i}>
                        <td className={TD_CELL}>{r.crop}</td>
                        <td className={TD_CELL}>{r.cropBreedName}</td>
                        <td className={TD_NUM}>{r.quantityQuintals}</td>
                        <BenCells b={r.beneficiaries} />
                        <td className={TD_CELL}>{r.scientistName}</td>
                      </tr>
                    ))
                  )}
                  <tr>
                    <td colSpan={2} className={TD_TOTAL_LABEL_ROSE}>Total</td>
                    <td className={TD_TOTAL_ROSE}>{s12Total.qty.toFixed(2)}</td>
                    <BenTotalCells sum={s12Total.ben} />
                    <td className={TD_TOTAL_ROSE}>{s12Total.ben.grandTotal}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 13. Crop-wise Saplings Produced */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              13. Crop-wise Saplings Produced during the reported Month:
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[820px]">
                <thead>
                  <tr>
                    <th rowSpan={2} className={TH_GREEN}>Crop</th>
                    <th rowSpan={2} className={TH_GREEN}>Name of the Crop Variety</th>
                    <th rowSpan={2} className={TH_GREEN}>Quantity (Nos.)</th>
                    <th colSpan={2} className={TH_PEACH}>SC</th>
                    <th colSpan={2} className={TH_PEACH}>ST</th>
                    <th colSpan={2} className={TH_PEACH}>OBC</th>
                    <th colSpan={2} className={TH_PEACH}>Others</th>
                    <th colSpan={2} className={TH_PEACH}>Total</th>
                    <th rowSpan={2} className={TH_GREEN}>Scientist</th>
                  </tr>
                  <tr>
                    <BenSubHeaders />
                  </tr>
                </thead>
                <tbody>
                  {s13Rows.length === 0 ? (
                    <tr>
                      <td colSpan={14} className={`${TD_CELL} text-center text-[#64748b]`}>Nil</td>
                    </tr>
                  ) : (
                    s13Rows.map((r, i) => (
                      <tr key={i}>
                        <td className={TD_CELL}>{r.crop}</td>
                        <td className={TD_CELL}>{r.cropVarietyName}</td>
                        <td className={TD_NUM}>{r.quantityNumbers}</td>
                        <BenCells b={r.beneficiaries} />
                        <td className={TD_CELL}>{r.scientistName}</td>
                      </tr>
                    ))
                  )}
                  <tr>
                    <td colSpan={2} className={TD_TOTAL_LABEL_ROSE}>Total</td>
                    <td className={TD_TOTAL_ROSE}>{s13Total.qty}</td>
                    <BenTotalCells sum={s13Total.ben} />
                    <td className={TD_TOTAL_ROSE}>{s13Total.ben.grandTotal}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 14. Livestock Strains & Fingerlings */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              14. Live-Stock Strains and Finger Lings Produced (in Lakh):
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[780px]">
                <thead>
                  <tr>
                    <th rowSpan={2} className={`${TH_GREEN} w-8`}>S. No</th>
                    <th rowSpan={2} className={TH_GREEN}>Particulars</th>
                    <th colSpan={2} className={TH_PEACH}>SC</th>
                    <th colSpan={2} className={TH_PEACH}>ST</th>
                    <th colSpan={2} className={TH_PEACH}>OBC</th>
                    <th colSpan={2} className={TH_PEACH}>Others</th>
                    <th colSpan={2} className={TH_PEACH}>Total</th>
                    <th rowSpan={2} className={TH_GREEN}>Scientist</th>
                  </tr>
                  <tr>
                    <BenSubHeaders />
                  </tr>
                </thead>
                <tbody>
                  {s14Rows.length === 0 ? (
                    <tr>
                      <td colSpan={13} className={`${TD_CELL} text-center text-[#64748b]`}>Nil</td>
                    </tr>
                  ) : (
                    s14Rows.map((r, i) => (
                      <tr key={r.id + i}>
                        <td className={TD_NUM}>{i + 1}.</td>
                        <td className={TD_CELL}>{r.particulars}</td>
                        <BenCells b={r.beneficiaries} />
                        <td className={TD_CELL}>{r.scientistName}</td>
                      </tr>
                    ))
                  )}
                  <tr>
                    <td colSpan={2} className={TD_TOTAL_LABEL_ROSE}>Total</td>
                    <BenTotalCells sum={s14Total} />
                    <td className={TD_TOTAL_ROSE}>{s14Total.grandTotal}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 15. Programmes Conducted in Soil Health */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              15. Details of Programmes Conducted in Soil Health During the Reported Month:
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[820px]">
                <thead>
                  <tr>
                    <th className={`${TH_GREEN} w-10`}>S. No</th>
                    <th className={TH_GREEN}>Activity / Action Plan</th>
                    <th className={TH_GREEN}>No. of Programs</th>
                    <th className={TH_GREEN}>No. of Participants</th>
                    <th className={TH_GREEN}>Thematic Areas</th>
                    <th className={TH_GREEN}>Venue</th>
                    <th className={TH_GREEN}>Date</th>
                    <th className={TH_GREEN}>Scientist(s)</th>
                  </tr>
                </thead>
                <tbody>
                  {s15Consolidated.map((row) =>
                    row.isGroupHeader ? (
                      <tr key={row.code}>
                        <td className={`${TD_SUB_GREEN} font-bold`}>{row.code}</td>
                        <td colSpan={7} className={TD_SUB_LABEL_GREEN}>
                          {row.activity}
                        </td>
                      </tr>
                    ) : (
                      <tr key={row.code}>
                        <td className={TD_NUM}>{row.code}</td>
                        <td className={TD_CELL}>{row.activity}</td>
                        <td className={TD_NUM}>{row.programs || ''}</td>
                        <td className={TD_NUM}>{row.participants || ''}</td>
                        <td className={TD_CELL}>{row.themes}</td>
                        <td className={TD_CELL}>{row.venues}</td>
                        <td className={TD_CELL}>{row.dates}</td>
                        <td className={TD_CELL}>{row.sciNames}</td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 16. Other Activities / Others */}
          <section className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-bold text-[#111827]">
              16. Others —
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[900px]">
                <thead>
                  <tr>
                    <th rowSpan={3} className={`${TH_GREEN} w-8`}>S. No</th>
                    <th rowSpan={3} className={TH_GREEN}>Activity / Title &amp; Details</th>
                    <th rowSpan={3} className={TH_GREEN}>Date</th>
                    <th rowSpan={3} className={TH_GREEN}>Venue</th>
                    <th colSpan={11} className={TH_GREEN}>No. of Participants</th>
                    <th rowSpan={3} className={TH_GREEN}>Scientist Name</th>
                  </tr>
                  <tr>
                    <th colSpan={2} className={TH_PEACH}>SC</th>
                    <th colSpan={2} className={TH_PEACH}>ST</th>
                    <th colSpan={2} className={TH_PEACH}>OBC</th>
                    <th colSpan={2} className={TH_PEACH}>Others</th>
                    <th colSpan={3} className={TH_PEACH}>Total</th>
                  </tr>
                  <tr>
                    <BenSubHeaders withGrand />
                  </tr>
                </thead>
                <tbody>
                  {s16Rows.length === 0 ? (
                    <tr>
                      <td colSpan={16} className={`${TD_CELL} text-center text-[#64748b]`}>Nil</td>
                    </tr>
                  ) : (
                    s16Rows.map((r, i) => (
                      <tr key={r.id + i}>
                        <td className={TD_NUM}>{i + 1}.</td>
                        <td className={TD_CELL}>
                          <div className="font-semibold">{r.title}</div>
                          {r.details && <div className="text-[#374151] mt-0.5">{r.details}</div>}
                          {r.remarks && (
                            <div className="text-[#4b5563] italic mt-0.5">Remark: {r.remarks}</div>
                          )}
                        </td>
                        <td className={TD_CELL}>{r.date}</td>
                        <td className={TD_CELL}>{r.venue}</td>
                        <BenCells b={r.beneficiaries} withGrand />
                        <td className={`${TD_CELL} font-medium`}>{r.scientistName}</td>
                      </tr>
                    ))
                  )}
                  <tr>
                    <td colSpan={4} className={TD_TOTAL_LABEL_ROSE}>Total</td>
                    <BenTotalCells sum={s16Total} withGrand />
                    <td className={TD_TOTAL_ROSE} />
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 17. CONSOLIDATED TOTAL (MALE, FEMALE & TOTAL OF BOTH) */}
          <section className="space-y-3 pt-4 border-t-2 border-[#14532d] print-avoid-break">
            <h3 className="text-sm font-bold text-[#14532d]">
              17. Consolidated Total — Male, Female &amp; Total of Both ({periodTitle})
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[780px]">
                <thead>
                  <tr>
                    <th rowSpan={2} className={TH_GREEN}>Section</th>
                    <th colSpan={2} className={TH_PEACH}>SC</th>
                    <th colSpan={2} className={TH_PEACH}>ST</th>
                    <th colSpan={2} className={TH_PEACH}>OBC</th>
                    <th colSpan={2} className={TH_PEACH}>Others</th>
                    <th colSpan={3} className={`${TH_GREEN} bg-[#b7e1a1]`}>Consolidated Total</th>
                  </tr>
                  <tr>
                    <th className={TH_PEACH}>M</th>
                    <th className={TH_PEACH}>F</th>
                    <th className={TH_PEACH}>M</th>
                    <th className={TH_PEACH}>F</th>
                    <th className={TH_PEACH}>M</th>
                    <th className={TH_PEACH}>F</th>
                    <th className={TH_PEACH}>M</th>
                    <th className={TH_PEACH}>F</th>
                    <th className={TH_GREEN}>Total Male</th>
                    <th className={TH_GREEN}>Total Female</th>
                    <th className={TH_GREEN}>Total (M + F)</th>
                  </tr>
                </thead>
                <tbody>
                  {grandConsolidated.rows.map((row) => (
                    <tr key={row.section}>
                      <td className={`${TD_CELL} font-medium`}>{row.section}</td>
                      <td className={TD_NUM}>{row.sum.scM}</td>
                      <td className={TD_NUM}>{row.sum.scF}</td>
                      <td className={TD_NUM}>{row.sum.stM}</td>
                      <td className={TD_NUM}>{row.sum.stF}</td>
                      <td className={TD_NUM}>{row.sum.obcM}</td>
                      <td className={TD_NUM}>{row.sum.obcF}</td>
                      <td className={TD_NUM}>{row.sum.otherM}</td>
                      <td className={TD_NUM}>{row.sum.otherF}</td>
                      <td className={`${TD_NUM} font-bold`}>{row.sum.totalM}</td>
                      <td className={`${TD_NUM} font-bold`}>{row.sum.totalF}</td>
                      <td className={`${TD_NUM} font-bold bg-[#f1f5f9]`}>{row.sum.grandTotal}</td>
                    </tr>
                  ))}

                  {/* Grand Total of Beneficiaries/Farmers */}
                  <tr>
                    <td className={TD_TOTAL_LABEL_ROSE}>CONSOLIDATED TOTAL (FARMERS / PARTICIPANTS)</td>
                    <BenTotalCells sum={grandConsolidated.farmersGrand} withGrand />
                  </tr>

                  {/* Optional Extension Personnel row when non-zero */}
                  {grandConsolidated.extPersTotal > 0 && (
                    <>
                      <tr>
                        <td className={`${TD_CELL} font-medium italic`} colSpan={9}>
                          Additional Extension Personnel (Section 8)
                        </td>
                        <td className={`${TD_NUM} font-bold`}>{grandConsolidated.extPersM}</td>
                        <td className={`${TD_NUM} font-bold`}>{grandConsolidated.extPersF}</td>
                        <td className={`${TD_NUM} font-bold`}>{grandConsolidated.extPersTotal}</td>
                      </tr>
                      <tr>
                        <td className={TD_SUB_LABEL_GREEN} colSpan={9}>
                          GRAND TOTAL (INCLUDING EXTENSION PERSONNEL)
                        </td>
                        <td className={TD_SUB_GREEN}>{grandConsolidated.overallMale}</td>
                        <td className={TD_SUB_GREEN}>{grandConsolidated.overallFemale}</td>
                        <td className={TD_SUB_GREEN}>{grandConsolidated.overallBoth}</td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>

            {/* Bold Print-Ready Summary Cards */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="border border-[#4a5568] bg-[#f8fafc] rounded p-3 text-center print-color">
                <div className="text-[11px] font-medium text-[#374151]">Total Males</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#111827] mt-0.5">
                  {grandConsolidated.farmersGrand.totalM}
                </div>
              </div>
              <div className="border border-[#4a5568] bg-[#f8fafc] rounded p-3 text-center print-color">
                <div className="text-[11px] font-medium text-[#374151]">Total Females</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#111827] mt-0.5">
                  {grandConsolidated.farmersGrand.totalF}
                </div>
              </div>
              <div className="border border-[#14532d] bg-[#b7e1a1]/60 rounded p-3 text-center print-color">
                <div className="text-[11px] font-semibold text-[#14532d]">Total of Both (M + F)</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#14532d] mt-0.5">
                  {grandConsolidated.farmersGrand.grandTotal}
                </div>
              </div>
            </div>
          </section>

          {/* Scientist-wise Summary Table */}
          <section className="space-y-2 pt-3 print-avoid-break">
            <h4 className="text-xs font-bold text-[#1f2937] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 no-print" />
              Contributing Scientists Summary ({periodReports.length})
            </h4>
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={`${TH_GREEN} w-8`}>S. No</th>
                  <th className={TH_GREEN}>Scientist Name</th>
                  <th className={TH_GREEN}>Discipline</th>
                  <th className={TH_GREEN}>Submitted On</th>
                  <th className={TH_GREEN}>Total Male</th>
                  <th className={TH_GREEN}>Total Female</th>
                  <th className={TH_GREEN}>Total (M + F)</th>
                  {onPreviewReport && <th className={`${TH_GREEN} no-print`}>Action</th>}
                </tr>
              </thead>
              <tbody>
                {scientistSummary.map((s, i) => (
                  <tr key={s.report.id}>
                    <td className={TD_NUM}>{i + 1}.</td>
                    <td className={`${TD_CELL} font-semibold`}>{s.report.scientistName}</td>
                    <td className={TD_CELL}>{s.report.discipline}</td>
                    <td className={TD_NUM}>{s.report.submissionDate}</td>
                    <td className={TD_NUM}>{s.totalM}</td>
                    <td className={TD_NUM}>{s.totalF}</td>
                    <td className={`${TD_NUM} font-bold`}>{s.grandTotal}</td>
                    {onPreviewReport && (
                      <td className={`${TD_CELL} text-center no-print`}>
                        <button
                          type="button"
                          onClick={() => onPreviewReport(s.report)}
                          className="text-[10px] font-semibold text-[#14532d] hover:underline cursor-pointer"
                        >
                          View Individual
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                <tr>
                  <td colSpan={4} className={TD_TOTAL_LABEL_ROSE}>Total</td>
                  <td className={TD_TOTAL_ROSE}>{grandConsolidated.farmersGrand.totalM}</td>
                  <td className={TD_TOTAL_ROSE}>{grandConsolidated.farmersGrand.totalF}</td>
                  <td className={TD_TOTAL_ROSE}>{grandConsolidated.farmersGrand.grandTotal}</td>
                  {onPreviewReport && <td className={`${TD_TOTAL_ROSE} no-print`} />}
                </tr>
              </tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  );
};
