import jsPDF from 'jspdf';
import autoTable, { type RowInput, type CellDef } from 'jspdf-autotable';
import {
  Beneficiaries,
  MonthlyReport,
  SECTION_10_DETAILS,
  SECTION_15_ITEMS,
  SECTION_8_ACTIVITIES,
} from '../types/mpr';
import {
  calcBeneficiaryTotals,
  computeConsolidatedBreakdown,
  emptyBeneficiaries,
  hasBeneficiariesOrText,
  toNonNegFloat,
  toNonNegInt,
} from './mprHelpers';

export interface ConsolidatedPdfOptions {
  reports: MonthlyReport[];
  periodTitle: string;
  fileName: string;
  showCoverLetter: boolean;
  letterRef: string;
  letterDate: string;
  headName: string;
  headTitle: string;
}

const GREEN: [number, number, number] = [183, 225, 161]; // #b7e1a1
const PEACH: [number, number, number] = [248, 203, 173]; // #f8cbad
const ROSE: [number, number, number] = [243, 209, 220]; // #f3d1dc
const SUB_GREEN: [number, number, number] = [217, 234, 211]; // #d9ead3
const DARK_GREEN: [number, number, number] = [20, 83, 45]; // #14532d
const BORDER: [number, number, number] = [90, 102, 118];
const TEXT: [number, number, number] = [17, 24, 39];

const MARGIN_X = 8;
const MARGIN_TOP = 10;
const MARGIN_BOTTOM = 12;

interface BenAcc {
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

function emptyAcc(): BenAcc {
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

function addAcc(acc: BenAcc, b?: Partial<Beneficiaries>): BenAcc {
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

function gh(content: string, opts: Partial<CellDef> = {}): CellDef {
  return {
    content,
    styles: {
      fillColor: GREEN,
      textColor: TEXT,
      fontStyle: 'bold',
      halign: 'center',
      valign: 'middle',
      ...opts.styles,
    },
    ...opts,
  };
}

function ph(content: string, opts: Partial<CellDef> = {}): CellDef {
  return {
    content,
    styles: {
      fillColor: PEACH,
      textColor: TEXT,
      fontStyle: 'bold',
      halign: 'center',
      valign: 'middle',
      ...opts.styles,
    },
    ...opts,
  };
}

function rose(content: string | number, colSpan = 1, halign: 'left' | 'center' | 'right' = 'center'): CellDef {
  return {
    content: String(content),
    colSpan,
    styles: {
      fillColor: ROSE,
      textColor: TEXT,
      fontStyle: 'bold',
      halign,
      valign: 'middle',
    },
  };
}

function subGreen(content: string | number, colSpan = 1, halign: 'left' | 'center' | 'right' = 'center'): CellDef {
  return {
    content: String(content),
    colSpan,
    styles: {
      fillColor: SUB_GREEN,
      textColor: TEXT,
      fontStyle: 'bold',
      halign,
      valign: 'middle',
    },
  };
}

function benCells(b?: Partial<Beneficiaries>, withGrand = false): Array<string | CellDef> {
  const t = calcBeneficiaryTotals(b);
  const cells: Array<string | CellDef> = [
    String(t.scM),
    String(t.scF),
    String(t.stM),
    String(t.stF),
    String(t.obcM),
    String(t.obcF),
    String(t.otherM),
    String(t.otherF),
    { content: String(t.totalM), styles: { fontStyle: 'bold', halign: 'center' } },
    { content: String(t.totalF), styles: { fontStyle: 'bold', halign: 'center' } },
  ];
  if (withGrand) {
    cells.push({
      content: String(t.grandTotal),
      styles: { fontStyle: 'bold', halign: 'center', fillColor: [241, 245, 249] },
    });
  }
  return cells;
}

function benTotalCells(
  sum: BenAcc,
  variant: 'rose' | 'green' = 'rose',
  withGrand = false
): CellDef[] {
  const fn = variant === 'green' ? subGreen : rose;
  const cells: CellDef[] = [
    fn(sum.scM),
    fn(sum.scF),
    fn(sum.stM),
    fn(sum.stF),
    fn(sum.obcM),
    fn(sum.obcF),
    fn(sum.otherM),
    fn(sum.otherF),
    fn(sum.totalM),
    fn(sum.totalF),
  ];
  if (withGrand) cells.push(fn(sum.grandTotal));
  return cells;
}

function getLastY(doc: jsPDF): number {
  return ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? MARGIN_TOP);
}

export function exportConsolidatedReportToPdf(opts: ConsolidatedPdfOptions): void {
  const {
    reports,
    periodTitle,
    fileName,
    showCoverLetter,
    letterRef,
    letterDate,
    headName,
    headTitle,
  } = opts;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm
  const contentWidth = pageWidth - MARGIN_X * 2; // 281mm

  // ---------- Optional Page 1: Official ATARI Cover Letter ----------
  if (showCoverLetter) {
    const cx = pageWidth / 2;
    let cy = 22;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...DARK_GREEN);
    doc.text('KRISHI VIGYAN KENDRA', cx, cy, { align: 'center' });
    cy += 6.5;

    doc.setFontSize(11.5);
    doc.setTextColor(...TEXT);
    doc.text('PULWAMA, MALANGPORA 192308 J&K', cx, cy, { align: 'center' });
    cy += 6;

    doc.setFontSize(10.5);
    doc.text(
      'SHER-E-KASHMIR UNIVERSITY OF AGRICULTURAL SCIENCES AND TECHNOLOGY OF KASHMIR',
      cx,
      cy,
      { align: 'center' }
    );
    cy += 5.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(65, 75, 85);
    doc.text(
      'Phone: 01933-286952  |  Fax: 01933-286952  |  http://www.kvkmalangpora.com  |  Email: pcpulwama@gmail.com',
      cx,
      cy,
      { align: 'center' }
    );
    cy += 4.5;

    doc.setDrawColor(...DARK_GREEN);
    doc.setLineWidth(0.7);
    doc.line(24, cy, pageWidth - 24, cy);
    cy += 11;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...TEXT);
    doc.text(`No: ${letterRef}`, 24, cy);
    doc.text(`Dated: ${letterDate}`, pageWidth - 24, cy, { align: 'right' });
    cy += 14;

    doc.setFont('helvetica', 'bold');
    doc.text('Director,', 24, cy);
    cy += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.text('ATARI,', 24, cy);
    cy += 5.5;
    doc.text('Zone-1 PAU Campus Ludhiana.', 24, cy);
    cy += 14;

    doc.setFont('helvetica', 'bold');
    doc.text(`Sub: - Monthly Progress report for the Month of ${periodTitle}.`, 24, cy);
    cy += 13;

    doc.setFont('helvetica', 'normal');
    doc.text('Sir,', 24, cy);
    cy += 7;
    const body = `Kindly find enclosed Monthly Progress Report for the month of ${periodTitle} for favour of information & necessary action at your end please.`;
    doc.text(body, 36, cy, { maxWidth: pageWidth - 60 });
    cy += 34;

    doc.text('Yours faithfully', pageWidth - 24, cy, { align: 'right' });
    cy += 18;
    doc.setFont('helvetica', 'bold');
    doc.text(headName, pageWidth - 24, cy, { align: 'right' });
    cy += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.text(headTitle, pageWidth - 24, cy, { align: 'right' });
    cy += 18;

    doc.setFont('helvetica', 'bold');
    doc.text('Copy to: -', 24, cy);
    cy += 6;
    doc.setFont('helvetica', 'normal');
    doc.text('• Director Extension, SKUAST-K for favor of information.', 30, cy);

    doc.addPage('a4', 'landscape');
  }

  // ---------- Main Consolidated Header ----------
  let y = 13;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...DARK_GREEN);
  doc.text(`Monthly Progress Report for the Month of ${periodTitle}`, pageWidth / 2, y, {
    align: 'center',
  });
  y += 5;

  doc.setFontSize(9.5);
  doc.setTextColor(...TEXT);
  doc.text('Name of the KVK: Pulwama, Kashmir', pageWidth / 2, y, { align: 'center' });
  y += 4.2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(75, 85, 99);
  const sciList = Array.from(new Set(reports.map((r) => r.scientistName))).join(', ');
  const subHeader = `Consolidated from ${reports.length} submitted report${reports.length === 1 ? '' : 's'}${sciList ? ` (${sciList})` : ''}`;
  doc.text(subHeader, pageWidth / 2, y, { align: 'center', maxWidth: contentWidth });
  y += 3;
  doc.setDrawColor(...DARK_GREEN);
  doc.setLineWidth(0.4);
  doc.line(MARGIN_X, y, pageWidth - MARGIN_X, y);
  y += 5;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - MARGIN_BOTTOM) {
      doc.addPage('a4', 'landscape');
      y = MARGIN_TOP + 2;
    }
  };

  const sectionTitle = (title: string) => {
    ensureSpace(18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...DARK_GREEN);
    doc.text(title, MARGIN_X, y);
    y += 2;
  };

  const runTable = (head: RowInput[], body: RowInput[]) => {
    autoTable(doc, {
      startY: y,
      head,
      body,
      theme: 'grid',
      tableWidth: contentWidth,
      margin: { left: MARGIN_X, right: MARGIN_X, top: MARGIN_TOP, bottom: MARGIN_BOTTOM },
      styles: {
        font: 'helvetica',
        fontSize: 6.3,
        cellPadding: 1.15,
        textColor: TEXT,
        lineColor: BORDER,
        lineWidth: 0.15,
        overflow: 'linebreak',
        valign: 'middle',
      },
      headStyles: {
        fillColor: GREEN,
        textColor: TEXT,
        fontStyle: 'bold',
        halign: 'center',
        valign: 'middle',
        lineColor: BORDER,
        lineWidth: 0.2,
      },
    });
    y = getLastY(doc) + 5.5;
  };

  const benSubRow = (withGrand = false): RowInput => {
    const r: CellDef[] = [ph('M'), ph('F'), ph('M'), ph('F'), ph('M'), ph('F'), ph('M'), ph('F'), ph('M'), ph('F')];
    if (withGrand) r.push(ph('T'));
    return r;
  };

  // ---------- 1. OFT ----------
  const s1Rows = reports.flatMap((rep) =>
    (rep.sections?.s1Oft || [])
      .filter((r) => r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.cropVariety, r.venue))
      .map((r) => ({ ...r, scientistName: rep.scientistName }))
  );
  const s1Acc = s1Rows.reduce((a, r) => ({ ben: addAcc(a.ben, r.beneficiaries), area: a.area + toNonNegFloat(r.areaHectares) }), { ben: emptyAcc(), area: 0 });
  sectionTitle(`1. Details of On Farm Trials (OFT) — ${periodTitle}`);
  runTable(
    [
      [
        gh('S.No', { rowSpan: 3 }),
        gh('Title of OFT', { rowSpan: 3 }),
        gh('Crop (Variety)', { rowSpan: 3 }),
        gh('Date of Exec.', { rowSpan: 3 }),
        gh('Date of Comp.', { rowSpan: 3 }),
        gh('Village / Venue', { rowSpan: 3 }),
        gh('Achievements', { colSpan: 11 }),
        gh('Scientist Name', { rowSpan: 3 }),
      ],
      [
        gh('Area (ha)', { rowSpan: 2 }),
        ph('SC', { colSpan: 2 }),
        ph('ST', { colSpan: 2 }),
        ph('OBC', { colSpan: 2 }),
        ph('Others', { colSpan: 2 }),
        ph('Total', { colSpan: 2 }),
      ],
      benSubRow(),
    ],
    [
      ...(s1Rows.length === 0
        ? [[{ content: 'No OFT entries reported for this period.', colSpan: 18, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : s1Rows.map((r, i) => [
            `${i + 1}.`,
            r.title,
            r.cropVariety,
            r.dateExecution,
            r.dateCompletion,
            r.venue,
            r.areaHectares,
            ...benCells(r.beneficiaries),
            r.scientistName,
          ])),
      [rose('Total', 6, 'left'), rose(s1Acc.area ? s1Acc.area.toFixed(2) : '0'), ...benTotalCells(s1Acc.ben), rose(s1Acc.ben.grandTotal)],
    ]
  );

  // ---------- 2. FLD ----------
  const s2Rows = reports.flatMap((rep) =>
    (rep.sections?.s2Fld || [])
      .filter((r) => r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.fldCount, r.venue))
      .map((r) => ({ ...r, scientistName: rep.scientistName }))
  );
  const s2Acc = s2Rows.reduce(
    (a, r) => ({
      ben: addAcc(a.ben, r.beneficiaries),
      count: a.count + toNonNegInt(r.fldCount),
      area: a.area + toNonNegFloat(r.areaHectares),
    }),
    { ben: emptyAcc(), count: 0, area: 0 }
  );
  sectionTitle('2. Details of Frontline Demonstrations (FLDs)');
  runTable(
    [
      [
        gh('S.No', { rowSpan: 3 }),
        gh('Title of FLD', { rowSpan: 3 }),
        gh('No. of FLDs', { rowSpan: 3 }),
        gh('Date of Exec.', { rowSpan: 3 }),
        gh('Date of Comp.', { rowSpan: 3 }),
        gh('Venue', { rowSpan: 3 }),
        gh('Achievements', { colSpan: 11 }),
        gh('Scientist Name', { rowSpan: 3 }),
      ],
      [
        gh('Area (ha)', { rowSpan: 2 }),
        ph('SC', { colSpan: 2 }),
        ph('ST', { colSpan: 2 }),
        ph('OBC', { colSpan: 2 }),
        ph('Others', { colSpan: 2 }),
        ph('Total', { colSpan: 2 }),
      ],
      benSubRow(),
    ],
    [
      ...(s2Rows.length === 0
        ? [[{ content: 'No FLD entries reported for this period.', colSpan: 18, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : s2Rows.map((r, i) => [
            `${i + 1}.`,
            r.title,
            r.fldCount,
            r.dateExecution,
            r.dateCompletion,
            r.venue,
            r.areaHectares,
            ...benCells(r.beneficiaries),
            r.scientistName,
          ])),
      [rose('Total', 2, 'left'), rose(s2Acc.count), rose('', 3), rose(s2Acc.area ? s2Acc.area.toFixed(2) : '0'), ...benTotalCells(s2Acc.ben), rose(s2Acc.ben.grandTotal)],
    ]
  );

  // ---------- 3. Field Days / Kissan Gosthi ----------
  const s3Field = reports.flatMap((rep) =>
    (rep.sections?.s3FieldDays || [])
      .filter((r) => r.activity === 'Field Day' && hasBeneficiariesOrText(r.beneficiaries, r.noOfActivity, r.venue, r.objectives))
      .map((r) => ({ ...r, scientistName: rep.scientistName }))
  );
  const s3Kissan = reports.flatMap((rep) =>
    (rep.sections?.s3FieldDays || [])
      .filter((r) => r.activity === 'Kissan Gosthi' && hasBeneficiariesOrText(r.beneficiaries, r.noOfActivity, r.venue, r.objectives))
      .map((r) => ({ ...r, scientistName: rep.scientistName }))
  );
  const s3FieldAcc = s3Field.reduce((a, r) => ({ ben: addAcc(a.ben, r.beneficiaries), count: a.count + toNonNegInt(r.noOfActivity) }), { ben: emptyAcc(), count: 0 });
  const s3KissanAcc = s3Kissan.reduce((a, r) => ({ ben: addAcc(a.ben, r.beneficiaries), count: a.count + toNonNegInt(r.noOfActivity) }), { ben: emptyAcc(), count: 0 });
  sectionTitle('3. Field days / Kisan Goshti organized under FLDs');
  runTable(
    [
      [
        gh('Name of Activity', { rowSpan: 3 }),
        gh('No. of Activity', { rowSpan: 3 }),
        gh('Date of Visit', { rowSpan: 3 }),
        gh('Venue', { rowSpan: 3 }),
        gh('No. of Beneficiaries', { colSpan: 11 }),
        gh('Scientist Name', { rowSpan: 3 }),
      ],
      [
        ph('SC', { colSpan: 2 }),
        ph('ST', { colSpan: 2 }),
        ph('OBC', { colSpan: 2 }),
        ph('Others', { colSpan: 2 }),
        ph('Total', { colSpan: 3 }),
      ],
      benSubRow(true),
    ],
    [
      ...(s3Field.length === 0
        ? [['Field Day', { content: 'Nil', colSpan: 15, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : s3Field.map((r, i) => [i === 0 ? 'Field Day' : '', r.noOfActivity, r.dateOfVisit, r.venue, ...benCells(r.beneficiaries, true), r.scientistName])),
      [rose('Total (Field Day)', 1, 'left'), rose(s3FieldAcc.count), rose('', 2), ...benTotalCells(s3FieldAcc.ben, 'rose', true), rose('')],
      ...(s3Kissan.length === 0
        ? [['Kissan Gosthi', { content: 'Nil', colSpan: 15, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : s3Kissan.map((r, i) => [i === 0 ? 'Kissan Gosthi' : '', r.noOfActivity, r.dateOfVisit, r.venue, ...benCells(r.beneficiaries, true), r.scientistName])),
      [rose('Total (Kissan Gosthi)', 1, 'left'), rose(s3KissanAcc.count), rose('', 2), ...benTotalCells(s3KissanAcc.ben, 'rose', true), rose('')],
    ]
  );

  // ---------- 4. Diagnostic Services ----------
  const s4Sci = reports.flatMap((rep) =>
    (rep.sections?.s4Diagnostics || [])
      .filter((r) => r.particulars === "Scientist's Visit to Farmers' Fields" && hasBeneficiariesOrText(r.beneficiaries, r.venue, r.dateOfVisit, r.objectives))
      .map((r) => ({ ...r, scientistName: rep.scientistName }))
  );
  const s4Far = reports.flatMap((rep) =>
    (rep.sections?.s4Diagnostics || [])
      .filter((r) => r.particulars === "Farmers' Visit to KVK" && hasBeneficiariesOrText(r.beneficiaries, r.venue, r.dateOfVisit, r.objectives))
      .map((r) => ({ ...r, scientistName: rep.scientistName }))
  );
  const s4SciAcc = s4Sci.reduce((a, r) => addAcc(a, r.beneficiaries), emptyAcc());
  const s4FarAcc = s4Far.reduce((a, r) => addAcc(a, r.beneficiaries), emptyAcc());
  sectionTitle(`4. Diagnostic Services during the reported month — ${periodTitle}`);
  runTable(
    [
      [
        gh('Particulars', { rowSpan: 3 }),
        gh('Villages / Venue', { rowSpan: 3 }),
        gh('Dates', { rowSpan: 3 }),
        gh('No. of Beneficiaries', { colSpan: 11 }),
        gh('Scientist Name', { rowSpan: 3 }),
      ],
      [
        ph('SC', { colSpan: 2 }),
        ph('ST', { colSpan: 2 }),
        ph('OBC', { colSpan: 2 }),
        ph('Others', { colSpan: 2 }),
        ph('Total', { colSpan: 3 }),
      ],
      benSubRow(true),
    ],
    [
      ...(s4Sci.length === 0
        ? [["Scientist's Visit to Farmers' Fields", { content: 'Nil', colSpan: 14, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : s4Sci.map((r, i) => [i === 0 ? "Scientist's Visit to Farmers' Fields" : '', r.venue, r.dateOfVisit, ...benCells(r.beneficiaries, true), r.scientistName])),
      [rose('Total', 3, 'left'), ...benTotalCells(s4SciAcc, 'rose', true), rose(`${s4Sci.length} entries`)],
      ...(s4Far.length === 0
        ? [["Farmers' Visit to KVK", { content: 'Nil', colSpan: 14, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : s4Far.map((r, i) => [i === 0 ? "Farmers' Visit to KVK" : '', r.venue, r.dateOfVisit, ...benCells(r.beneficiaries, true), r.scientistName])),
      [rose('Total', 3, 'left'), ...benTotalCells(s4FarAcc, 'rose', true), rose(`${s4Far.length} entries`)],
    ]
  );

  // ---------- 5. Trainings Conducted ----------
  const s5Groups = (['PF/FW', 'RY', 'Extension Personnel'] as const).map((trainees) => {
    const rows = reports.flatMap((rep) =>
      (rep.sections?.s5Trainings || [])
        .filter((r) => r.trainees === trainees && (r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue, r.date)))
        .map((r) => ({ ...r, scientistName: rep.scientistName, discipline: rep.discipline }))
    );
    const total = rows.reduce((a, r) => addAcc(a, r.beneficiaries), emptyAcc());
    return { trainees, rows, total };
  });
  sectionTitle(`5. Trainings conducted during the reported Month (${periodTitle})`);
  runTable(
    [
      [
        gh('Date', { rowSpan: 3 }),
        gh('Clientele', { rowSpan: 3 }),
        gh('Discipline', { rowSpan: 3 }),
        gh('Title of Training Programme', { rowSpan: 3 }),
        gh('Venue', { rowSpan: 3 }),
        gh('No. of Beneficiaries', { colSpan: 11 }),
        gh('Scientist Name', { rowSpan: 3 }),
      ],
      [
        ph('SC', { colSpan: 2 }),
        ph('ST', { colSpan: 2 }),
        ph('OBC', { colSpan: 2 }),
        ph('Others', { colSpan: 2 }),
        ph('Total', { colSpan: 3 }),
      ],
      benSubRow(true),
    ],
    s5Groups.flatMap((g) => [
      ...(g.rows.length === 0
        ? [['—', g.trainees, { content: 'Nil', colSpan: 15, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : g.rows.map((r) => [r.date, g.trainees, r.discipline, r.title, r.venue, ...benCells(r.beneficiaries, true), r.scientistName])),
      [rose(`Total (${g.trainees})`, 5, 'left'), ...benTotalCells(g.total, 'rose', true), rose(g.rows.length)],
    ])
  );

  // ---------- 6. SDP (16–200 Hrs) ----------
  const s6Rows = reports.flatMap((rep) =>
    (rep.sections?.s6SdpShort || [])
      .filter((r) => r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue, r.noOfDays))
      .map((r) => ({ ...r, scientistName: rep.scientistName }))
  );
  const s6Acc = s6Rows.reduce((a, r) => addAcc(a, r.beneficiaries), emptyAcc());
  sectionTitle('6. Skill Development Programme (16 Hrs. & Less Than 200 Hrs.)');
  runTable(
    [
      [
        gh('S.No', { rowSpan: 3 }),
        gh('Title of Training', { rowSpan: 3 }),
        gh('Date', { rowSpan: 3 }),
        gh('Venue', { rowSpan: 3 }),
        gh('No. of Beneficiaries', { colSpan: 10 }),
        gh('Days', { rowSpan: 3 }),
        gh('Scientist Name', { rowSpan: 3 }),
      ],
      [ph('SC', { colSpan: 2 }), ph('ST', { colSpan: 2 }), ph('OBC', { colSpan: 2 }), ph('Others', { colSpan: 2 }), ph('Total', { colSpan: 2 })],
      benSubRow(),
    ],
    [
      ...(s6Rows.length === 0
        ? [[{ content: 'Nil', colSpan: 16, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : s6Rows.map((r, i) => [`${i + 1}.`, r.title, r.date, r.venue, ...benCells(r.beneficiaries), r.noOfDays, r.scientistName])),
      [rose('Total', 4, 'left'), ...benTotalCells(s6Acc), rose(s6Acc.grandTotal, 2)],
    ]
  );

  // ---------- 7. SDP (200+ Hrs) ----------
  const s7Rows = reports.flatMap((rep) =>
    (rep.sections?.s7SdpLong || [])
      .filter((r) => r.title.trim() || hasBeneficiariesOrText(r.beneficiaries, r.venue, r.noOfDays))
      .map((r) => ({ ...r, scientistName: rep.scientistName }))
  );
  const s7Acc = s7Rows.reduce((a, r) => addAcc(a, r.beneficiaries), emptyAcc());
  sectionTitle('7. Skill Development Programme (200 Hrs. & Above)');
  runTable(
    [
      [
        gh('S.No', { rowSpan: 3 }),
        gh('Title of Training', { rowSpan: 3 }),
        gh('Date', { rowSpan: 3 }),
        gh('Venue', { rowSpan: 3 }),
        gh('No. of Beneficiaries', { colSpan: 10 }),
        gh('Days', { rowSpan: 3 }),
        gh('Scientist Name', { rowSpan: 3 }),
      ],
      [ph('SC', { colSpan: 2 }), ph('ST', { colSpan: 2 }), ph('OBC', { colSpan: 2 }), ph('Others', { colSpan: 2 }), ph('Total', { colSpan: 2 })],
      benSubRow(),
    ],
    [
      ...(s7Rows.length === 0
        ? [[{ content: 'Nil', colSpan: 16, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : s7Rows.map((r, i) => [`${i + 1}.`, r.title, r.date, r.venue, ...benCells(r.beneficiaries), r.noOfDays, r.scientistName])),
      [rose('Total', 4, 'left'), ...benTotalCells(s7Acc), rose(s7Acc.grandTotal, 2)],
    ]
  );

  // ---------- 8. Other Extension Activities ----------
  const s8Groups = SECTION_8_ACTIVITIES.map((activity) => {
    const rows = reports.flatMap((rep) =>
      (rep.sections?.s8OtherExtension || [])
        .filter((r) => r.activity === activity && (r.no.trim() || r.extMale > 0 || r.extFemale > 0 || hasBeneficiariesOrText(r.beneficiaries, r.venue, r.objectives)))
        .map((r) => ({ ...r, scientistName: rep.scientistName }))
    );
    const total = rows.reduce(
      (a, r) => ({
        ben: addAcc(a.ben, r.beneficiaries),
        no: a.no + toNonNegInt(r.no),
        extM: a.extM + toNonNegInt(r.extMale),
        extF: a.extF + toNonNegInt(r.extFemale),
      }),
      { ben: emptyAcc(), no: 0, extM: 0, extF: 0 }
    );
    return { activity, rows, total };
  }).filter((g) => g.rows.length > 0);
  sectionTitle('8. Other Extension Activities Carried Out During the Reported Month');
  runTable(
    [
      [
        gh('Activity', { rowSpan: 3 }),
        gh('Venue', { rowSpan: 3 }),
        gh('No.', { rowSpan: 3 }),
        gh('No. of Farmers Benefitted', { colSpan: 11 }),
        gh('Ext.', { colSpan: 2 }),
        gh('Scientist Name', { rowSpan: 3 }),
      ],
      [
        ph('SC', { colSpan: 2 }),
        ph('ST', { colSpan: 2 }),
        ph('OBC', { colSpan: 2 }),
        ph('Others', { colSpan: 2 }),
        ph('Total', { colSpan: 3 }),
        ph('M', { rowSpan: 2 }),
        ph('F', { rowSpan: 2 }),
      ],
      benSubRow(true),
    ],
    s8Groups.length === 0
      ? [[{ content: 'No extension activities reported for this period.', colSpan: 17, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
      : s8Groups.flatMap((g) => [
          ...g.rows.map((r, i) => [
            i === 0 ? g.activity : '',
            r.venue,
            r.no,
            ...benCells(r.beneficiaries, true),
            String(r.extMale || 0),
            String(r.extFemale || 0),
            r.scientistName,
          ]),
          [subGreen('Total', 2, 'left'), subGreen(g.total.no), ...benTotalCells(g.total.ben, 'green', true), subGreen(g.total.extM), subGreen(g.total.extF), subGreen('')],
        ])
  );

  // ---------- 9. Other Activities & Revenue ----------
  const s9Rows = reports.flatMap((rep) =>
    (rep.sections?.s9OtherActivities || [])
      .filter((r) => r.achievements.trim().length > 0)
      .map((r) => ({ ...r, scientistName: rep.scientistName }))
  );
  const s9Rev = s9Rows
    .filter((r) => r.particulars.toLowerCase().includes('revenue'))
    .reduce((a, r) => a + toNonNegFloat(r.achievements.replace(/[^0-9.]/g, '')), 0);
  sectionTitle('9. Other Activities During the Reported Month');
  runTable(
    [[gh('Particulars'), gh('Achievements'), gh('Scientist Name')]],
    [
      ...(s9Rows.length === 0
        ? [[{ content: 'Nil', colSpan: 3, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : s9Rows.map((r) => [r.particulars, r.achievements, r.scientistName])),
      [rose('Total Revenue Generated (Rs.)', 1, 'left'), rose(`${s9Rev.toLocaleString('en-IN')}/-`, 2, 'left')],
    ]
  );

  // ---------- 10. Samples Analyzed ----------
  sectionTitle('10. Details of Samples Analyzed During the Reported Month');
  runTable(
    [[gh('Details'), gh('No.'), gh('No. of Farmers'), gh('No. of Villages'), gh('Amount Realized (Rs.)'), gh('Scientist(s)')]],
    SECTION_10_DETAILS.map((detail) => {
      const rows = reports.flatMap((rep) =>
        (rep.sections?.s10SamplesAnalyzed || [])
          .filter((r) => r.details === detail && (r.no.trim() || r.noOfFarmers.trim() || r.noOfVillages.trim() || r.amountRealized.trim()))
          .map((r) => ({ ...r, scientistName: rep.scientistName }))
      );
      return [
        detail,
        String(rows.reduce((a, r) => a + toNonNegInt(r.no), 0)),
        String(rows.reduce((a, r) => a + toNonNegInt(r.noOfFarmers), 0)),
        String(rows.reduce((a, r) => a + toNonNegInt(r.noOfVillages), 0)),
        rows.reduce((a, r) => a + toNonNegFloat(r.amountRealized.replace(/[^0-9.]/g, '')), 0).toLocaleString('en-IN'),
        Array.from(new Set(rows.map((r) => r.scientistName))).join(', ') || '—',
      ];
    })
  );

  // ---------- 11. Mobile Advisories ----------
  const s11Rows = reports.flatMap((rep) =>
    (rep.sections?.s11MobileAdvisory || [])
      .filter((r) => r.farmerName.trim() || r.noOfAdvisories.trim() || r.msgContent.trim())
      .map((r) => ({ ...r, scientistName: rep.scientistName }))
  );
  sectionTitle('11. Messages / Calls Attended Through Mobiles / m-Kisan Portal');
  runTable(
    [
      [
        gh('S.No', { rowSpan: 2 }),
        gh('No. / Name of Farmers', { rowSpan: 2 }),
        gh('Advisories', { rowSpan: 2 }),
        gh('MSG / Voice', { rowSpan: 2 }),
        gh('Type of Messages', { colSpan: 7 }),
        gh('Scientist Name', { rowSpan: 2 }),
      ],
      [ph('Crop'), ph('Livestock'), ph('Weather'), ph('Marketing'), ph('Awareness'), ph('Other Ent.'), ph('Any Other')],
    ],
    s11Rows.length === 0
      ? [[{ content: 'Nil', colSpan: 12, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
      : s11Rows.map((r, i) => [
          String(i + 1).padStart(2, '0'),
          r.farmerName,
          r.noOfAdvisories,
          r.msgContent || r.voiceMessage,
          r.typeCrop || '—',
          r.typeLivestock || '—',
          r.typeWeather || '—',
          r.typeMarketing || '—',
          r.typeAwareness || '—',
          r.typeOtherEnterprises || '—',
          r.typeAnyOther || '—',
          r.scientistName,
        ])
  );

  // ---------- 12. Crop Seed Produced ----------
  const s12Rows = reports.flatMap((rep) =>
    (rep.sections?.s12SeedProduced || [])
      .filter((r) => r.cropBreedName.trim() || r.quantityQuintals.trim() || hasBeneficiariesOrText(r.beneficiaries))
      .map((r) => ({ ...r, scientistName: rep.scientistName }))
  );
  const s12Acc = s12Rows.reduce((a, r) => ({ ben: addAcc(a.ben, r.beneficiaries), qty: a.qty + toNonNegFloat(r.quantityQuintals) }), { ben: emptyAcc(), qty: 0 });
  sectionTitle('12. Crop Seed Produced During the Reported Month');
  runTable(
    [
      [gh('Crop', { rowSpan: 2 }), gh('Crop / Breed', { rowSpan: 2 }), gh('Qty (q)', { rowSpan: 2 }), ph('SC', { colSpan: 2 }), ph('ST', { colSpan: 2 }), ph('OBC', { colSpan: 2 }), ph('Others', { colSpan: 2 }), ph('Total', { colSpan: 2 }), gh('Scientist', { rowSpan: 2 })],
      benSubRow(),
    ],
    [
      ...(s12Rows.length === 0
        ? [[{ content: 'Nil', colSpan: 14, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : s12Rows.map((r) => [r.crop, r.cropBreedName, r.quantityQuintals, ...benCells(r.beneficiaries), r.scientistName])),
      [rose('Total', 2, 'left'), rose(s12Acc.qty.toFixed(2)), ...benTotalCells(s12Acc.ben), rose(s12Acc.ben.grandTotal)],
    ]
  );

  // ---------- 13. Saplings Produced ----------
  const s13Rows = reports.flatMap((rep) =>
    (rep.sections?.s13SaplingsProduced || [])
      .filter((r) => r.cropVarietyName.trim() || r.quantityNumbers.trim() || hasBeneficiariesOrText(r.beneficiaries))
      .map((r) => ({ ...r, scientistName: rep.scientistName }))
  );
  const s13Acc = s13Rows.reduce((a, r) => ({ ben: addAcc(a.ben, r.beneficiaries), qty: a.qty + toNonNegInt(r.quantityNumbers) }), { ben: emptyAcc(), qty: 0 });
  sectionTitle('13. Crop-wise Saplings Produced During the Reported Month');
  runTable(
    [
      [gh('Crop', { rowSpan: 2 }), gh('Variety', { rowSpan: 2 }), gh('Qty (Nos.)', { rowSpan: 2 }), ph('SC', { colSpan: 2 }), ph('ST', { colSpan: 2 }), ph('OBC', { colSpan: 2 }), ph('Others', { colSpan: 2 }), ph('Total', { colSpan: 2 }), gh('Scientist', { rowSpan: 2 })],
      benSubRow(),
    ],
    [
      ...(s13Rows.length === 0
        ? [[{ content: 'Nil', colSpan: 14, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : s13Rows.map((r) => [r.crop, r.cropVarietyName, r.quantityNumbers, ...benCells(r.beneficiaries), r.scientistName])),
      [rose('Total', 2, 'left'), rose(s13Acc.qty), ...benTotalCells(s13Acc.ben), rose(s13Acc.ben.grandTotal)],
    ]
  );

  // ---------- 14. Livestock ----------
  const s14Rows = reports.flatMap((rep) =>
    (rep.sections?.s14Livestock || [])
      .filter((r) => r.particulars.trim() || hasBeneficiariesOrText(r.beneficiaries))
      .map((r) => ({ ...r, scientistName: rep.scientistName }))
  );
  const s14Acc = s14Rows.reduce((a, r) => addAcc(a, r.beneficiaries), emptyAcc());
  sectionTitle('14. Live-Stock Strains and Finger Lings Produced (in Lakh)');
  runTable(
    [
      [gh('S.No', { rowSpan: 2 }), gh('Particulars', { rowSpan: 2 }), ph('SC', { colSpan: 2 }), ph('ST', { colSpan: 2 }), ph('OBC', { colSpan: 2 }), ph('Others', { colSpan: 2 }), ph('Total', { colSpan: 2 }), gh('Scientist', { rowSpan: 2 })],
      benSubRow(),
    ],
    [
      ...(s14Rows.length === 0
        ? [[{ content: 'Nil', colSpan: 13, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : s14Rows.map((r, i) => [`${i + 1}.`, r.particulars, ...benCells(r.beneficiaries), r.scientistName])),
      [rose('Total', 2, 'left'), ...benTotalCells(s14Acc), rose(s14Acc.grandTotal)],
    ]
  );

  // ---------- 15. Soil Health ----------
  sectionTitle('15. Details of Programmes Conducted in Soil Health');
  runTable(
    [[gh('S.No'), gh('Activity / Action Plan'), gh('Programs'), gh('Participants'), gh('Thematic Areas'), gh('Venue'), gh('Date'), gh('Scientist(s)')]],
    SECTION_15_ITEMS.map((item) => {
      if (item.isGroupHeader) {
        return [subGreen(item.code), subGreen(item.activity, 7, 'left')];
      }
      const matches = reports.flatMap((rep) =>
        (rep.sections?.s15SoilHealth || [])
          .filter((r) => r.code === item.code && (r.noOfPrograms.trim() || r.noOfParticipants.trim() || r.thematicAreas.trim() || r.venue.trim() || r.date.trim()))
          .map((r) => ({ ...r, scientistName: rep.scientistName }))
      );
      return [
        item.code,
        item.activity,
        String(matches.reduce((a, r) => a + toNonNegInt(r.noOfPrograms), 0) || ''),
        String(matches.reduce((a, r) => a + toNonNegInt(r.noOfParticipants), 0) || ''),
        Array.from(new Set(matches.map((r) => r.thematicAreas.trim()).filter(Boolean))).join('; '),
        Array.from(new Set(matches.map((r) => r.venue.trim()).filter(Boolean))).join('; '),
        Array.from(new Set(matches.map((r) => r.date.trim()).filter(Boolean))).join('; '),
        Array.from(new Set(matches.map((r) => r.scientistName))).join(', '),
      ];
    })
  );

  // ---------- 16. Others ----------
  const s16Rows = reports.flatMap((rep) =>
    (rep.sections?.s16Others || [])
      .filter((r) => r.title.trim() || r.details.trim() || r.remarks.trim() || (r.beneficiaries ? hasBeneficiariesOrText(r.beneficiaries) : false))
      .map((r) => ({ ...r, beneficiaries: r.beneficiaries || emptyBeneficiaries(), scientistName: rep.scientistName }))
  );
  const s16Acc = s16Rows.reduce((a, r) => addAcc(a, r.beneficiaries), emptyAcc());
  sectionTitle('16. Others');
  runTable(
    [
      [
        gh('S.No', { rowSpan: 3 }),
        gh('Activity / Title & Details', { rowSpan: 3 }),
        gh('Date', { rowSpan: 3 }),
        gh('Venue', { rowSpan: 3 }),
        gh('No. of Participants', { colSpan: 11 }),
        gh('Scientist Name', { rowSpan: 3 }),
      ],
      [ph('SC', { colSpan: 2 }), ph('ST', { colSpan: 2 }), ph('OBC', { colSpan: 2 }), ph('Others', { colSpan: 2 }), ph('Total', { colSpan: 3 })],
      benSubRow(true),
    ],
    [
      ...(s16Rows.length === 0
        ? [[{ content: 'Nil', colSpan: 16, styles: { halign: 'center', textColor: [100, 116, 139] } } as CellDef]]
        : s16Rows.map((r, i) => [
            `${i + 1}.`,
            [r.title, r.details, r.remarks ? `Remark: ${r.remarks}` : ''].filter(Boolean).join('\n'),
            r.date,
            r.venue,
            ...benCells(r.beneficiaries, true),
            r.scientistName,
          ])),
      [rose('Total', 4, 'left'), ...benTotalCells(s16Acc, 'rose', true), rose('')],
    ]
  );

  // ---------- 17. Consolidated Total (Male, Female & Total of Both) ----------
  const s3TotalAcc = addAcc(s3FieldAcc.ben, {
    scM: s3KissanAcc.ben.scM,
    scF: s3KissanAcc.ben.scF,
    stM: s3KissanAcc.ben.stM,
    stF: s3KissanAcc.ben.stF,
    obcM: s3KissanAcc.ben.obcM,
    obcF: s3KissanAcc.ben.obcF,
    otherM: s3KissanAcc.ben.otherM,
    otherF: s3KissanAcc.ben.otherF,
  });
  const s4TotalAcc = addAcc(s4SciAcc, {
    scM: s4FarAcc.scM,
    scF: s4FarAcc.scF,
    stM: s4FarAcc.stM,
    stF: s4FarAcc.stF,
    obcM: s4FarAcc.obcM,
    obcF: s4FarAcc.obcF,
    otherM: s4FarAcc.otherM,
    otherF: s4FarAcc.otherF,
  });
  const s5TotalAcc = s5Groups.reduce(
    (a, g) => addAcc(a, { scM: g.total.scM, scF: g.total.scF, stM: g.total.stM, stF: g.total.stF, obcM: g.total.obcM, obcF: g.total.obcF, otherM: g.total.otherM, otherF: g.total.otherF }),
    emptyAcc()
  );
  const s8TotalAcc = s8Groups.reduce(
    (a, g) => addAcc(a, { scM: g.total.ben.scM, scF: g.total.ben.scF, stM: g.total.ben.stM, stF: g.total.ben.stF, obcM: g.total.ben.obcM, obcF: g.total.ben.obcF, otherM: g.total.ben.otherM, otherF: g.total.ben.otherF }),
    emptyAcc()
  );
  const extM = s8Groups.reduce((a, g) => a + g.total.extM, 0);
  const extF = s8Groups.reduce((a, g) => a + g.total.extF, 0);

  const consRows: Array<{ label: string; sum: BenAcc }> = [
    { label: '1. On Farm Trials (OFT)', sum: s1Acc.ben },
    { label: '2. Frontline Demonstrations (FLDs)', sum: s2Acc.ben },
    { label: '3. Field Days / Kissan Gosthi (under FLDs)', sum: s3TotalAcc },
    { label: '4. Diagnostic Services', sum: s4TotalAcc },
    { label: '5. Trainings Conducted (PF/FW, RY, Ext.)', sum: s5TotalAcc },
    { label: '6. Skill Development (16–200 Hrs)', sum: s6Acc },
    { label: '7. Skill Development (200+ Hrs)', sum: s7Acc },
    { label: '8. Other Extension Activities (Farmers)', sum: s8TotalAcc },
    { label: '12. Crop Seed Produced', sum: s12Acc.ben },
    { label: '13. Crop-wise Saplings Produced', sum: s13Acc.ben },
    { label: '14. Livestock Strains & Fingerlings', sum: s14Acc },
    { label: '16. Others (Participants)', sum: s16Acc },
  ];

  const farmersGrand = consRows.reduce(
    (a, r) =>
      addAcc(a, {
        scM: r.sum.scM,
        scF: r.sum.scF,
        stM: r.sum.stM,
        stF: r.sum.stF,
        obcM: r.sum.obcM,
        obcF: r.sum.obcF,
        otherM: r.sum.otherM,
        otherF: r.sum.otherF,
      }),
    emptyAcc()
  );

  sectionTitle(`17. Consolidated Total — Male, Female & Total of Both (${periodTitle})`);
  runTable(
    [
      [gh('Section', { rowSpan: 2 }), ph('SC', { colSpan: 2 }), ph('ST', { colSpan: 2 }), ph('OBC', { colSpan: 2 }), ph('Others', { colSpan: 2 }), gh('Consolidated Total', { colSpan: 3 })],
      [ph('M'), ph('F'), ph('M'), ph('F'), ph('M'), ph('F'), ph('M'), ph('F'), gh('Total Male'), gh('Total Female'), gh('Total (M + F)')],
    ],
    [
      ...consRows.map((r) => [
        r.label,
        String(r.sum.scM),
        String(r.sum.scF),
        String(r.sum.stM),
        String(r.sum.stF),
        String(r.sum.obcM),
        String(r.sum.obcF),
        String(r.sum.otherM),
        String(r.sum.otherF),
        { content: String(r.sum.totalM), styles: { fontStyle: 'bold', halign: 'center' } } as CellDef,
        { content: String(r.sum.totalF), styles: { fontStyle: 'bold', halign: 'center' } } as CellDef,
        { content: String(r.sum.grandTotal), styles: { fontStyle: 'bold', halign: 'center', fillColor: [241, 245, 249] } } as CellDef,
      ]),
      [rose('CONSOLIDATED TOTAL (FARMERS / PARTICIPANTS)', 1, 'left'), ...benTotalCells(farmersGrand, 'rose', true)],
      ...(extM + extF > 0
        ? [
            [{ content: 'Additional Extension Personnel (Section 8)', colSpan: 9, styles: { fontStyle: 'italic' } } as CellDef, String(extM), String(extF), String(extM + extF)],
            [
              subGreen('GRAND TOTAL (INCLUDING EXTENSION PERSONNEL)', 9, 'left'),
              subGreen(farmersGrand.totalM + extM),
              subGreen(farmersGrand.totalF + extF),
              subGreen(farmersGrand.grandTotal + extM + extF),
            ],
          ]
        : []),
    ]
  );

  // ---------- Contributing Scientists Summary ----------
  sectionTitle(`Contributing Scientists Summary (${reports.length})`);
  runTable(
    [[gh('S.No'), gh('Scientist Name'), gh('Discipline'), gh('Submitted On'), gh('Total Male'), gh('Total Female'), gh('Total (M + F)')]],
    [
      ...reports.map((rep, i) => {
        const { grand } = computeConsolidatedBreakdown(rep.sections);
        return [
          `${i + 1}.`,
          rep.scientistName,
          rep.discipline,
          rep.submissionDate,
          String(grand.totalM),
          String(grand.totalF),
          { content: String(grand.grandTotal), styles: { fontStyle: 'bold', halign: 'center' } } as CellDef,
        ];
      }),
      [rose('Total', 4, 'left'), rose(farmersGrand.totalM), rose(farmersGrand.totalF), rose(farmersGrand.grandTotal)],
    ]
  );

  // ---------- Page Numbers Footer ----------
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `KVK Pulwama — Monthly Progress Report (${periodTitle})`,
      MARGIN_X,
      pageHeight - 5
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - MARGIN_X, pageHeight - 5, {
      align: 'right',
    });
  }

  const safeName = fileName.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`${safeName}.pdf`);
}
