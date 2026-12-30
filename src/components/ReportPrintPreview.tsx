import React, { useState } from 'react';
import { X, Printer, FileSpreadsheet, FileDown, CheckCircle2, RotateCcw } from 'lucide-react';
import { MonthlyReport, Beneficiaries } from '../types/mpr';
import {
  calcBeneficiaryTotals,
  computeConsolidatedBreakdown,
  emptyBeneficiaries,
} from '../lib/mprHelpers';
import { exportReportsToExcel } from '../lib/exporters';
import { exportConsolidatedReportToPdf } from '../lib/pdfExporter';

interface ReportPrintPreviewProps {
  report: MonthlyReport;
  isAdmin: boolean;
  onClose: () => void;
  onReviewAction?: (reportId: string, status: 'reviewed' | 'returned', remark: string) => Promise<void>;
}

const BenCells: React.FC<{ b: Beneficiaries }> = ({ b }) => {
  const t = calcBeneficiaryTotals(b);
  return (
    <>
      <td className="border border-[#cfd5cf] px-1.5 py-1 text-right font-mono tabular-nums text-[11px]">{t.scM}</td>
      <td className="border border-[#cfd5cf] px-1.5 py-1 text-right font-mono tabular-nums text-[11px]">{t.scF}</td>
      <td className="border border-[#cfd5cf] px-1.5 py-1 text-right font-mono tabular-nums text-[11px]">{t.stM}</td>
      <td className="border border-[#cfd5cf] px-1.5 py-1 text-right font-mono tabular-nums text-[11px]">{t.stF}</td>
      <td className="border border-[#cfd5cf] px-1.5 py-1 text-right font-mono tabular-nums text-[11px]">{t.obcM}</td>
      <td className="border border-[#cfd5cf] px-1.5 py-1 text-right font-mono tabular-nums text-[11px]">{t.obcF}</td>
      <td className="border border-[#cfd5cf] px-1.5 py-1 text-right font-mono tabular-nums text-[11px]">{t.otherM}</td>
      <td className="border border-[#cfd5cf] px-1.5 py-1 text-right font-mono tabular-nums text-[11px]">{t.otherF}</td>
      <td className="border border-[#cfd5cf] px-1.5 py-1 text-right font-mono tabular-nums font-semibold text-[11px] bg-[#f4f7f5]">{t.totalM}</td>
      <td className="border border-[#cfd5cf] px-1.5 py-1 text-right font-mono tabular-nums font-semibold text-[11px] bg-[#f4f7f5]">{t.totalF}</td>
    </>
  );
};

const BenHeaders: React.FC = () => (
  <>
    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px] font-medium">SC M</th>
    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px] font-medium">SC F</th>
    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px] font-medium">ST M</th>
    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px] font-medium">ST F</th>
    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px] font-medium">OBC M</th>
    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px] font-medium">OBC F</th>
    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px] font-medium">Oth M</th>
    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px] font-medium">Oth F</th>
    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px] font-semibold bg-[#eef3ef]">Tot M</th>
    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px] font-semibold bg-[#eef3ef]">Tot F</th>
  </>
);

export const ReportPrintPreview: React.FC<ReportPrintPreviewProps> = ({
  report,
  isAdmin,
  onClose,
  onReviewAction,
}) => {
  const [remark, setRemark] = useState(report.adminRemark || '');
  const [busy, setBusy] = useState(false);

  const handleAction = async (status: 'reviewed' | 'returned') => {
    if (!onReviewAction) return;
    setBusy(true);
    try {
      await onReviewAction(report.id, status, remark.trim());
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const s8Filled = report.sections.s8OtherExtension.filter(
    (r) => r.no || r.venue || calcBeneficiaryTotals(r.beneficiaries).grandTotal > 0 || r.extMale > 0 || r.extFemale > 0
  );
  const s15Filled = report.sections.s15SoilHealth.filter(
    (r) => !r.isGroupHeader && (r.noOfPrograms || r.noOfParticipants || r.thematicAreas || r.venue)
  );
  const consolidated = computeConsolidatedBreakdown(report.sections);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 no-print-bg">
      <div className="bg-white border border-[#e2e5e2] rounded-lg max-w-6xl w-full max-h-[92vh] flex flex-col print-sheet overflow-hidden">
        {/* Toolbar */}
        <div className="no-print flex items-center justify-between gap-4 px-5 py-3 border-b border-[#e2e5e2] bg-[#fafbfa]">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#151b18] truncate">
              {report.scientistName} · {report.periodLabel}
            </h2>
            <p className="text-xs text-[#535e58] truncate">
              {report.discipline} · Status: {report.status} · Submitted {report.submissionDate}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportReportsToExcel([report], [], `${report.scientistName}_${report.periodKey}`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#d5dad5] bg-white text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#d5dad5] bg-white text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={() =>
                exportConsolidatedReportToPdf({
                  reports: [report],
                  periodTitle: report.periodLabel,
                  fileName: `${report.scientistName}_${report.periodKey}_MPR`,
                  showCoverLetter: false,
                  letterRef: '',
                  letterDate: report.submissionDate,
                  headName: '',
                  headTitle: '',
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] whitespace-nowrap cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="p-1.5 text-[#535e58] hover:text-[#151b18] rounded-md hover:bg-[#ecefec] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          <div className="text-center border-b border-[#cfd5cf] pb-4">
            <h1 className="text-base font-bold text-[#151b18]">
              KVK Pulwama — Monthly Progress Report for the Month: {report.periodLabel}
            </h1>
            <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 mt-2 text-xs text-[#3b443f]">
              <span><strong>Scientist Name:</strong> {report.scientistName}</span>
              <span><strong>Discipline:</strong> {report.discipline}</span>
              <span><strong>Date of Submission:</strong> <span className="font-mono">{report.submissionDate}</span></span>
            </div>
          </div>

          {/* Summary KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="border border-[#e2e5e2] rounded p-2.5">
              <div className="text-[11px] text-[#535e58]">Total Beneficiaries</div>
              <div className="text-base font-semibold font-mono tabular-nums text-[#151b18]">
                {report.summaryMetrics.totalBeneficiaries}
              </div>
              <div className="text-[10px] text-[#6b756f] font-mono">
                M: {report.summaryMetrics.totalMale} · F: {report.summaryMetrics.totalFemale}
              </div>
            </div>
            <div className="border border-[#e2e5e2] rounded p-2.5">
              <div className="text-[11px] text-[#535e58]">OFT / FLD</div>
              <div className="text-base font-semibold font-mono tabular-nums text-[#151b18]">
                {report.summaryMetrics.oftCount} / {report.summaryMetrics.fldCount}
              </div>
            </div>
            <div className="border border-[#e2e5e2] rounded p-2.5">
              <div className="text-[11px] text-[#535e58]">Trainings / Field Days</div>
              <div className="text-base font-semibold font-mono tabular-nums text-[#151b18]">
                {report.summaryMetrics.trainingCount} / {report.summaryMetrics.fieldDayCount}
              </div>
            </div>
            <div className="border border-[#e2e5e2] rounded p-2.5">
              <div className="text-[11px] text-[#535e58]">Soil Samples / SMS</div>
              <div className="text-base font-semibold font-mono tabular-nums text-[#151b18]">
                {report.summaryMetrics.soilSamplesTested} / {report.summaryMetrics.smsSent}
              </div>
            </div>
          </div>

          {/* 1. OFT */}
          <section className="space-y-1.5">
            <h3 className="font-semibold text-[#151b18]">1. Details of On Farm Trials (OFT)</h3>
            {report.sections.s1Oft.length === 0 ? (
              <p className="text-[#6b756f]">Nil</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead className="bg-[#f4f6f4]">
                    <tr>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Title</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Crop</th>
                      <th className="border border-[#cfd5cf] px-2 py-1">Exec / Comp</th>
                      <th className="border border-[#cfd5cf] px-2 py-1">Area (ha)</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Venue</th>
                      <BenHeaders />
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Beneficiary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.sections.s1Oft.map((r) => (
                      <tr key={r.id}>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.title}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.cropVariety}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-[10px]">{r.dateExecution} {r.dateCompletion ? `→ ${r.dateCompletion}` : ''}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-right">{r.areaHectares}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.venue}</td>
                        <BenCells b={r.beneficiaries} />
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.beneficiaryName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 2. FLDs */}
          <section className="space-y-1.5">
            <h3 className="font-semibold text-[#151b18]">2. Details of Frontline Demonstrations (FLDs)</h3>
            {report.sections.s2Fld.length === 0 ? (
              <p className="text-[#6b756f]">Nil</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead className="bg-[#f4f6f4]">
                    <tr>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Title</th>
                      <th className="border border-[#cfd5cf] px-2 py-1">No.</th>
                      <th className="border border-[#cfd5cf] px-2 py-1">Area (ha)</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Venue</th>
                      <BenHeaders />
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Beneficiary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.sections.s2Fld.map((r) => (
                      <tr key={r.id}>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.title}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-right">{r.fldCount}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-right">{r.areaHectares}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.venue}</td>
                        <BenCells b={r.beneficiaries} />
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.beneficiaryName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 3. Field Days / Kissan Gosthi */}
          <section className="space-y-1.5">
            <h3 className="font-semibold text-[#151b18]">3. Field Days / Kissan Gosthi under FLDs</h3>
            {report.sections.s3FieldDays.length === 0 ? (
              <p className="text-[#6b756f]">Nil</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead className="bg-[#f4f6f4]">
                    <tr>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Activity</th>
                      <th className="border border-[#cfd5cf] px-2 py-1">No.</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Venue / Date</th>
                      <BenHeaders />
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Beneficiary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.sections.s3FieldDays.map((r) => (
                      <tr key={r.id}>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.activity}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-right">{r.noOfActivity}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.venue} {r.dateOfVisit ? `· ${r.dateOfVisit}` : ''}</td>
                        <BenCells b={r.beneficiaries} />
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.beneficiaryName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 4. Diagnostic */}
          <section className="space-y-1.5">
            <h3 className="font-semibold text-[#151b18]">4. Diagnostic Services</h3>
            {report.sections.s4Diagnostics.length === 0 ? (
              <p className="text-[#6b756f]">Nil</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead className="bg-[#f4f6f4]">
                    <tr>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Particulars</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Venue / Date</th>
                      <BenHeaders />
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Beneficiary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.sections.s4Diagnostics.map((r) => (
                      <tr key={r.id}>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.particulars}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.venue} {r.dateOfVisit ? `· ${r.dateOfVisit}` : ''}</td>
                        <BenCells b={r.beneficiaries} />
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.beneficiaryName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 5. Trainings */}
          <section className="space-y-1.5">
            <h3 className="font-semibold text-[#151b18]">5. Trainings Conducted</h3>
            {report.sections.s5Trainings.length === 0 ? (
              <p className="text-[#6b756f]">Nil</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead className="bg-[#f4f6f4]">
                    <tr>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Trainees</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Title</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Venue / Date</th>
                      <BenHeaders />
                    </tr>
                  </thead>
                  <tbody>
                    {report.sections.s5Trainings.map((r) => (
                      <tr key={r.id}>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.trainees}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.title}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.venue} {r.date ? `· ${r.date}` : ''}</td>
                        <BenCells b={r.beneficiaries} />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 6 & 7 SDP */}
          {(report.sections.s6SdpShort.length > 0 || report.sections.s7SdpLong.length > 0) && (
            <section className="space-y-1.5">
              <h3 className="font-semibold text-[#151b18]">6 & 7. Skill Development Programmes</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead className="bg-[#f4f6f4]">
                    <tr>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Category</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Title</th>
                      <th className="border border-[#cfd5cf] px-2 py-1">Days</th>
                      <BenHeaders />
                    </tr>
                  </thead>
                  <tbody>
                    {report.sections.s6SdpShort.map((r) => (
                      <tr key={r.id}>
                        <td className="border border-[#cfd5cf] px-2 py-1">16–200 Hrs</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.title}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-right">{r.noOfDays}</td>
                        <BenCells b={r.beneficiaries} />
                      </tr>
                    ))}
                    {report.sections.s7SdpLong.map((r) => (
                      <tr key={r.id}>
                        <td className="border border-[#cfd5cf] px-2 py-1">200+ Hrs</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.title}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-right">{r.noOfDays}</td>
                        <BenCells b={r.beneficiaries} />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 8. Other Extension */}
          {s8Filled.length > 0 && (
            <section className="space-y-1.5">
              <h3 className="font-semibold text-[#151b18]">8. Other Extension Activities</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead className="bg-[#f4f6f4]">
                    <tr>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Activity</th>
                      <th className="border border-[#cfd5cf] px-2 py-1">No.</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Venue</th>
                      <BenHeaders />
                      <th className="border border-[#cfd5cf] px-2 py-1">Ext M/F</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s8Filled.map((r) => (
                      <tr key={r.activity}>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.activity}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-right">{r.no}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.venue}</td>
                        <BenCells b={r.beneficiaries} />
                        <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-center">{r.extMale}/{r.extFemale}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 9, 10, 11 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="space-y-1">
              <h3 className="font-semibold text-[#151b18]">9. Other Activities</h3>
              <table className="w-full border-collapse">
                <tbody>
                  {report.sections.s9OtherActivities.map((r) => (
                    <tr key={r.particulars}>
                      <td className="border border-[#cfd5cf] px-2 py-1 font-medium">{r.particulars}</td>
                      <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-right">{r.achievements || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section className="space-y-1">
              <h3 className="font-semibold text-[#151b18]">10. Samples Analyzed</h3>
              <table className="w-full border-collapse">
                <thead className="bg-[#f4f6f4]">
                  <tr>
                    <th className="border border-[#cfd5cf] px-2 py-1 text-left">Details</th>
                    <th className="border border-[#cfd5cf] px-2 py-1">No.</th>
                    <th className="border border-[#cfd5cf] px-2 py-1">Farmers</th>
                    <th className="border border-[#cfd5cf] px-2 py-1">Rs.</th>
                  </tr>
                </thead>
                <tbody>
                  {report.sections.s10SamplesAnalyzed.map((r) => (
                    <tr key={r.details}>
                      <td className="border border-[#cfd5cf] px-2 py-1">{r.details}</td>
                      <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-right">{r.no || '—'}</td>
                      <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-right">{r.noOfFarmers || '—'}</td>
                      <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-right">{r.amountRealized || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          {/* 15. Soil Health */}
          {s15Filled.length > 0 && (
            <section className="space-y-1.5">
              <h3 className="font-semibold text-[#151b18]">15. Soil Health Programmes</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead className="bg-[#f4f6f4]">
                    <tr>
                      <th className="border border-[#cfd5cf] px-2 py-1">Code</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Activity</th>
                      <th className="border border-[#cfd5cf] px-2 py-1">Programs</th>
                      <th className="border border-[#cfd5cf] px-2 py-1">Participants</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Venue / Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s15Filled.map((r) => (
                      <tr key={r.code}>
                        <td className="border border-[#cfd5cf] px-2 py-1 font-mono">{r.code}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.activity}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-right">{r.noOfPrograms}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-right">{r.noOfParticipants}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.venue} {r.date ? `· ${r.date}` : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 16. Others */}
          {(report.sections.s16Others || []).length > 0 && (
            <section className="space-y-1.5">
              <h3 className="font-semibold text-[#151b18]">16. Others</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead className="bg-[#f4f6f4]">
                    <tr>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Title</th>
                      <th className="border border-[#cfd5cf] px-2 py-1">Date</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Venue</th>
                      <BenHeaders />
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Details</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Remarks</th>
                      <th className="border border-[#cfd5cf] px-2 py-1 text-left">Beneficiary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.sections.s16Others || []).map((r) => (
                      <tr key={r.id}>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.title}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 font-mono text-[10px]">{r.date}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.venue}</td>
                        <BenCells b={r.beneficiaries || emptyBeneficiaries()} />
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.details}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.remarks}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.beneficiaryName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 17. Consolidated Total */}
          <section className="space-y-1.5">
            <h3 className="font-semibold text-[#151b18]">
              17. Consolidated Total (Male, Female &amp; Total of Both)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead className="bg-[#f4f6f4]">
                  <tr>
                    <th className="border border-[#cfd5cf] px-2 py-1 text-left">Section</th>
                    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px]">SC M</th>
                    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px]">SC F</th>
                    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px]">ST M</th>
                    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px]">ST F</th>
                    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px]">OBC M</th>
                    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px]">OBC F</th>
                    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px]">Oth M</th>
                    <th className="border border-[#cfd5cf] px-1 py-1 text-[10px]">Oth F</th>
                    <th className="border border-[#cfd5cf] px-2 py-1 text-[10px] font-semibold bg-[#eaf0ec]">Total Male</th>
                    <th className="border border-[#cfd5cf] px-2 py-1 text-[10px] font-semibold bg-[#eaf0ec]">Total Female</th>
                    <th className="border border-[#cfd5cf] px-2 py-1 text-[10px] font-semibold bg-[#dce7df]">Total (M+F)</th>
                  </tr>
                </thead>
                <tbody>
                  {consolidated.rows
                    .filter((r) => r.grandTotal > 0)
                    .map((r) => (
                      <tr key={r.section}>
                        <td className="border border-[#cfd5cf] px-2 py-1">{r.section}</td>
                        <td className="border border-[#cfd5cf] px-1 py-1 text-right font-mono tabular-nums text-[11px]">{r.scM}</td>
                        <td className="border border-[#cfd5cf] px-1 py-1 text-right font-mono tabular-nums text-[11px]">{r.scF}</td>
                        <td className="border border-[#cfd5cf] px-1 py-1 text-right font-mono tabular-nums text-[11px]">{r.stM}</td>
                        <td className="border border-[#cfd5cf] px-1 py-1 text-right font-mono tabular-nums text-[11px]">{r.stF}</td>
                        <td className="border border-[#cfd5cf] px-1 py-1 text-right font-mono tabular-nums text-[11px]">{r.obcM}</td>
                        <td className="border border-[#cfd5cf] px-1 py-1 text-right font-mono tabular-nums text-[11px]">{r.obcF}</td>
                        <td className="border border-[#cfd5cf] px-1 py-1 text-right font-mono tabular-nums text-[11px]">{r.otherM}</td>
                        <td className="border border-[#cfd5cf] px-1 py-1 text-right font-mono tabular-nums text-[11px]">{r.otherF}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 text-right font-mono tabular-nums font-medium text-[11px]">{r.totalM}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 text-right font-mono tabular-nums font-medium text-[11px]">{r.totalF}</td>
                        <td className="border border-[#cfd5cf] px-2 py-1 text-right font-mono tabular-nums font-semibold text-[11px]">{r.grandTotal}</td>
                      </tr>
                    ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#edf3ef] font-semibold text-[#14532d]">
                    <td className="border border-[#c9d8cd] px-2 py-1.5">Consolidated Grand Total</td>
                    <td className="border border-[#c9d8cd] px-1 py-1.5 text-right font-mono tabular-nums text-[11px]">{consolidated.grand.scM}</td>
                    <td className="border border-[#c9d8cd] px-1 py-1.5 text-right font-mono tabular-nums text-[11px]">{consolidated.grand.scF}</td>
                    <td className="border border-[#c9d8cd] px-1 py-1.5 text-right font-mono tabular-nums text-[11px]">{consolidated.grand.stM}</td>
                    <td className="border border-[#c9d8cd] px-1 py-1.5 text-right font-mono tabular-nums text-[11px]">{consolidated.grand.stF}</td>
                    <td className="border border-[#c9d8cd] px-1 py-1.5 text-right font-mono tabular-nums text-[11px]">{consolidated.grand.obcM}</td>
                    <td className="border border-[#c9d8cd] px-1 py-1.5 text-right font-mono tabular-nums text-[11px]">{consolidated.grand.obcF}</td>
                    <td className="border border-[#c9d8cd] px-1 py-1.5 text-right font-mono tabular-nums text-[11px]">{consolidated.grand.otherM}</td>
                    <td className="border border-[#c9d8cd] px-1 py-1.5 text-right font-mono tabular-nums text-[11px]">{consolidated.grand.otherF}</td>
                    <td className="border border-[#c9d8cd] px-2 py-1.5 text-right font-mono tabular-nums text-[11px]">{consolidated.grand.totalM}</td>
                    <td className="border border-[#c9d8cd] px-2 py-1.5 text-right font-mono tabular-nums text-[11px]">{consolidated.grand.totalF}</td>
                    <td className="border border-[#c9d8cd] px-2 py-1.5 text-right font-mono tabular-nums text-[11px]">{consolidated.grand.grandTotal}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </div>

        {/* Admin Review Footer */}
        {isAdmin && onReviewAction && report.status !== 'draft' && (
          <div className="no-print border-t border-[#e2e5e2] bg-[#fafbfa] px-5 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              type="text"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="Optional coordinator remark (e.g., Approved for monthly compilation or please add FLD beneficiaries)"
              className="flex-1 px-3 py-2 text-xs bg-white border border-[#d5dad5] rounded-md focus:outline-none focus:border-[#14532d]"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction('returned')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#d97706] text-[#92400e] bg-[#fffbeb] rounded-md hover:bg-[#fef3c7] disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Return for Edit
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction('reviewed')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Mark Reviewed
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
