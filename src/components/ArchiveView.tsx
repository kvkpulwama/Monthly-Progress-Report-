import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Download, Eye, Search, Trash2 } from 'lucide-react';
import { DISCIPLINES, MONTHS, MonthlyReport, Scientist } from '../types/mpr';
import { exportReportsToExcel, exportSummaryToCsv } from '../lib/exporters';

interface ArchiveViewProps {
  reports: MonthlyReport[];
  scientists: Scientist[];
  availableYears: number[];
  isAdmin: boolean;
  onPreviewReport: (report: MonthlyReport) => void;
  onDeleteReport: (report: MonthlyReport) => Promise<void>;
}

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  reports,
  scientists,
  availableYears,
  isAdmin,
  onPreviewReport,
  onDeleteReport,
}) => {
  const [filterYear, setFilterYear] = useState<string>('all');
  const [filterMonth, setFilterMonth] = useState<string>('all');
  const [filterDiscipline, setFilterDiscipline] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [pendingDelete, setPendingDelete] = useState<MonthlyReport | null>(null);

  const filtered = useMemo(() => {
    return reports
      .filter((r) => {
        if (filterYear !== 'all' && r.year !== Number(filterYear)) return false;
        if (filterMonth !== 'all' && r.month !== Number(filterMonth)) return false;
        if (filterDiscipline !== 'all' && r.discipline !== filterDiscipline) return false;
        if (filterStatus !== 'all' && r.status !== filterStatus) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            r.scientistName.toLowerCase().includes(q) ||
            r.ownerEmail.toLowerCase().includes(q) ||
            r.discipline.toLowerCase().includes(q) ||
            r.periodLabel.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.periodKey.localeCompare(a.periodKey) || a.scientistName.localeCompare(b.scientistName));
  }, [reports, filterYear, filterMonth, filterDiscipline, filterStatus, search]);

  const exportLabel = useMemo(() => {
    const y = filterYear === 'all' ? 'AllYears' : filterYear;
    const m = filterMonth === 'all' ? 'AllMonths' : MONTHS[Number(filterMonth) - 1];
    return `${y}_${m}`;
  }, [filterYear, filterMonth]);

  // Year-wise grouped counts
  const yearSummary = useMemo(() => {
    const map = new Map<number, { total: number; submitted: number; beneficiaries: number }>();
    for (const r of reports) {
      const curr = map.get(r.year) || { total: 0, submitted: 0, beneficiaries: 0 };
      curr.total += 1;
      if (r.status === 'submitted' || r.status === 'reviewed') curr.submitted += 1;
      curr.beneficiaries += r.summaryMetrics.totalBeneficiaries || 0;
      map.set(r.year, curr);
    }
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0]);
  }, [reports]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#e2e5e2]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#151b18]">
            Year-Wise &amp; Month-Wise Archive
          </h1>
          <p className="text-xs text-[#535e58] mt-0.5">
            {filtered.length} report{filtered.length === 1 ? '' : 's'} matching current filters · Export consolidated Excel or CSV
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportReportsToExcel(filtered, isAdmin ? scientists : [], exportLabel)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export Filtered Excel (.xlsx)
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportSummaryToCsv(filtered, exportLabel)}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium bg-white border border-[#d5dad5] text-[#151b18] rounded-md hover:bg-[#f2f4f2] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Year Summary Strip */}
      {yearSummary.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {yearSummary.map(([yr, stats]) => (
            <button
              key={yr}
              type="button"
              onClick={() => setFilterYear(filterYear === String(yr) ? 'all' : String(yr))}
              className={`text-left border rounded-lg p-3.5 transition-colors cursor-pointer ${
                filterYear === String(yr)
                  ? 'bg-[#f2f6f3] border-[#14532d]'
                  : 'bg-white border-[#e2e5e2] hover:bg-[#fafbfa]'
              }`}
            >
              <div className="text-sm font-semibold font-mono text-[#151b18]">{yr}</div>
              <div className="text-xs text-[#535e58] mt-1 font-mono tabular-nums">
                {stats.submitted} submitted · {stats.total} total
              </div>
              <div className="text-[11px] text-[#6b756f] mt-0.5 font-mono tabular-nums">
                {stats.beneficiaries.toLocaleString('en-IN')} beneficiaries
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-[#e2e5e2] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#8b948e] absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search scientist or month..."
            className="w-full h-9 pl-8 pr-3 text-xs bg-[#fafbfa] border border-[#d5dad5] rounded-md focus:outline-none focus:border-[#14532d]"
          />
        </div>
        <select
          value={filterYear}
          onChange={(e) => setFilterYear(e.target.value)}
          className="h-9 px-3 text-xs bg-[#fafbfa] border border-[#d5dad5] rounded-md focus:outline-none focus:border-[#14532d]"
        >
          <option value="all">All Years</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        <select
          value={filterMonth}
          onChange={(e) => setFilterMonth(e.target.value)}
          className="h-9 px-3 text-xs bg-[#fafbfa] border border-[#d5dad5] rounded-md focus:outline-none focus:border-[#14532d]"
        >
          <option value="all">All Months</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </select>
        <select
          value={filterDiscipline}
          onChange={(e) => setFilterDiscipline(e.target.value)}
          className="h-9 px-3 text-xs bg-[#fafbfa] border border-[#d5dad5] rounded-md focus:outline-none focus:border-[#14532d]"
        >
          <option value="all">All Disciplines</option>
          {DISCIPLINES.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="h-9 px-3 text-xs bg-[#fafbfa] border border-[#d5dad5] rounded-md focus:outline-none focus:border-[#14532d]"
        >
          <option value="all">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="reviewed">Reviewed</option>
          <option value="returned">Returned</option>
          <option value="draft">Draft</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#e2e5e2] rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#535e58]">
            No reports match your selected month, year, or filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[#e2e5e2] bg-[#fafbfa] text-xs text-[#535e58]">
                  <th className="py-2.5 px-4 text-left font-medium">Period</th>
                  <th className="py-2.5 px-4 text-left font-medium">Scientist</th>
                  <th className="py-2.5 px-4 text-left font-medium">Discipline</th>
                  <th className="py-2.5 px-4 text-left font-medium">Status</th>
                  <th className="py-2.5 px-4 text-right font-medium">Beneficiaries</th>
                  <th className="py-2.5 px-4 text-right font-medium">OFT/FLD/Trn</th>
                  <th className="py-2.5 px-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f0]">
                {filtered.map((rep) => (
                  <tr key={rep.id} className="hover:bg-[#fafbfa]">
                    <td className="py-2.5 px-4 font-mono text-xs text-[#151b18] whitespace-nowrap">
                      {rep.periodLabel}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="text-sm font-medium text-[#151b18]">{rep.scientistName}</div>
                      <div className="text-xs text-[#6b756f]">{rep.ownerEmail}</div>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#535e58]">{rep.discipline}</td>
                    <td className="py-2.5 px-4 text-xs font-medium capitalize text-[#151b18]">
                      {rep.status}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#151b18]">
                      {rep.summaryMetrics.totalBeneficiaries}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#535e58]">
                      {rep.summaryMetrics.oftCount}/{rep.summaryMetrics.fldCount}/{rep.summaryMetrics.trainingCount}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onPreviewReport(rep)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-[#d5dad5] bg-white rounded hover:bg-[#f2f4f2] text-[#151b18] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> View
                        </button>
                        {(isAdmin || rep.status === 'draft') && (
                          <button
                            type="button"
                            onClick={() => setPendingDelete(rep)}
                            aria-label="Delete report"
                            className="p-1.5 text-[#b91c1c] hover:bg-[#fef2f2] rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pendingDelete && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e2e5e2] rounded-lg max-w-sm w-full p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#151b18]">Delete report?</h3>
            <p className="text-sm text-[#535e58]">
              Remove <strong>{pendingDelete.scientistName}</strong>&apos;s report for{' '}
              <strong>{pendingDelete.periodLabel}</strong>? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-3.5 py-2 text-xs font-medium border border-[#d5dad5] rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = pendingDelete;
                  setPendingDelete(null);
                  await onDeleteReport(target);
                }}
                className="px-3.5 py-2 text-xs font-semibold bg-[#b91c1c] text-white rounded-md hover:bg-[#991b1b] cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
