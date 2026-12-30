import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  FileSpreadsheet,
  Download,
  Mail,
  Eye,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  ArrowRight,
} from 'lucide-react';
import { MONTHS, MonthlyReport, Scientist } from '../types/mpr';
import { formatPeriodKey, formatPeriodLabel } from '../lib/mprHelpers';
import { exportReportsToExcel, exportSummaryToCsv } from '../lib/exporters';

interface DashboardViewProps {
  reports: MonthlyReport[];
  scientists: Scientist[];
  year: number;
  month: number;
  onChangePeriod: (year: number, month: number) => void;
  availableYears: number[];
  isAdmin: boolean;
  userEmail: string;
  onOpenForm: (year?: number, month?: number) => void;
  onPreviewReport: (report: MonthlyReport) => void;
  onGoToReminders: () => void;
  publicDashboard?: boolean;
}

function StatusText({ status }: { status: string }) {
  if (status === 'reviewed') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#15803d]">
        <CheckCircle2 className="w-3.5 h-3.5" /> Reviewed
      </span>
    );
  }
  if (status === 'submitted') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#14532d]">
        <CheckCircle2 className="w-3.5 h-3.5" /> Submitted
      </span>
    );
  }
  if (status === 'returned') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#b45309]">
        <AlertTriangle className="w-3.5 h-3.5" /> Returned
      </span>
    );
  }
  if (status === 'draft') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#535e58]">
        <Clock className="w-3.5 h-3.5" /> Draft
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#b91c1c]">
      <AlertTriangle className="w-3.5 h-3.5" /> Pending
    </span>
  );
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  reports,
  scientists,
  year,
  month,
  onChangePeriod,
  availableYears,
  isAdmin,
  userEmail,
  onOpenForm,
  onPreviewReport,
  onGoToReminders,
  publicDashboard = false,
}) => {
  const showFullTracking = isAdmin || publicDashboard;
  const periodKey = formatPeriodKey(year, month);
  const periodLabel = formatPeriodLabel(year, month);

  const periodReports = useMemo(
    () => reports.filter((r) => r.periodKey === periodKey),
    [reports, periodKey]
  );

  const yearReports = useMemo(
    () => reports.filter((r) => r.year === year),
    [reports, year]
  );

  const activeScientists = useMemo(
    () => scientists.filter((s) => s.active),
    [scientists]
  );

  const submittedPeriodReports = useMemo(
    () => periodReports.filter((r) => r.status === 'submitted' || r.status === 'reviewed'),
    [periodReports]
  );

  const totals = useMemo(() => {
    return submittedPeriodReports.reduce(
      (acc, r) => ({
        beneficiaries: acc.beneficiaries + (r.summaryMetrics.totalBeneficiaries || 0),
        oft: acc.oft + (r.summaryMetrics.oftCount || 0),
        fld: acc.fld + (r.summaryMetrics.fldCount || 0),
        trainings: acc.trainings + (r.summaryMetrics.trainingCount || 0),
        soilSamples: acc.soilSamples + (r.summaryMetrics.soilSamplesTested || 0),
      }),
      { beneficiaries: 0, oft: 0, fld: 0, trainings: 0, soilSamples: 0 }
    );
  }, [submittedPeriodReports]);

  const complianceRows = useMemo(() => {
    if (!showFullTracking) return [];
    const byEmail = new Map<string, MonthlyReport>();
    const byName = new Map<string, MonthlyReport>();
    for (const r of periodReports) {
      if (r.ownerEmail.trim()) byEmail.set(r.ownerEmail.toLowerCase(), r);
      byName.set(r.scientistName.trim().toLowerCase(), r);
    }

    const matchedReportIds = new Set<string>();
    const rosterRows = isAdmin
      ? activeScientists.map((s) => {
          const rep = byEmail.get(s.email.toLowerCase()) || byName.get(s.name.trim().toLowerCase()) || null;
          if (rep) matchedReportIds.add(rep.id);
          return {
            key: s.id,
            name: s.name,
            email: s.email,
            discipline: s.discipline,
            report: rep,
          };
        })
      : [];

    // Include any submitter not yet matched to the roster
    for (const r of periodReports) {
      if (!matchedReportIds.has(r.id)) {
        rosterRows.push({
          key: r.id,
          name: r.scientistName,
          email: isAdmin ? r.ownerEmail || 'No email provided' : '',
          discipline: r.discipline,
          report: r,
        });
      }
    }
    return rosterRows;
  }, [showFullTracking, isAdmin, activeScientists, periodReports]);

  const pendingCount = complianceRows.filter(
    (row) => !row.report || row.report.status === 'draft' || row.report.status === 'returned'
  ).length;

  const submittedCount = submittedPeriodReports.length;
  const totalExpected = Math.max(complianceRows.length, submittedCount);

  const monthlyChartData = useMemo(() => {
    return MONTHS.map((mName, idx) => {
      const mNum = idx + 1;
      const mReports = yearReports.filter(
        (r) => r.month === mNum && (r.status === 'submitted' || r.status === 'reviewed')
      );
      return {
        month: mName.slice(0, 3),
        submitted: mReports.length,
        beneficiaries: mReports.reduce((s, r) => s + (r.summaryMetrics.totalBeneficiaries || 0), 0),
      };
    });
  }, [yearReports]);

  const myPeriodReport = useMemo(
    () => periodReports.find((r) => r.ownerEmail.toLowerCase() === userEmail.toLowerCase()) || null,
    [periodReports, userEmail]
  );

  return (
    <div className="space-y-6">
      {/* Period Control Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#e2e5e2]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#151b18]">
            {showFullTracking ? `Submission Tracking — ${periodLabel}` : `My Progress Reports — ${year}`}
          </h1>
          <p className="text-xs text-[#535e58] mt-0.5">
            {isAdmin
              ? `${submittedCount} of ${totalExpected || 0} scientists submitted · ${pendingCount} pending for ${periodLabel}`
              : showFullTracking
                ? `${submittedCount} report${submittedCount === 1 ? '' : 's'} submitted for ${periodLabel} · Live updated automatically`
                : `Viewing monthly submissions and annual summary for ${year}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={month}
            onChange={(e) => onChangePeriod(year, Number(e.target.value))}
            aria-label="Select month"
            className="h-9 px-3 text-xs font-medium bg-white border border-[#d5dad5] rounded-md text-[#151b18] focus:outline-none focus:border-[#14532d]"
          >
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => onChangePeriod(Number(e.target.value), month)}
            aria-label="Select year"
            className="h-9 px-3 text-xs font-medium bg-white border border-[#d5dad5] rounded-md text-[#151b18] focus:outline-none focus:border-[#14532d]"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => exportReportsToExcel(periodReports, isAdmin ? scientists : [], periodKey)}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium bg-white border border-[#d5dad5] text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => exportSummaryToCsv(periodReports, periodKey)}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium bg-white border border-[#d5dad5] text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          {isAdmin ? (
            <button
              type="button"
              onClick={onGoToReminders}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] whitespace-nowrap cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              Remind Pending ({pendingCount})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenForm(year, month)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              {myPeriodReport ? 'Open Monthly Form' : `Fill ${MONTHS[month - 1]} Report`}
            </button>
          )}
        </div>
      </div>

      {/* KPI Row — Single elevation flat grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#e2e5e2] rounded-lg p-4">
          <div className="text-xs text-[#535e58]">
            {isAdmin ? 'Submissions Received' : showFullTracking ? 'Reports Submitted' : 'My Reports (This Year)'}
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#151b18] mt-1">
            {isAdmin
              ? `${submittedCount}/${totalExpected || 0}`
              : showFullTracking
                ? submittedCount
                : `${yearReports.filter((r) => r.status === 'submitted' || r.status === 'reviewed').length}/12`}
          </div>
          <div className="text-xs text-[#6b756f] mt-1">
            {showFullTracking ? `${periodLabel}` : `Year ${year}`}
          </div>
        </div>
        <div className="bg-white border border-[#e2e5e2] rounded-lg p-4">
          <div className="text-xs text-[#535e58]">Total Beneficiaries</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#151b18] mt-1">
            {totals.beneficiaries.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-[#6b756f] mt-1">{periodLabel}</div>
        </div>
        <div className="bg-white border border-[#e2e5e2] rounded-lg p-4">
          <div className="text-xs text-[#535e58]">OFT / FLD Recorded</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#151b18] mt-1">
            {totals.oft} / {totals.fld}
          </div>
          <div className="text-xs text-[#6b756f] mt-1">Trials &amp; demonstrations</div>
        </div>
        <div className="bg-white border border-[#e2e5e2] rounded-lg p-4">
          <div className="text-xs text-[#535e58]">Trainings / Soil Samples</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#151b18] mt-1">
            {totals.trainings} / {totals.soilSamples}
          </div>
          <div className="text-xs text-[#6b756f] mt-1">Completed in {MONTHS[month - 1]}</div>
        </div>
      </div>

      {/* Annual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#e2e5e2] rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#151b18]">
              Monthly Submissions ({year})
            </h2>
            <span className="text-xs text-[#6b756f]">Submitted &amp; reviewed</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ecefec" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#535e58' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#535e58' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 6,
                    border: '1px solid #e2e5e2',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="submitted" name="Submitted Reports" fill="#14532d" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#e2e5e2] rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#151b18]">
              Beneficiaries Reached ({year})
            </h2>
            <span className="text-xs text-[#6b756f]">Month-wise total</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ecefec" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#535e58' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#535e58' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 6,
                    border: '1px solid #e2e5e2',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="beneficiaries" name="Beneficiaries" fill="#3f624c" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Compliance Matrix (Admin / Live Public Dashboard) or Monthly Grid */}
      {showFullTracking ? (
        <div className="bg-white border border-[#e2e5e2] rounded-lg overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-[#e2e5e2]">
            <div>
              <h2 className="text-sm font-semibold text-[#151b18]">
                Scientist Submission Status — {periodLabel}
              </h2>
              <p className="text-xs text-[#535e58]">
                {isAdmin
                  ? 'Review submitted reports or return them for revision'
                  : 'Submitted reports reflect automatically on the Dashboard, Consolidated Report, and Archive'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => exportReportsToExcel(yearReports, isAdmin ? scientists : [], `Year_${year}`)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532d] hover:underline whitespace-nowrap cursor-pointer"
            >
              Export full {year} workbook <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {complianceRows.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-[#535e58]">
                No reports submitted for {periodLabel} yet.
              </p>
              <button
                type="button"
                onClick={() => onOpenForm(year, month)}
                className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] cursor-pointer"
              >
                {isAdmin ? 'Submit a Test Report' : `Submit ${MONTHS[month - 1]} Report`}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse min-w-[720px]">
                <thead>
                  <tr className="border-b border-[#e2e5e2] bg-[#fafbfa] text-xs text-[#535e58]">
                    <th className="py-2.5 px-4 text-left font-medium">Scientist</th>
                    <th className="py-2.5 px-4 text-left font-medium">Discipline</th>
                    <th className="py-2.5 px-4 text-left font-medium">Status</th>
                    <th className="py-2.5 px-4 text-right font-medium">Beneficiaries</th>
                    <th className="py-2.5 px-4 text-right font-medium">Submitted On</th>
                    <th className="py-2.5 px-4 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f2f0]">
                  {complianceRows.map((row) => (
                    <tr key={row.key} className="hover:bg-[#fafbfa]">
                      <td className="py-2.5 px-4">
                        <div className="text-sm font-medium text-[#151b18]">{row.name}</div>
                        {isAdmin && row.email && (
                          <div className="text-xs text-[#6b756f]">{row.email}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-[#535e58]">{row.discipline}</td>
                      <td className="py-2.5 px-4">
                        <StatusText status={row.report?.status || 'pending'} />
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#151b18]">
                        {row.report ? row.report.summaryMetrics.totalBeneficiaries : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#535e58]">
                        {row.report ? row.report.submissionDate : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {row.report ? (
                          <button
                            type="button"
                            onClick={() => onPreviewReport(row.report!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-[#d5dad5] bg-white rounded hover:bg-[#f2f4f2] text-[#151b18] whitespace-nowrap cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> {isAdmin ? 'View / Review' : 'View Report'}
                          </button>
                        ) : isAdmin ? (
                          <button
                            type="button"
                            onClick={onGoToReminders}
                            className="text-xs font-medium text-[#14532d] hover:underline whitespace-nowrap cursor-pointer"
                          >
                            Send reminder
                          </button>
                        ) : (
                          <span className="text-xs text-[#8b948e]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#e2e5e2] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#e2e5e2]">
            <h2 className="text-sm font-semibold text-[#151b18]">
              My Monthly Checklist — {year}
            </h2>
            <p className="text-xs text-[#535e58]">Click any month to fill, resume draft, or print your submitted report</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 divide-x divide-y divide-[#ecefec]">
            {MONTHS.map((mName, idx) => {
              const mNum = idx + 1;
              const rep = yearReports.find((r) => r.month === mNum);
              return (
                <div key={mName} className="p-4 flex flex-col justify-between gap-2.5 hover:bg-[#fafbfa]">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[#151b18]">{mName}</span>
                    <StatusText status={rep?.status || 'pending'} />
                  </div>
                  <div className="text-xs text-[#6b756f] font-mono tabular-nums">
                    {rep ? `${rep.summaryMetrics.totalBeneficiaries} beneficiaries` : 'Not started'}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenForm(year, mNum)}
                      className="text-xs font-medium text-[#14532d] hover:underline cursor-pointer"
                    >
                      {rep && (rep.status === 'submitted' || rep.status === 'reviewed')
                        ? 'Open'
                        : rep
                          ? 'Continue'
                          : 'Start report'}
                    </button>
                    {rep && (
                      <>
                        <span className="text-[#cfd5cf]">·</span>
                        <button
                          type="button"
                          onClick={() => onPreviewReport(rep)}
                          className="text-xs text-[#535e58] hover:text-[#151b18] cursor-pointer"
                        >
                          Print / PDF
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
