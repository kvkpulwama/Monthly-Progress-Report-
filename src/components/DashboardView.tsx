import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  GraduationCap,
  Layers,
  Mail,
  Search,
  Sprout,
  TrendingUp,
  Users,
} from 'lucide-react';
import heroOrchardImg from '../assets/images/hero_pulwama_orchard_1798614823298.jpg';

const FIELD_TRIAL_IMG = '/assets/aistudio/FLC_Cucuirbits__Tomato_and_so_on___6__454aa6ea.jpeg';
const KISAN_TRAINING_IMG = '/assets/aistudio/Womens_Farmer_Day_images__18__454d4a44.jpeg';
const SOIL_LAB_IMG = '/assets/aistudio/World_Soil_Day-2026_5th_December__5__42836710.jpeg';
import { MONTHS, MonthlyReport, Scientist } from '../types/mpr';
import {
  computeConsolidatedBreakdown,
  formatPeriodKey,
  formatPeriodLabel,
} from '../lib/mprHelpers';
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
  onNavigate?: (view: 'consolidated' | 'archive' | 'format' | 'submit') => void;
}

type ScopeMode = 'month' | 'year';
type TrendTab = 'beneficiaries' | 'gender' | 'submissions';
type MixTab = 'category' | 'gender';
type StatusFilter = 'all' | 'submitted' | 'reviewed' | 'pending';

const CATEGORY_COLORS = {
  SC: '#0f766e', // Himalayan Teal
  ST: '#d97706', // Kashmir Saffron
  OBC: '#0369a1', // Alpine Sky
  Others: '#15803d', // Orchard Emerald
};

const GENDER_COLORS = {
  Male: '#0f766e', // Himalayan Teal
  Female: '#be185d', // Apple Blossom Rose
};

const DISCIPLINE_PALETTE = [
  '#15803d',
  '#0f766e',
  '#0369a1',
  '#d97706',
  '#be185d',
  '#4338ca',
  '#65a30d',
];

const SECTION_BAR_COLORS = [
  '#15803d',
  '#0f766e',
  '#0284c7',
  '#d97706',
  '#be185d',
  '#4f46e5',
  '#059669',
  '#b45309',
];

function StatusText({ status }: { status: string }) {
  if (status === 'reviewed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f766e]">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Reviewed
      </span>
    );
  }
  if (status === 'submitted') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803d]">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Submitted
      </span>
    );
  }
  if (status === 'returned') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#b45309]">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Returned
      </span>
    );
  }
  if (status === 'draft') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569]">
        <Clock className="w-3.5 h-3.5 shrink-0" /> Draft
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#dc2626]">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Pending
    </span>
  );
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name: string;
    value: number;
    color?: string;
    payload?: { fullMonth?: string };
  }>;
  label?: string;
}

function RichChartTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const fullLabel = payload[0]?.payload?.fullMonth || label;
  return (
    <div className="bg-[#0f172a]/95 text-white px-3.5 py-2.5 rounded-lg shadow-xl text-xs min-w-[148px]">
      <div className="font-semibold text-white/90 pb-1.5 mb-1.5 border-b border-white/15">
        {fullLabel}
      </div>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-white/75">
              <span
                className="w-2 h-2 rounded-sm shrink-0"
                style={{ backgroundColor: entry.color || '#22c55e' }}
              />
              {entry.name}
            </span>
            <span className="font-mono tabular-nums font-semibold text-white">
              {Number(entry.value || 0).toLocaleString('en-IN')}
            </span>
          </div>
        ))}
      </div>
    </div>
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
  onNavigate,
}) => {
  const showFullTracking = isAdmin || publicDashboard;
  const [scope, setScope] = useState<ScopeMode>('month');
  const [trendTab, setTrendTab] = useState<TrendTab>('beneficiaries');
  const [mixTab, setMixTab] = useState<MixTab>('category');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [spotlightImgFailed, setSpotlightImgFailed] = useState<Record<string, boolean>>({});

  const periodKey = formatPeriodKey(year, month);
  const periodLabel = formatPeriodLabel(year, month);
  const scopeLabel = scope === 'month' ? periodLabel : `Full Year ${year}`;

  const periodReports = useMemo(
    () => reports.filter((r) => r.periodKey === periodKey),
    [reports, periodKey]
  );

  const yearReports = useMemo(
    () => reports.filter((r) => r.year === year),
    [reports, year]
  );

  const activeScopeReports = useMemo(
    () => (scope === 'month' ? periodReports : yearReports),
    [scope, periodReports, yearReports]
  );

  const submittedScopeReports = useMemo(
    () => activeScopeReports.filter((r) => r.status === 'submitted' || r.status === 'reviewed'),
    [activeScopeReports]
  );

  const submittedPeriodReports = useMemo(
    () => periodReports.filter((r) => r.status === 'submitted' || r.status === 'reviewed'),
    [periodReports]
  );

  const activeScientists = useMemo(
    () => scientists.filter((s) => s.active),
    [scientists]
  );

  // Rich real aggregated metrics from active scope
  const totals = useMemo(() => {
    return submittedScopeReports.reduce(
      (acc, r) => ({
        beneficiaries: acc.beneficiaries + (r.summaryMetrics.totalBeneficiaries || 0),
        male: acc.male + (r.summaryMetrics.totalMale || 0),
        female: acc.female + (r.summaryMetrics.totalFemale || 0),
        sc: acc.sc + (r.summaryMetrics.scTotal || 0),
        st: acc.st + (r.summaryMetrics.stTotal || 0),
        obc: acc.obc + (r.summaryMetrics.obcTotal || 0),
        other: acc.other + (r.summaryMetrics.otherTotal || 0),
        oft: acc.oft + (r.summaryMetrics.oftCount || 0),
        fld: acc.fld + (r.summaryMetrics.fldCount || 0),
        fieldDays: acc.fieldDays + (r.summaryMetrics.fieldDayCount || 0),
        diagnostics: acc.diagnostics + (r.summaryMetrics.diagnosticCount || 0),
        trainings: acc.trainings + (r.summaryMetrics.trainingCount || 0),
        sdpShort: acc.sdpShort + (r.summaryMetrics.sdpShortCount || 0),
        sdpLong: acc.sdpLong + (r.summaryMetrics.sdpLongCount || 0),
        extension: acc.extension + (r.summaryMetrics.extensionCount || 0),
        soilSamples: acc.soilSamples + (r.summaryMetrics.soilSamplesTested || 0),
        smsSent: acc.smsSent + (r.summaryMetrics.smsSent || 0),
        seedQuintals: acc.seedQuintals + (r.summaryMetrics.seedQuintals || 0),
        saplings: acc.saplings + (r.summaryMetrics.saplingsCount || 0),
        revenue: acc.revenue + (r.summaryMetrics.revenueRs || 0),
      }),
      {
        beneficiaries: 0,
        male: 0,
        female: 0,
        sc: 0,
        st: 0,
        obc: 0,
        other: 0,
        oft: 0,
        fld: 0,
        fieldDays: 0,
        diagnostics: 0,
        trainings: 0,
        sdpShort: 0,
        sdpLong: 0,
        extension: 0,
        soilSamples: 0,
        smsSent: 0,
        seedQuintals: 0,
        saplings: 0,
        revenue: 0,
      }
    );
  }, [submittedScopeReports]);

  // Real active months count for the selected year
  const activeMonthsCount = useMemo(() => {
    const monthsSet = new Set<number>();
    for (const r of yearReports) {
      if (r.status === 'submitted' || r.status === 'reviewed') {
        monthsSet.add(r.month);
      }
    }
    return monthsSet.size;
  }, [yearReports]);

  // Compliance / submission rows
  const complianceRows = useMemo(() => {
    if (!showFullTracking) return [];
    const sourceReports = scope === 'month' ? periodReports : yearReports;
    const byEmail = new Map<string, MonthlyReport>();
    const byName = new Map<string, MonthlyReport>();
    for (const r of sourceReports) {
      if (r.ownerEmail.trim()) byEmail.set(r.ownerEmail.toLowerCase(), r);
      byName.set(r.scientistName.trim().toLowerCase(), r);
    }

    const matchedReportIds = new Set<string>();
    const rosterRows =
      isAdmin && scope === 'month'
        ? activeScientists.map((s) => {
            const rep =
              byEmail.get(s.email.toLowerCase()) ||
              byName.get(s.name.trim().toLowerCase()) ||
              null;
            if (rep) matchedReportIds.add(rep.id);
            return {
              key: s.id,
              name: s.name,
              email: s.email,
              discipline: s.discipline,
              periodLabel: rep?.periodLabel || periodLabel,
              report: rep,
            };
          })
        : [];

    for (const r of sourceReports) {
      if (!matchedReportIds.has(r.id)) {
        rosterRows.push({
          key: r.id,
          name: r.scientistName,
          email: isAdmin ? r.ownerEmail || 'No email provided' : '',
          discipline: r.discipline,
          periodLabel: r.periodLabel,
          report: r,
        });
      }
    }

    return rosterRows.sort((a, b) => {
      const dateA = a.report?.submissionDate || '';
      const dateB = b.report?.submissionDate || '';
      return dateB.localeCompare(dateA);
    });
  }, [showFullTracking, isAdmin, scope, activeScientists, periodReports, yearReports, periodLabel]);

  const filteredComplianceRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return complianceRows.filter((row) => {
      const st = row.report?.status || 'pending';
      if (statusFilter === 'submitted' && st !== 'submitted') return false;
      if (statusFilter === 'reviewed' && st !== 'reviewed') return false;
      if (statusFilter === 'pending' && st !== 'pending' && st !== 'draft' && st !== 'returned') {
        return false;
      }
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.discipline.toLowerCase().includes(q) ||
        row.periodLabel.toLowerCase().includes(q) ||
        (row.email && row.email.toLowerCase().includes(q))
      );
    });
  }, [complianceRows, statusFilter, searchQuery]);

  const pendingCount = useMemo(
    () =>
      complianceRows.filter(
        (row) => !row.report || row.report.status === 'draft' || row.report.status === 'returned'
      ).length,
    [complianceRows]
  );

  const submittedPeriodCount = submittedPeriodReports.length;
  const submittedScopeCount = submittedScopeReports.length;
  const totalExpected = Math.max(
    isAdmin && scope === 'month' ? activeScientists.length : 0,
    submittedPeriodCount
  );

  const submissionPct =
    totalExpected > 0 ? Math.min(100, Math.round((submittedPeriodCount / totalExpected) * 100)) : 0;

  // Monthly annual series
  const monthlyChartData = useMemo(() => {
    return MONTHS.map((mName, idx) => {
      const mNum = idx + 1;
      const mReports = yearReports.filter(
        (r) => r.month === mNum && (r.status === 'submitted' || r.status === 'reviewed')
      );
      return {
        month: mName.slice(0, 3),
        fullMonth: `${mName} ${year}`,
        monthNum: mNum,
        submitted: mReports.length,
        beneficiaries: mReports.reduce((s, r) => s + (r.summaryMetrics.totalBeneficiaries || 0), 0),
        male: mReports.reduce((s, r) => s + (r.summaryMetrics.totalMale || 0), 0),
        female: mReports.reduce((s, r) => s + (r.summaryMetrics.totalFemale || 0), 0),
      };
    });
  }, [yearReports, year]);

  // Mix Donut Data
  const mixData = useMemo(() => {
    if (mixTab === 'gender') {
      return [
        { name: 'Male', value: totals.male, color: GENDER_COLORS.Male },
        { name: 'Female', value: totals.female, color: GENDER_COLORS.Female },
      ].filter((d) => d.value > 0);
    }
    return [
      { name: 'SC', value: totals.sc, color: CATEGORY_COLORS.SC },
      { name: 'ST', value: totals.st, color: CATEGORY_COLORS.ST },
      { name: 'OBC', value: totals.obc, color: CATEGORY_COLORS.OBC },
      { name: 'Others', value: totals.other, color: CATEGORY_COLORS.Others },
    ].filter((d) => d.value > 0);
  }, [mixTab, totals]);

  const mixTotal = useMemo(() => mixData.reduce((s, d) => s + d.value, 0), [mixData]);

  // Section-wise reach breakdown from actual section rows
  const sectionReachData = useMemo(() => {
    const map = new Map<string, number>();
    for (const rep of submittedScopeReports) {
      if (!rep.sections) continue;
      const { rows } = computeConsolidatedBreakdown(rep.sections);
      for (const r of rows) {
        if (r.grandTotal > 0) {
          const shortName = r.section
            .replace(/^\d+\.\s*/, '')
            .replace(/\s*\(FLDs\)/i, '')
            .replace(/\s*Activities/i, '')
            .replace(/\s*Produced/i, '')
            .replace(/\s*Conducted/i, '')
            .trim();
          map.set(shortName, (map.get(shortName) || 0) + r.grandTotal);
        }
      }
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 7);
  }, [submittedScopeReports]);

  // Discipline breakdown
  const disciplineData = useMemo(() => {
    const map = new Map<string, { reports: number; beneficiaries: number }>();
    for (const rep of submittedScopeReports) {
      const key = rep.discipline?.trim() || 'Unspecified';
      const curr = map.get(key) || { reports: 0, beneficiaries: 0 };
      map.set(key, {
        reports: curr.reports + 1,
        beneficiaries: curr.beneficiaries + (rep.summaryMetrics.totalBeneficiaries || 0),
      });
    }
    return Array.from(map.entries())
      .map(([name, stat]) => ({ name, ...stat }))
      .sort((a, b) => b.beneficiaries - a.beneficiaries || b.reports - a.reports);
  }, [submittedScopeReports]);

  const maxDisciplineBen = useMemo(
    () => Math.max(1, ...disciplineData.map((d) => d.beneficiaries)),
    [disciplineData]
  );

  const uniqueScientistsCount = useMemo(
    () => new Set(submittedScopeReports.map((r) => r.scientistName.trim().toLowerCase())).size,
    [submittedScopeReports]
  );

  const malePct =
    totals.beneficiaries > 0 ? Math.round((totals.male / totals.beneficiaries) * 100) : 0;
  const femalePct = totals.beneficiaries > 0 ? 100 - malePct : 0;

  const myPeriodReport = useMemo(
    () => periodReports.find((r) => r.ownerEmail.toLowerCase() === userEmail.toLowerCase()) || null,
    [periodReports, userEmail]
  );

  const minYear = Math.min(...availableYears);
  const maxYear = Math.max(...availableYears);

  const shiftMonth = (delta: number) => {
    let m = month + delta;
    let y = year;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    if (y < minYear || y > maxYear) return;
    onChangePeriod(y, m);
  };

  const spotlightCards = [
    {
      id: 'oft',
      title: 'Field Trials & FLDs',
      image: FIELD_TRIAL_IMG,
      objectPosition: 'object-[center_28%]',
      accent: 'from-[#072312]/90 via-[#0f3f22]/40 to-transparent',
      primaryValue: `${totals.oft + totals.fld}`,
      primaryLabel: 'trials & demos',
      meta: `${totals.oft} OFT · ${totals.fld} FLD · ${totals.fieldDays} Field Days`,
      icon: Sprout,
    },
    {
      id: 'trainings',
      title: 'Trainings & Skill Dev.',
      image: KISAN_TRAINING_IMG,
      objectPosition: 'object-[center_22%]',
      accent: 'from-[#082f38]/90 via-[#0f766e]/35 to-transparent',
      primaryValue: `${totals.trainings + totals.sdpShort + totals.sdpLong}`,
      primaryLabel: 'programmes',
      meta: `${totals.trainings} Trainings · ${totals.sdpShort + totals.sdpLong} Skill Dev · ${totals.diagnostics} Visits`,
      icon: GraduationCap,
    },
    {
      id: 'soil',
      title: 'Soil Lab & Advisories',
      image: SOIL_LAB_IMG,
      objectPosition: 'object-[center_18%]',
      accent: 'from-[#3b1502]/90 via-[#78350f]/35 to-transparent',
      primaryValue: totals.soilSamples.toLocaleString('en-IN'),
      primaryLabel: 'soil samples',
      meta: `${totals.smsSent.toLocaleString('en-IN')} SMS · ₹${totals.revenue.toLocaleString('en-IN')} Revenue`,
      icon: FlaskConical,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Realistic Photographic Executive Hero Banner */}
      <section className="relative rounded-xl overflow-hidden shadow-[0_14px_34px_-12px_rgba(11,53,28,0.38)] bg-[#0b351c]">
        {!heroImgFailed && (
          <img
            src={heroOrchardImg}
            alt="Terraced apple orchards and research plots of Pulwama, Kashmir"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#072312]/94 via-[#0f3f22]/84 to-[#0b351c]/55"
        />

        <div className="relative px-5 sm:px-7 py-6 sm:py-7 flex flex-col gap-5">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#bbf7d0] font-medium">
                <span>Krishi Vigyan Kendra, Pulwama</span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span>SKUAST-Kashmir</span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span>{scopeLabel}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                {showFullTracking
                  ? 'Monthly Progress & Reach Overview'
                  : `My Progress Dashboard — ${year}`}
              </h1>
              <p className="text-sm text-white/80 leading-relaxed">
                {scope === 'month'
                  ? submittedPeriodCount > 0
                    ? `${submittedPeriodCount} report${submittedPeriodCount === 1 ? '' : 's'} submitted by ${uniqueScientistsCount} scientist${uniqueScientistsCount === 1 ? '' : 's'} reaching ${totals.beneficiaries.toLocaleString('en-IN')} farmers & participants in ${periodLabel}.`
                    : `No submissions recorded for ${periodLabel} yet. Select another month, switch to Full Year ${year}, or submit the first report.`
                  : `${submittedScopeCount} report${submittedScopeCount === 1 ? '' : 's'} compiled across ${activeMonthsCount} of 12 months in ${year}, reaching ${totals.beneficiaries.toLocaleString('en-IN')} farmers & participants.`}
              </p>
            </div>

            {/* Interactive Period & Scope Controls */}
            <div className="flex flex-col sm:items-end gap-2.5 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                {/* Month / Full Year Segmented Toggle */}
                <div className="inline-flex items-center p-0.5 rounded-lg bg-black/30 backdrop-blur-xs border border-white/15">
                  <button
                    type="button"
                    onClick={() => setScope('month')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap ${
                      scope === 'month'
                        ? 'bg-white text-[#14532d] shadow-xs'
                        : 'text-white/85 hover:text-white'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope('year')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap ${
                      scope === 'year'
                        ? 'bg-white text-[#14532d] shadow-xs'
                        : 'text-white/85 hover:text-white'
                    }`}
                  >
                    Full Year
                  </button>
                </div>

                {/* Period Stepper + Dropdowns */}
                <div className="inline-flex items-center rounded-lg bg-white/12 backdrop-blur-xs border border-white/25 overflow-hidden">
                  {scope === 'month' && (
                    <button
                      type="button"
                      onClick={() => shiftMonth(-1)}
                      aria-label="Previous month"
                      className="h-9 px-2 text-white/85 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  )}
                  {scope === 'month' && (
                    <select
                      value={month}
                      onChange={(e) => onChangePeriod(year, Number(e.target.value))}
                      aria-label="Select month"
                      className="h-9 px-2.5 text-xs font-semibold bg-transparent text-white focus:outline-none cursor-pointer [&>option]:text-[#151b18] [&>option]:bg-white"
                    >
                      {MONTHS.map((m, idx) => (
                        <option key={m} value={idx + 1}>
                          {m}
                        </option>
                      ))}
                    </select>
                  )}
                  <select
                    value={year}
                    onChange={(e) => onChangePeriod(Number(e.target.value), month)}
                    aria-label="Select year"
                    className="h-9 px-2.5 text-xs font-semibold bg-transparent text-white focus:outline-none cursor-pointer border-l border-white/20 [&>option]:text-[#151b18] [&>option]:bg-white"
                  >
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                  {scope === 'month' && (
                    <button
                      type="button"
                      onClick={() => shiftMonth(1)}
                      aria-label="Next month"
                      className="h-9 px-2 text-white/85 hover:text-white hover:bg-white/15 transition-colors cursor-pointer border-l border-white/20"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportReportsToExcel(
                      activeScopeReports,
                      isAdmin ? scientists : [],
                      scope === 'month' ? periodKey : `Year_${year}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold bg-white/12 text-white border border-white/25 rounded-lg backdrop-blur-xs hover:bg-white/22 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportSummaryToCsv(
                      activeScopeReports,
                      scope === 'month' ? periodKey : `Year_${year}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold bg-white/12 text-white border border-white/25 rounded-lg backdrop-blur-xs hover:bg-white/22 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('consolidated')}
                    className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold bg-white/12 text-white border border-white/25 rounded-lg backdrop-blur-xs hover:bg-white/22 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Consolidated
                  </button>
                )}
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={onGoToReminders}
                    className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-bold bg-[#f59e0b] text-[#1c1917] rounded-lg hover:bg-[#fbbf24] shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Remind Pending ({pendingCount})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenForm(year, month)}
                    className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-bold bg-[#f59e0b] text-[#1c1917] rounded-lg hover:bg-[#fbbf24] shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    {myPeriodReport ? 'Open Form' : `Submit ${MONTHS[month - 1]} Report`}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Slim Inline Live Summary Strip inside Hero */}
          <div className="pt-4 border-t border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-4 text-white">
            <div>
              <div className="text-[11px] text-white/65">Seed Produced</div>
              <div className="text-sm sm:text-base font-semibold font-mono tabular-nums">
                {totals.seedQuintals.toLocaleString('en-IN')} q
              </div>
            </div>
            <div>
              <div className="text-[11px] text-white/65">Saplings Distributed</div>
              <div className="text-sm sm:text-base font-semibold font-mono tabular-nums">
                {totals.saplings.toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-white/65">Mobile Advisories</div>
              <div className="text-sm sm:text-base font-semibold font-mono tabular-nums">
                {totals.smsSent.toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-white/65">Revenue Generated</div>
              <div className="text-sm sm:text-base font-semibold font-mono tabular-nums text-[#fde68a]">
                ₹{totals.revenue.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Rich Color-Accented KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Submissions */}
        <div className="group bg-white border border-[#dfe5e1] rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-10px_rgba(21,128,61,0.22)]">
          <div className="h-1 bg-gradient-to-r from-[#14532d] to-[#22c55e]" />
          <div className="p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#526058]">
                  {isAdmin && scope === 'month'
                    ? 'Submissions Received'
                    : scope === 'month'
                      ? 'Reports Submitted'
                      : `Reports in ${year}`}
                </div>
                <div className="text-2xl sm:text-[28px] leading-tight font-bold font-mono tabular-nums text-[#0f172a] mt-1">
                  {isAdmin && scope === 'month'
                    ? `${submittedPeriodCount}/${totalExpected || 0}`
                    : submittedScopeCount}
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#ecfdf3] text-[#15803d] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="w-full h-1.5 bg-[#edf2ee] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#15803d] rounded-full transition-all duration-500"
                  style={{
                    width: `${
                      scope === 'month'
                        ? isAdmin
                          ? submissionPct
                          : submittedPeriodCount > 0
                            ? 100
                            : 0
                        : Math.round((activeMonthsCount / 12) * 100)
                    }%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#64748b] tabular-nums">
                <span>
                  {scope === 'month'
                    ? `${uniqueScientistsCount} scientist${uniqueScientistsCount === 1 ? '' : 's'} active`
                    : `${activeMonthsCount}/12 months reported`}
                </span>
                <span className="font-semibold text-[#15803d]">
                  {scope === 'month'
                    ? isAdmin
                      ? `${submissionPct}%`
                      : periodLabel
                    : `${Math.round((activeMonthsCount / 12) * 100)}%`}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Beneficiaries & M/F Split */}
        <div className="group bg-white border border-[#dfe5e1] rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-10px_rgba(15,118,110,0.22)]">
          <div className="h-1 bg-gradient-to-r from-[#0f766e] via-[#14b8a6] to-[#ec4899]" />
          <div className="p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#526058]">Total Beneficiaries</div>
                <div className="text-2xl sm:text-[28px] leading-tight font-bold font-mono tabular-nums text-[#0f172a] mt-1">
                  {totals.beneficiaries.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#f0fdfa] text-[#0f766e] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="w-full h-1.5 bg-[#edf2ee] rounded-full overflow-hidden flex">
                <div
                  className="h-full bg-[#0f766e] transition-all duration-500"
                  style={{ width: `${malePct}%` }}
                />
                <div
                  className="h-full bg-[#be185d] transition-all duration-500"
                  style={{ width: `${femalePct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#64748b] font-mono tabular-nums">
                <span className="text-[#0f766e] font-semibold">
                  M: {totals.male.toLocaleString('en-IN')} ({malePct}%)
                </span>
                <span className="text-[#be185d] font-semibold">
                  F: {totals.female.toLocaleString('en-IN')} ({femalePct}%)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: OFT / FLD */}
        <div className="group bg-white border border-[#dfe5e1] rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-10px_rgba(217,119,6,0.22)]">
          <div className="h-1 bg-gradient-to-r from-[#b45309] to-[#f59e0b]" />
          <div className="p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#526058]">OFT &amp; FLD Recorded</div>
                <div className="text-2xl sm:text-[28px] leading-tight font-bold font-mono tabular-nums text-[#0f172a] mt-1">
                  {totals.oft + totals.fld}
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#fffbeb] text-[#d97706] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                <Sprout className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#64748b] font-mono tabular-nums pt-2 border-t border-[#f1f5f3]">
              <span>
                <strong className="text-[#b45309]">{totals.oft}</strong> OFT
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#b45309]">{totals.fld}</strong> FLD
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#151b18]">{totals.fieldDays}</strong> Field Days
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Trainings & Soil Samples */}
        <div className="group bg-white border border-[#dfe5e1] rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-10px_rgba(3,105,161,0.22)]">
          <div className="h-1 bg-gradient-to-r from-[#0369a1] to-[#38bdf8]" />
          <div className="p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#526058]">Trainings &amp; Extension</div>
                <div className="text-2xl sm:text-[28px] leading-tight font-bold font-mono tabular-nums text-[#0f172a] mt-1">
                  {totals.trainings + totals.extension}
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#f0f9ff] text-[#0369a1] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                <GraduationCap className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#64748b] font-mono tabular-nums pt-2 border-t border-[#f1f5f3]">
              <span>
                <strong className="text-[#0369a1]">{totals.trainings}</strong> Trainings
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#0369a1]">{totals.soilSamples}</strong> Soil
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#151b18]">{totals.diagnostics}</strong> Visits
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Analytics Row: Interactive Annual Trend + Category/Gender Mix Donut */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Trend Chart */}
        <div className="lg:col-span-8 bg-white border border-[#dfe5e1] rounded-xl p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#0f172a] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#0f766e]" />
                Annual Activity Trend ({year})
              </h2>
              <p className="text-xs text-[#64748b] mt-0.5">
                Click any metric tab to compare outreach, gender balance, or monthly submissions
              </p>
            </div>
            <div className="inline-flex items-center p-1 bg-[#f1f5f3] rounded-lg self-start sm:self-auto">
              {(
                [
                  { id: 'beneficiaries' as TrendTab, label: 'Beneficiaries' },
                  { id: 'gender' as TrendTab, label: 'Male vs Female' },
                  { id: 'submissions' as TrendTab, label: 'Submissions' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTrendTab(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap cursor-pointer ${
                    trendTab === tab.id
                      ? 'bg-white text-[#0f172a] shadow-xs'
                      : 'text-[#526058] hover:text-[#0f172a]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {trendTab === 'beneficiaries' ? (
                <AreaChart data={monthlyChartData} margin={{ top: 8, right: 10, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="kvkBenFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0f766e" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#0f766e" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7ece9" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<RichChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="beneficiaries"
                    name="Beneficiaries"
                    stroke="#0f766e"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#kvkBenFill)"
                    activeDot={{ r: 5, fill: '#0f766e', stroke: '#fff', strokeWidth: 2 }}
                  />
                </AreaChart>
              ) : trendTab === 'gender' ? (
                <BarChart data={monthlyChartData} margin={{ top: 8, right: 10, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7ece9" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<RichChartTooltip />} />
                  <Bar dataKey="male" name="Male" stackId="mf" fill="#0f766e" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="female" name="Female" stackId="mf" fill="#be185d" radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : (
                <BarChart data={monthlyChartData} margin={{ top: 8, right: 10, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7ece9" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<RichChartTooltip />} />
                  <Bar dataKey="submitted" name="Submitted Reports" radius={[5, 5, 0, 0]}>
                    {monthlyChartData.map((entry) => (
                      <Cell
                        key={entry.month}
                        fill={entry.monthNum === month ? '#d97706' : '#15803d'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
          {trendTab === 'gender' && (
            <div className="flex items-center justify-center gap-5 pt-3 text-xs text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0f766e]" /> Male Beneficiaries
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#be185d]" /> Female Beneficiaries
              </span>
            </div>
          )}
          {trendTab === 'submissions' && (
            <div className="flex items-center justify-center gap-5 pt-3 text-xs text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#d97706]" /> Selected Month ({MONTHS[month - 1]})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#15803d]" /> Other Months
              </span>
            </div>
          )}
        </div>

        {/* Right: Category & Gender Donut */}
        <div className="lg:col-span-4 bg-white border border-[#dfe5e1] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-semibold text-[#0f172a]">Beneficiary Mix</h2>
              <p className="text-xs text-[#64748b]">{scopeLabel}</p>
            </div>
            <div className="inline-flex items-center p-0.5 bg-[#f1f5f3] rounded-lg">
              <button
                type="button"
                onClick={() => setMixTab('category')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                  mixTab === 'category'
                    ? 'bg-white text-[#0f172a] shadow-xs'
                    : 'text-[#526058] hover:text-[#0f172a]'
                }`}
              >
                Category
              </button>
              <button
                type="button"
                onClick={() => setMixTab('gender')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                  mixTab === 'gender'
                    ? 'bg-white text-[#0f172a] shadow-xs'
                    : 'text-[#526058] hover:text-[#0f172a]'
                }`}
              >
                M / F
              </button>
            </div>
          </div>

          {mixTotal === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-3">
              <Users className="w-8 h-8 text-[#cbd5e1] mb-2" />
              <div className="text-sm font-medium text-[#475569]">No beneficiary data yet</div>
              <p className="text-xs text-[#64748b] mt-1">
                {scope === 'month' && yearReports.length > 0
                  ? `Try switching to Full Year ${year} to view all annual totals.`
                  : 'Submitted reports will populate this breakdown automatically.'}
              </p>
              {scope === 'month' && yearReports.length > 0 && (
                <button
                  type="button"
                  onClick={() => setScope('year')}
                  className="mt-3 text-xs font-semibold text-[#0f766e] hover:underline cursor-pointer"
                >
                  Switch to Full Year {year}
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="relative h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={mixData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={2.5}
                      stroke="none"
                    >
                      {mixData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<RichChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-bold font-mono tabular-nums text-[#0f172a]">
                    {mixTotal.toLocaleString('en-IN')}
                  </span>
                  <span className="text-[11px] text-[#64748b]">Total</span>
                </div>
              </div>
              <div className="mt-3 space-y-2 pt-3 border-t border-[#f1f5f3]">
                {mixData.map((item) => {
                  const pct = mixTotal > 0 ? Math.round((item.value / mixTotal) * 100) : 0;
                  return (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 text-[#334155] font-medium">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.name}
                      </span>
                      <span className="font-mono tabular-nums text-[#0f172a]">
                        <strong>{item.value.toLocaleString('en-IN')}</strong>{' '}
                        <span className="text-[#64748b]">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Realistic Programme Spotlight Cards (Field Photos + Live Metrics) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {spotlightCards.map((card) => {
          const Icon = card.icon;
          const imgFailed = spotlightImgFailed[card.id];
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onNavigate ? onNavigate('consolidated') : onOpenForm(year, month)}
              className="group relative h-52 sm:h-56 rounded-xl overflow-hidden text-left shadow-[0_8px_22px_-12px_rgba(15,23,42,0.35)] bg-[#14532d] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e]"
            >
              {!imgFailed && (
                <img
                  src={card.image}
                  alt={card.title}
                  referrerPolicy="no-referrer"
                  onError={() => setSpotlightImgFailed((prev) => ({ ...prev, [card.id]: true }))}
                  className={`absolute inset-0 w-full h-full object-cover ${card.objectPosition} transition-transform duration-500 group-hover:scale-105`}
                />
              )}
              <div
                aria-hidden="true"
                className={`absolute inset-0 bg-gradient-to-t ${card.accent}`}
              />
              <div className="relative h-full p-4 flex flex-col justify-between text-white">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/45 backdrop-blur-xs text-xs font-semibold text-white">
                    <Icon className="w-3.5 h-3.5" />
                    {card.title}
                  </span>
                  <span className="w-7 h-7 rounded-full bg-black/40 backdrop-blur-xs flex items-center justify-center">
                    <ArrowRight className="w-3.5 h-3.5 text-white transition-transform duration-200 group-hover:translate-x-0.5" />
                  </span>
                </div>
                <div className="drop-shadow-sm">
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold font-mono tabular-nums">
                      {card.primaryValue}
                    </span>
                    <span className="text-xs text-white/80">{card.primaryLabel}</span>
                  </div>
                  <div className="text-[11px] text-white/85 mt-0.5 truncate">{card.meta}</div>
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Deep Breakdown Row: Top Sections & Discipline Contributions */}
      {showFullTracking && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-[#dfe5e1] rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#0f172a]">
                  Reach by Activity Section
                </h2>
                <p className="text-xs text-[#64748b]">
                  Top sections ranked by total beneficiaries ({scopeLabel})
                </p>
              </div>
            </div>
            {sectionReachData.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#64748b]">
                Section-wise reach chart will populate as scientists submit reports.
              </div>
            ) : (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={sectionReachData}
                    layout="vertical"
                    margin={{ top: 2, right: 18, left: 6, bottom: 2 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e7ece9" horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={142}
                      tick={{ fontSize: 11, fill: '#334155' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<RichChartTooltip />} />
                    <Bar dataKey="value" name="Beneficiaries" radius={[0, 5, 5, 0]}>
                      {sectionReachData.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={SECTION_BAR_COLORS[idx % SECTION_BAR_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-[#dfe5e1] rounded-xl p-5 flex flex-col">
            <div className="mb-4">
              <h2 className="text-base font-semibold text-[#0f172a]">
                Discipline Contributions
              </h2>
              <p className="text-xs text-[#64748b]">
                Submitted reports &amp; reach per discipline ({scopeLabel})
              </p>
            </div>
            {disciplineData.length === 0 ? (
              <div className="flex-1 flex items-center justify-center py-10 text-xs text-[#64748b]">
                No discipline submissions for {scopeLabel} yet.
              </div>
            ) : (
              <div className="space-y-3.5 flex-1">
                {disciplineData.slice(0, 7).map((item, idx) => {
                  const pct = Math.max(4, Math.round((item.beneficiaries / maxDisciplineBen) * 100));
                  const color = DISCIPLINE_PALETTE[idx % DISCIPLINE_PALETTE.length];
                  return (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#1e293b] truncate">{item.name}</span>
                        <span className="font-mono tabular-nums text-[#475569] shrink-0">
                          <strong className="text-[#0f172a]">
                            {item.beneficiaries.toLocaleString('en-IN')}
                          </strong>{' '}
                          <span className="text-[#64748b]">
                            · {item.reports} rep{item.reports === 1 ? '' : 's'}
                          </span>
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#f1f5f3] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Scientist Submission Tracking Table (with Search & Status Filter) */}
      {showFullTracking ? (
        <section className="bg-white border border-[#dfe5e1] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#e5ebe7] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#0f172a] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#15803d]" />
                Scientist Submission Status — {scopeLabel}
              </h2>
              <p className="text-xs text-[#64748b] mt-0.5">
                {isAdmin
                  ? 'Review submitted reports or follow up with pending scientists'
                  : 'Live feed synced with the Consolidated Report and Year/Month Archive'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#64748b] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search scientist or discipline..."
                  className="h-9 pl-8 pr-3 w-52 sm:w-56 text-xs bg-[#f8faf9] border border-[#d6ddd8] rounded-lg text-[#0f172a] placeholder:text-[#64748b] focus:outline-none focus:bg-white focus:border-[#0f766e]"
                />
              </div>
              <div className="inline-flex items-center p-1 bg-[#f1f5f3] rounded-lg">
                {(
                  [
                    { id: 'all' as StatusFilter, label: 'All' },
                    { id: 'submitted' as StatusFilter, label: 'Submitted' },
                    { id: 'reviewed' as StatusFilter, label: 'Reviewed' },
                    ...(isAdmin ? [{ id: 'pending' as StatusFilter, label: 'Pending' }] : []),
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all whitespace-nowrap cursor-pointer ${
                      statusFilter === f.id
                        ? 'bg-white text-[#0f172a] shadow-xs'
                        : 'text-[#526058] hover:text-[#0f172a]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  exportReportsToExcel(yearReports, isAdmin ? scientists : [], `Year_${year}`)
                }
                className="inline-flex items-center gap-1 h-9 px-3 text-xs font-semibold text-[#14532d] hover:bg-[#ecfdf3] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Full {year} Excel <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {filteredComplianceRows.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-[#334155]">
                {complianceRows.length === 0
                  ? `No reports submitted for ${scopeLabel} yet.`
                  : 'No matching submissions for your current filter.'}
              </p>
              <p className="text-xs text-[#64748b] mt-1">
                {complianceRows.length === 0
                  ? 'Once a scientist submits a monthly report, it will appear here automatically.'
                  : 'Try clearing the search query or changing the status filter.'}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {complianceRows.length === 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenForm(year, month)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#14532d] text-white rounded-lg hover:bg-[#0f3f22] cursor-pointer"
                  >
                    {isAdmin ? 'Submit a Test Report' : `Submit ${MONTHS[month - 1]} Report`}
                  </button>
                )}
                {searchQuery || statusFilter !== 'all' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#d6ddd8] bg-white text-[#1e293b] rounded-lg hover:bg-[#f8faf9] cursor-pointer"
                  >
                    Clear Filters
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse min-w-[740px]">
                <thead>
                  <tr className="border-b border-[#e5ebe7] bg-[#f8faf9] text-xs text-[#526058]">
                    <th className="py-2.5 px-5 text-left font-semibold">Scientist</th>
                    <th className="py-2.5 px-4 text-left font-semibold">Discipline</th>
                    {scope === 'year' && (
                      <th className="py-2.5 px-4 text-left font-semibold">Month</th>
                    )}
                    <th className="py-2.5 px-4 text-left font-semibold">Status</th>
                    <th className="py-2.5 px-4 text-right font-semibold">M / F / Total</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Submitted On</th>
                    <th className="py-2.5 px-5 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef2ef]">
                  {filteredComplianceRows.map((row) => {
                    const rep = row.report;
                    const initials = row.name
                      .replace(/^Dr\.?\s+/i, '')
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() || '')
                      .join('');
                    return (
                      <tr key={row.key} className="hover:bg-[#f6faf7] transition-colors">
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#e6f4ea] text-[#14532d] text-xs font-bold flex items-center justify-center shrink-0">
                              {initials || 'S'}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[#0f172a] truncate">
                                {row.name}
                              </div>
                              {isAdmin && row.email && (
                                <div className="text-[11px] text-[#64748b] truncate">
                                  {row.email}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#475569]">{row.discipline}</td>
                        {scope === 'year' && (
                          <td className="py-3 px-4 text-xs text-[#475569]">{row.periodLabel}</td>
                        )}
                        <td className="py-3 px-4">
                          <StatusText status={rep?.status || 'pending'} />
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                          {rep ? (
                            <span className="text-[#475569]">
                              <span className="text-[#0f766e]">
                                {rep.summaryMetrics.totalMale}
                              </span>
                              {' / '}
                              <span className="text-[#be185d]">
                                {rep.summaryMetrics.totalFemale}
                              </span>
                              {' / '}
                              <strong className="text-[#0f172a]">
                                {rep.summaryMetrics.totalBeneficiaries}
                              </strong>
                            </span>
                          ) : (
                            <span className="text-[#94a3b8]">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#526058]">
                          {rep ? rep.submissionDate : '—'}
                        </td>
                        <td className="py-3 px-5 text-right">
                          {rep ? (
                            <button
                              type="button"
                              onClick={() => onPreviewReport(rep)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#cfd8d2] bg-white rounded-lg hover:bg-[#14532d] hover:text-white hover:border-[#14532d] text-[#0f172a] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {isAdmin ? 'Review' : 'View Report'}
                            </button>
                          ) : isAdmin ? (
                            <button
                              type="button"
                              onClick={onGoToReminders}
                              className="text-xs font-semibold text-[#b45309] hover:underline whitespace-nowrap cursor-pointer"
                            >
                              Send reminder
                            </button>
                          ) : (
                            <span className="text-xs text-[#94a3b8]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="bg-white border border-[#dfe5e1] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#e5ebe7]">
            <h2 className="text-base font-semibold text-[#0f172a]">
              My Monthly Checklist — {year}
            </h2>
            <p className="text-xs text-[#64748b]">
              Click any month to fill, resume draft, or print your submitted report
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 divide-x divide-y divide-[#eef2ef]">
            {MONTHS.map((mName, idx) => {
              const mNum = idx + 1;
              const rep = yearReports.find((r) => r.month === mNum);
              return (
                <div
                  key={mName}
                  className="p-4 flex flex-col justify-between gap-2.5 hover:bg-[#f6faf7] transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#0f172a]">{mName}</span>
                    <StatusText status={rep?.status || 'pending'} />
                  </div>
                  <div className="text-xs text-[#64748b] font-mono tabular-nums">
                    {rep ? `${rep.summaryMetrics.totalBeneficiaries} beneficiaries` : 'Not started'}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenForm(year, mNum)}
                      className="text-xs font-semibold text-[#15803d] hover:underline cursor-pointer"
                    >
                      {rep && (rep.status === 'submitted' || rep.status === 'reviewed')
                        ? 'Open'
                        : rep
                          ? 'Continue'
                          : 'Start report'}
                    </button>
                    {rep && (
                      <>
                        <span className="text-[#cbd5e1]">·</span>
                        <button
                          type="button"
                          onClick={() => onPreviewReport(rep)}
                          className="text-xs text-[#526058] hover:text-[#0f172a] cursor-pointer"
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
        </section>
      )}
    </div>
  );
};
