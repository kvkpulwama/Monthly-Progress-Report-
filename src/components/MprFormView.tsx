import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Save,
  Send,
  Eye,
  Lock,
  AlertCircle,
  CheckCircle2,
  Search,
  FileText,
} from 'lucide-react';
import {
  DISCIPLINES,
  MONTHS,
  MonthlyReport,
  MprSections,
  SECTION_NAV,
} from '../types/mpr';
import {
  computeConsolidatedBreakdown,
  computeSummaryMetrics,
  countFilledSections,
  emptyBeneficiaries,
  formatPeriodLabel,
  makeId,
  toNonNegInt,
} from '../lib/mprHelpers';
import { BeneficiaryInputs } from './BeneficiaryInputs';
import { CharLimitedTextarea } from './CharLimitedTextarea';

interface MprFormViewProps {
  year: number;
  month: number;
  onChangePeriod: (year: number, month: number) => void;
  scientistName: string;
  scientistEmail?: string;
  discipline: string;
  submissionDate: string;
  onMetaChange: (field: 'scientistName' | 'scientistEmail' | 'discipline' | 'submissionDate', val: string) => void;
  sections: MprSections;
  onSectionsChange: React.Dispatch<React.SetStateAction<MprSections>>;
  existingReport: MonthlyReport | null;
  saving: boolean;
  onSaveDraft?: () => Promise<void>;
  onSubmitReport: () => Promise<void>;
  onPreview: () => void;
  isAdmin: boolean;
  availableYears: number[];
  publicMode?: boolean;
  hasSidebar?: boolean;
}

export const MprFormView: React.FC<MprFormViewProps> = ({
  year,
  month,
  onChangePeriod,
  scientistName,
  scientistEmail = '',
  discipline,
  submissionDate,
  onMetaChange,
  sections,
  onSectionsChange,
  existingReport,
  saving,
  onSaveDraft,
  onSubmitReport,
  onPreview,
  isAdmin,
  availableYears,
  publicMode = false,
  hasSidebar = true,
}) => {
  const [activeSection, setActiveSection] = useState<string>('sec-meta');
  const [s8Search, setS8Search] = useState('');
  const [s8FilledOnly, setS8FilledOnly] = useState(false);
  const [s15Search, setS15Search] = useState('');
  const [s15FilledOnly, setS15FilledOnly] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [bannerFailed, setBannerFailed] = useState(false);

  const summary = useMemo(() => computeSummaryMetrics(sections), [sections]);
  const consolidated = useMemo(() => computeConsolidatedBreakdown(sections), [sections]);
  const filledCounts = useMemo(() => countFilledSections(sections), [sections]);

  const isLocked = Boolean(
    existingReport &&
      (existingReport.status === 'submitted' || existingReport.status === 'reviewed') &&
      !isAdmin
  );

  const periodLabel = formatPeriodLabel(year, month);

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmitClick = () => {
    if (!scientistName.trim() || scientistName.trim().length < 2) {
      setValidationError('Please enter your full name before submitting.');
      scrollToSection('sec-meta');
      return;
    }
    if (!discipline.trim() || discipline.trim().length < 2) {
      setValidationError('Please select your discipline before submitting.');
      scrollToSection('sec-meta');
      return;
    }
    setValidationError('');
    setConfirmSubmit(true);
  };

  const confirmAndSubmit = async () => {
    setConfirmSubmit(false);
    await onSubmitReport();
  };

  const inputCls =
    'w-full h-9 px-3 text-sm bg-white border border-[#d5dad5] rounded-md text-[#151b18] placeholder:text-[#8b948e] focus:outline-none focus:border-[#14532d] disabled:bg-[#f0f2f0] disabled:text-[#6b756f]';
  const labelCls = 'block text-xs font-medium text-[#3b443f] mb-1';

  const s8Filtered = sections.s8OtherExtension
    .map((row, idx) => ({ row, idx }))
    .filter(({ row }) => {
      if (s8Search && !row.activity.toLowerCase().includes(s8Search.toLowerCase())) return false;
      if (s8FilledOnly) {
        const hasBen = Object.values(row.beneficiaries).some((v) => Number(v) > 0);
        return Boolean(row.no.trim() || row.venue.trim() || hasBen || row.extMale > 0 || row.extFemale > 0);
      }
      return true;
    });

  const s15Filtered = sections.s15SoilHealth
    .map((row, idx) => ({ row, idx }))
    .filter(({ row }) => {
      if (row.isGroupHeader && !s15Search && !s15FilledOnly) return true;
      if (row.isGroupHeader && (s15Search || s15FilledOnly)) return false;
      if (
        s15Search &&
        !row.activity.toLowerCase().includes(s15Search.toLowerCase()) &&
        !row.code.toLowerCase().includes(s15Search.toLowerCase())
      ) {
        return false;
      }
      if (s15FilledOnly) {
        return Boolean(
          row.noOfPrograms.trim() ||
            row.noOfParticipants.trim() ||
            row.thematicAreas.trim() ||
            row.venue.trim()
        );
      }
      return true;
    });

  return (
    <div className="space-y-5 pb-24">
      {/* Top Monthly Progress Report Banner */}
      <div className="w-full overflow-hidden rounded-lg border border-[#e2e5e2] bg-[#edf3ef] no-print">
        {bannerFailed ? (
          <div className="h-44 sm:h-52 lg:h-60 w-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#edf3ef] via-[#e4ece6] to-[#d9e5dc] text-[#14532d] px-4 text-center">
            <FileText className="w-8 h-8 opacity-80" />
            <span className="text-sm font-medium">KVK Pulwama Monthly Progress Report</span>
          </div>
        ) : (
          <div className="relative h-48 sm:h-60 lg:h-72 w-full bg-[#1a2e22]">
            <img
              src="/src/assets/images/mpr_banner_header_1798616098301.jpg"
              alt="Monthly Progress Report binder, agricultural analytics tablet, and Pulwama terraced orchards"
              referrerPolicy="no-referrer"
              onError={() => setBannerFailed(true)}
              className="w-full h-full object-cover object-[center_58%]"
            />
          </div>
        )}
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* Sticky Section Navigator */}
      <aside className="w-full lg:w-56 shrink-0 lg:sticky lg:top-20 bg-white border border-[#e2e5e2] rounded-lg p-3">
        <div className="text-xs font-semibold text-[#151b18] px-2 pb-2 mb-2 border-b border-[#ecefec]">
          Report Sections (1–17)
        </div>
        <nav className="flex lg:flex-col gap-0.5 overflow-x-auto lg:overflow-x-visible max-h-[68vh] lg:overflow-y-auto">
          {SECTION_NAV.map((item) => {
            const count = filledCounts[item.id] ?? 0;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#edf3ef] text-[#14532d] font-semibold'
                    : 'text-[#535e58] hover:bg-[#f4f6f4] hover:text-[#151b18]'
                }`}
              >
                <span className="truncate">{item.short}</span>
                {item.id !== 'sec-meta' && count > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-[#14532d]">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Form Canvas */}
      <div className="flex-1 min-w-0 space-y-6 w-full">
        {/* Status / Lock Banners */}
        {isLocked && (
          <div className="flex items-start gap-3 p-4 bg-[#f2f6f3] border border-[#c9d8cd] rounded-lg text-sm text-[#14532d]">
            <Lock className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold">
                Report {existingReport?.status === 'reviewed' ? 'reviewed and approved' : 'submitted'} for {periodLabel}
              </div>
              <p className="text-xs text-[#3f624c] mt-0.5">
                This submission is locked against changes. If edits are needed, ask the Programme Coordinator to return it for revision.
              </p>
            </div>
          </div>
        )}

        {existingReport?.status === 'returned' && (
          <div className="flex items-start gap-3 p-4 bg-[#fffbeb] border border-[#f59e0b]/40 rounded-lg text-sm text-[#92400e]">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold">Returned for Revision by Coordinator</div>
              <p className="text-xs mt-0.5">
                {existingReport.adminRemark || 'Please review the entries and re-submit.'}
              </p>
            </div>
          </div>
        )}

        {validationError && (
          <div className="flex items-center gap-2 p-3 bg-[#fef2f2] border border-[#dc2626]/30 rounded-lg text-xs text-[#991b1b]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Header & Period Selection */}
        <section id="sec-meta" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-5 border-b border-[#ecefec]">
            <div>
              <h2 className="text-base font-semibold text-[#151b18]">
                KVK Pulwama — Monthly Progress Report
              </h2>
              <p className="text-xs text-[#535e58] mt-0.5">
                Complete all applicable sections for {periodLabel} · Auto-calculated beneficiary totals
              </p>
            </div>
            <div className="text-xs text-[#535e58] font-mono tabular-nums">
              Status: <span className="font-semibold text-[#151b18]">{existingReport ? existingReport.status : 'new draft'}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            <div>
              <label className={labelCls}>Month</label>
              <select
                value={month}
                onChange={(e) => onChangePeriod(year, Number(e.target.value))}
                className={inputCls}
              >
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Year</label>
              <select
                value={year}
                onChange={(e) => onChangePeriod(Number(e.target.value), month)}
                className={inputCls}
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Scientist Name *</label>
              <input
                type="text"
                disabled={isLocked}
                value={scientistName}
                maxLength={120}
                onChange={(e) => onMetaChange('scientistName', e.target.value)}
                placeholder="Dr. Full Name"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Domain / Discipline *</label>
              <select
                disabled={isLocked}
                value={discipline}
                onChange={(e) => onMetaChange('discipline', e.target.value)}
                className={inputCls}
              >
                <option value="">Select domain</option>
                {DISCIPLINES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Email (Optional)</label>
              <input
                type="email"
                disabled={isLocked}
                value={scientistEmail}
                maxLength={150}
                onChange={(e) => onMetaChange('scientistEmail', e.target.value)}
                placeholder="name@example.com"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Submission Date</label>
              <input
                type="date"
                disabled={isLocked}
                value={submissionDate}
                onChange={(e) => onMetaChange('submissionDate', e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>
        </section>

        {/* SECTION 1: OFT */}
        <section id="sec-1" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-[#ecefec]">
            <div>
              <h3 className="text-sm font-semibold text-[#151b18]">
                1. Details of On Farm Trials (OFT)
              </h3>
              <p className="text-xs text-[#535e58]">Add one entry per OFT executed or completed this month</p>
            </div>
            {!isLocked && (
              <button
                type="button"
                onClick={() =>
                  onSectionsChange((prev) => ({
                    ...prev,
                    s1Oft: [
                      ...prev.s1Oft,
                      {
                        id: makeId('oft'),
                        title: '',
                        cropVariety: '',
                        dateExecution: '',
                        dateCompletion: '',
                        areaHectares: '',
                        venue: '',
                        beneficiaries: emptyBeneficiaries(),
                        objectives: '',
                        aboutEvent: '',
                        beneficiaryName: '',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add OFT
              </button>
            )}
          </div>
          {sections.s1Oft.length === 0 ? (
            <p className="text-xs text-[#6b756f] py-3">No OFT entries added for {periodLabel}.</p>
          ) : (
            <div className="space-y-5">
              {sections.s1Oft.map((row, idx) => (
                <div key={row.id} className="border-t border-[#ecefec] pt-4 first:border-t-0 first:pt-0 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#535e58] font-mono">OFT #{idx + 1}</span>
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() =>
                          onSectionsChange((prev) => ({
                            ...prev,
                            s1Oft: prev.s1Oft.filter((r) => r.id !== row.id),
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#b91c1c] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className={labelCls}>Title of OFT</label>
                      <input
                        disabled={isLocked}
                        value={row.title}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s1Oft: p.s1Oft.map((r) => (r.id === row.id ? { ...r, title: e.target.value } : r)),
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Crop (Variety)</label>
                      <input
                        disabled={isLocked}
                        value={row.cropVariety}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s1Oft: p.s1Oft.map((r) => (r.id === row.id ? { ...r, cropVariety: e.target.value } : r)),
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Date of Execution</label>
                      <input
                        type="date"
                        disabled={isLocked}
                        value={row.dateExecution}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s1Oft: p.s1Oft.map((r) => (r.id === row.id ? { ...r, dateExecution: e.target.value } : r)),
                          }))
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Date of Completion</label>
                      <input
                        type="date"
                        disabled={isLocked}
                        value={row.dateCompletion}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s1Oft: p.s1Oft.map((r) => (r.id === row.id ? { ...r, dateCompletion: e.target.value } : r)),
                          }))
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>Area (ha)</label>
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          disabled={isLocked}
                          value={row.areaHectares}
                          onChange={(e) =>
                            onSectionsChange((p) => ({
                              ...p,
                              s1Oft: p.s1Oft.map((r) => (r.id === row.id ? { ...r, areaHectares: e.target.value } : r)),
                            }))
                          }
                          className={`${inputCls} font-mono`}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Venue</label>
                        <input
                          disabled={isLocked}
                          value={row.venue}
                          onChange={(e) =>
                            onSectionsChange((p) => ({
                              ...p,
                              s1Oft: p.s1Oft.map((r) => (r.id === row.id ? { ...r, venue: e.target.value } : r)),
                            }))
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>No. of Beneficiaries / Farmers Benefitted</label>
                    <BeneficiaryInputs
                      disabled={isLocked}
                      value={row.beneficiaries}
                      onChange={(b) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s1Oft: p.s1Oft.map((r) => (r.id === row.id ? { ...r, beneficiaries: b } : r)),
                        }))
                      }
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <CharLimitedTextarea
                      label="Objectives"
                      maxLength={400}
                      disabled={isLocked}
                      value={row.objectives}
                      onChange={(val) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s1Oft: p.s1Oft.map((r) => (r.id === row.id ? { ...r, objectives: val } : r)),
                        }))
                      }
                    />
                    <CharLimitedTextarea
                      label="About the Event"
                      maxLength={1000}
                      disabled={isLocked}
                      value={row.aboutEvent}
                      onChange={(val) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s1Oft: p.s1Oft.map((r) => (r.id === row.id ? { ...r, aboutEvent: val } : r)),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Beneficiary Name(s)</label>
                    <input
                      disabled={isLocked}
                      value={row.beneficiaryName}
                      onChange={(e) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s1Oft: p.s1Oft.map((r) => (r.id === row.id ? { ...r, beneficiaryName: e.target.value } : r)),
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 2: FLDs */}
        <section id="sec-2" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-[#ecefec]">
            <div>
              <h3 className="text-sm font-semibold text-[#151b18]">
                2. Details of Frontline Demonstrations (FLDs)
              </h3>
              <p className="text-xs text-[#535e58]">Number conducted, area in hectares, beneficiaries, and event details</p>
            </div>
            {!isLocked && (
              <button
                type="button"
                onClick={() =>
                  onSectionsChange((prev) => ({
                    ...prev,
                    s2Fld: [
                      ...prev.s2Fld,
                      {
                        id: makeId('fld'),
                        title: '',
                        fldCount: '',
                        dateExecution: '',
                        dateCompletion: '',
                        areaHectares: '',
                        venue: '',
                        beneficiaries: emptyBeneficiaries(),
                        objectives: '',
                        aboutEvent: '',
                        beneficiaryName: '',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add FLD
              </button>
            )}
          </div>
          {sections.s2Fld.length === 0 ? (
            <p className="text-xs text-[#6b756f] py-3">No FLD entries added for {periodLabel}.</p>
          ) : (
            <div className="space-y-5">
              {sections.s2Fld.map((row, idx) => (
                <div key={row.id} className="border-t border-[#ecefec] pt-4 first:border-t-0 first:pt-0 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#535e58] font-mono">FLD #{idx + 1}</span>
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() =>
                          onSectionsChange((prev) => ({
                            ...prev,
                            s2Fld: prev.s2Fld.filter((r) => r.id !== row.id),
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#b91c1c] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className={labelCls}>Title of FLD</label>
                      <input
                        disabled={isLocked}
                        value={row.title}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s2Fld: p.s2Fld.map((r) => (r.id === row.id ? { ...r, title: e.target.value } : r)),
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>No. of FLD Conducted</label>
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={row.fldCount}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s2Fld: p.s2Fld.map((r) => (r.id === row.id ? { ...r, fldCount: e.target.value } : r)),
                          }))
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Date of Execution</label>
                      <input
                        type="date"
                        disabled={isLocked}
                        value={row.dateExecution}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s2Fld: p.s2Fld.map((r) => (r.id === row.id ? { ...r, dateExecution: e.target.value } : r)),
                          }))
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Date of Completion</label>
                      <input
                        type="date"
                        disabled={isLocked}
                        value={row.dateCompletion}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s2Fld: p.s2Fld.map((r) => (r.id === row.id ? { ...r, dateCompletion: e.target.value } : r)),
                          }))
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>Area (ha)</label>
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          disabled={isLocked}
                          value={row.areaHectares}
                          onChange={(e) =>
                            onSectionsChange((p) => ({
                              ...p,
                              s2Fld: p.s2Fld.map((r) => (r.id === row.id ? { ...r, areaHectares: e.target.value } : r)),
                            }))
                          }
                          className={`${inputCls} font-mono`}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Venue</label>
                        <input
                          disabled={isLocked}
                          value={row.venue}
                          onChange={(e) =>
                            onSectionsChange((p) => ({
                              ...p,
                              s2Fld: p.s2Fld.map((r) => (r.id === row.id ? { ...r, venue: e.target.value } : r)),
                            }))
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                  </div>
                  <BeneficiaryInputs
                    disabled={isLocked}
                    value={row.beneficiaries}
                    onChange={(b) =>
                      onSectionsChange((p) => ({
                        ...p,
                        s2Fld: p.s2Fld.map((r) => (r.id === row.id ? { ...r, beneficiaries: b } : r)),
                      }))
                    }
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <CharLimitedTextarea
                      label="Objectives"
                      maxLength={400}
                      disabled={isLocked}
                      value={row.objectives}
                      onChange={(val) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s2Fld: p.s2Fld.map((r) => (r.id === row.id ? { ...r, objectives: val } : r)),
                        }))
                      }
                    />
                    <CharLimitedTextarea
                      label="About the Event"
                      maxLength={1000}
                      disabled={isLocked}
                      value={row.aboutEvent}
                      onChange={(val) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s2Fld: p.s2Fld.map((r) => (r.id === row.id ? { ...r, aboutEvent: val } : r)),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Beneficiary Name(s)</label>
                    <input
                      disabled={isLocked}
                      value={row.beneficiaryName}
                      onChange={(e) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s2Fld: p.s2Fld.map((r) => (r.id === row.id ? { ...r, beneficiaryName: e.target.value } : r)),
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 3: Field Days / Kissan Gosthi under FLDs */}
        <section id="sec-3" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-[#ecefec]">
            <h3 className="text-sm font-semibold text-[#151b18]">
              3. Field Days / Kissan Gosthi Organized under FLDs
            </h3>
            {!isLocked && (
              <div className="flex items-center gap-2">
                {(['Field Day', 'Kissan Gosthi'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() =>
                      onSectionsChange((p) => ({
                        ...p,
                        s3FieldDays: [
                          ...p.s3FieldDays,
                          {
                            id: makeId('fd'),
                            activity: type,
                            noOfActivity: '1',
                            beneficiaries: emptyBeneficiaries(),
                            venue: '',
                            dateOfVisit: '',
                            objectives: '',
                            aboutEvent: '',
                            beneficiaryName: '',
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#d5dad5] bg-white text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> {type}
                  </button>
                ))}
              </div>
            )}
          </div>
          {sections.s3FieldDays.length === 0 ? (
            <p className="text-xs text-[#6b756f] py-3">No Field Day or Kissan Gosthi entries added.</p>
          ) : (
            <div className="space-y-5">
              {sections.s3FieldDays.map((row) => (
                <div key={row.id} className="border-t border-[#ecefec] pt-4 first:border-t-0 first:pt-0 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#14532d]">{row.activity}</span>
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() =>
                          onSectionsChange((p) => ({
                            ...p,
                            s3FieldDays: p.s3FieldDays.filter((r) => r.id !== row.id),
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#b91c1c] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div>
                      <label className={labelCls}>No. of Activity</label>
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={row.noOfActivity}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s3FieldDays: p.s3FieldDays.map((r) => (r.id === row.id ? { ...r, noOfActivity: e.target.value } : r)),
                          }))
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Date of Visit</label>
                      <input
                        type="date"
                        disabled={isLocked}
                        value={row.dateOfVisit}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s3FieldDays: p.s3FieldDays.map((r) => (r.id === row.id ? { ...r, dateOfVisit: e.target.value } : r)),
                          }))
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Venue</label>
                      <input
                        disabled={isLocked}
                        value={row.venue}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s3FieldDays: p.s3FieldDays.map((r) => (r.id === row.id ? { ...r, venue: e.target.value } : r)),
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Beneficiary Name</label>
                      <input
                        disabled={isLocked}
                        value={row.beneficiaryName}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s3FieldDays: p.s3FieldDays.map((r) => (r.id === row.id ? { ...r, beneficiaryName: e.target.value } : r)),
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <BeneficiaryInputs
                    disabled={isLocked}
                    value={row.beneficiaries}
                    onChange={(b) =>
                      onSectionsChange((p) => ({
                        ...p,
                        s3FieldDays: p.s3FieldDays.map((r) => (r.id === row.id ? { ...r, beneficiaries: b } : r)),
                      }))
                    }
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <CharLimitedTextarea
                      label="Objectives"
                      maxLength={400}
                      rows={2}
                      disabled={isLocked}
                      value={row.objectives}
                      onChange={(val) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s3FieldDays: p.s3FieldDays.map((r) => (r.id === row.id ? { ...r, objectives: val } : r)),
                        }))
                      }
                    />
                    <CharLimitedTextarea
                      label="About the Event"
                      maxLength={1000}
                      rows={2}
                      disabled={isLocked}
                      value={row.aboutEvent}
                      onChange={(val) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s3FieldDays: p.s3FieldDays.map((r) => (r.id === row.id ? { ...r, aboutEvent: val } : r)),
                        }))
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 4: Diagnostic Services */}
        <section id="sec-4" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-[#ecefec]">
            <h3 className="text-sm font-semibold text-[#151b18]">
              4. Diagnostic Services During the Reported Month
            </h3>
            {!isLocked && (
              <div className="flex flex-wrap items-center gap-2">
                {(["Scientist's Visit to Farmers' Fields", "Farmers' Visit to KVK"] as const).map((part) => (
                  <button
                    key={part}
                    type="button"
                    onClick={() =>
                      onSectionsChange((p) => ({
                        ...p,
                        s4Diagnostics: [
                          ...p.s4Diagnostics,
                          {
                            id: makeId('diag'),
                            particulars: part,
                            venue: '',
                            beneficiaries: emptyBeneficiaries(),
                            dateOfVisit: '',
                            objectives: '',
                            aboutEvent: '',
                            beneficiaryName: '',
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#d5dad5] bg-white text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> {part === "Farmers' Visit to KVK" ? "Farmers' Visit" : "Scientist's Visit"}
                  </button>
                ))}
              </div>
            )}
          </div>
          {sections.s4Diagnostics.length === 0 ? (
            <p className="text-xs text-[#6b756f] py-3">No diagnostic service entries added.</p>
          ) : (
            <div className="space-y-5">
              {sections.s4Diagnostics.map((row) => (
                <div key={row.id} className="border-t border-[#ecefec] pt-4 first:border-t-0 first:pt-0 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#14532d]">{row.particulars}</span>
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() =>
                          onSectionsChange((p) => ({
                            ...p,
                            s4Diagnostics: p.s4Diagnostics.filter((r) => r.id !== row.id),
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#b91c1c] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Venue</label>
                      <input
                        disabled={isLocked}
                        value={row.venue}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s4Diagnostics: p.s4Diagnostics.map((r) => (r.id === row.id ? { ...r, venue: e.target.value } : r)),
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Date of Visit</label>
                      <input
                        type="date"
                        disabled={isLocked}
                        value={row.dateOfVisit}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s4Diagnostics: p.s4Diagnostics.map((r) => (r.id === row.id ? { ...r, dateOfVisit: e.target.value } : r)),
                          }))
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Beneficiary Name</label>
                      <input
                        disabled={isLocked}
                        value={row.beneficiaryName}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s4Diagnostics: p.s4Diagnostics.map((r) => (r.id === row.id ? { ...r, beneficiaryName: e.target.value } : r)),
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <BeneficiaryInputs
                    disabled={isLocked}
                    value={row.beneficiaries}
                    onChange={(b) =>
                      onSectionsChange((p) => ({
                        ...p,
                        s4Diagnostics: p.s4Diagnostics.map((r) => (r.id === row.id ? { ...r, beneficiaries: b } : r)),
                      }))
                    }
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <CharLimitedTextarea
                      label="Objectives"
                      maxLength={400}
                      rows={2}
                      disabled={isLocked}
                      value={row.objectives}
                      onChange={(val) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s4Diagnostics: p.s4Diagnostics.map((r) => (r.id === row.id ? { ...r, objectives: val } : r)),
                        }))
                      }
                    />
                    <CharLimitedTextarea
                      label="About the Event"
                      maxLength={1000}
                      rows={2}
                      disabled={isLocked}
                      value={row.aboutEvent}
                      onChange={(val) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s4Diagnostics: p.s4Diagnostics.map((r) => (r.id === row.id ? { ...r, aboutEvent: val } : r)),
                        }))
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 5: Trainings */}
        <section id="sec-5" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-[#ecefec]">
            <h3 className="text-sm font-semibold text-[#151b18]">
              5. Trainings Conducted During the Reported Month
            </h3>
            {!isLocked && (
              <div className="flex flex-wrap items-center gap-2">
                {(['PF/FW', 'RY', 'Extension Personnel'] as const).map((group) => (
                  <button
                    key={group}
                    type="button"
                    onClick={() =>
                      onSectionsChange((p) => ({
                        ...p,
                        s5Trainings: [
                          ...p.s5Trainings,
                          {
                            id: makeId('trn'),
                            trainees: group,
                            title: '',
                            beneficiaries: emptyBeneficiaries(),
                            date: '',
                            venue: '',
                            objectives: '',
                            aboutEvent: '',
                            beneficiaryName: '',
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#d5dad5] bg-white text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> {group}
                  </button>
                ))}
              </div>
            )}
          </div>
          {sections.s5Trainings.length === 0 ? (
            <p className="text-xs text-[#6b756f] py-3">No trainings added for {periodLabel}.</p>
          ) : (
            <div className="space-y-5">
              {sections.s5Trainings.map((row) => (
                <div key={row.id} className="border-t border-[#ecefec] pt-4 first:border-t-0 first:pt-0 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#14532d]">Trainees: {row.trainees}</span>
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() =>
                          onSectionsChange((p) => ({
                            ...p,
                            s5Trainings: p.s5Trainings.filter((r) => r.id !== row.id),
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#b91c1c] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="md:col-span-2">
                      <label className={labelCls}>Title of the Training</label>
                      <input
                        disabled={isLocked}
                        value={row.title}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s5Trainings: p.s5Trainings.map((r) => (r.id === row.id ? { ...r, title: e.target.value } : r)),
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Date</label>
                      <input
                        type="date"
                        disabled={isLocked}
                        value={row.date}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s5Trainings: p.s5Trainings.map((r) => (r.id === row.id ? { ...r, date: e.target.value } : r)),
                          }))
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Venue</label>
                      <input
                        disabled={isLocked}
                        value={row.venue}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s5Trainings: p.s5Trainings.map((r) => (r.id === row.id ? { ...r, venue: e.target.value } : r)),
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <BeneficiaryInputs
                    disabled={isLocked}
                    value={row.beneficiaries}
                    onChange={(b) =>
                      onSectionsChange((p) => ({
                        ...p,
                        s5Trainings: p.s5Trainings.map((r) => (r.id === row.id ? { ...r, beneficiaries: b } : r)),
                      }))
                    }
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <CharLimitedTextarea
                      label="Objectives"
                      maxLength={400}
                      rows={2}
                      disabled={isLocked}
                      value={row.objectives}
                      onChange={(val) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s5Trainings: p.s5Trainings.map((r) => (r.id === row.id ? { ...r, objectives: val } : r)),
                        }))
                      }
                    />
                    <CharLimitedTextarea
                      label="About the Event"
                      maxLength={1000}
                      rows={2}
                      disabled={isLocked}
                      value={row.aboutEvent}
                      onChange={(val) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s5Trainings: p.s5Trainings.map((r) => (r.id === row.id ? { ...r, aboutEvent: val } : r)),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Beneficiary Name</label>
                    <input
                      disabled={isLocked}
                      value={row.beneficiaryName}
                      onChange={(e) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s5Trainings: p.s5Trainings.map((r) => (r.id === row.id ? { ...r, beneficiaryName: e.target.value } : r)),
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 6 & 7: Skill Development Programmes */}
        {([
          {
            id: 'sec-6',
            key: 's6SdpShort' as const,
            title: '6. Skill Development Programme (16 Hrs. & Less Than 200 Hrs.)',
          },
          {
            id: 'sec-7',
            key: 's7SdpLong' as const,
            title: '7. Skill Development Programme (200 Hrs. & Above)',
          },
        ]).map((sdp) => (
          <section key={sdp.id} id={sdp.id} className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-[#ecefec]">
              <h3 className="text-sm font-semibold text-[#151b18]">{sdp.title}</h3>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() =>
                    onSectionsChange((p) => ({
                      ...p,
                      [sdp.key]: [
                        ...p[sdp.key],
                        {
                          id: makeId('sdp'),
                          title: '',
                          date: '',
                          venue: '',
                          beneficiaries: emptyBeneficiaries(),
                          noOfDays: '',
                          objectives: '',
                          aboutEvent: '',
                          beneficiaryName: '',
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#d5dad5] bg-white text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Programme
                </button>
              )}
            </div>
            {sections[sdp.key].length === 0 ? (
              <p className="text-xs text-[#6b756f] py-3">No programmes added.</p>
            ) : (
              <div className="space-y-5">
                {sections[sdp.key].map((row, idx) => (
                  <div key={row.id} className="border-t border-[#ecefec] pt-4 first:border-t-0 first:pt-0 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#535e58] font-mono">Programme #{idx + 1}</span>
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() =>
                            onSectionsChange((p) => ({
                              ...p,
                              [sdp.key]: p[sdp.key].filter((r) => r.id !== row.id),
                            }))
                          }
                          className="inline-flex items-center gap-1 text-xs text-[#b91c1c] hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                      <div className="md:col-span-2">
                        <label className={labelCls}>Title of Training</label>
                        <input
                          disabled={isLocked}
                          value={row.title}
                          onChange={(e) =>
                            onSectionsChange((p) => ({
                              ...p,
                              [sdp.key]: p[sdp.key].map((r) => (r.id === row.id ? { ...r, title: e.target.value } : r)),
                            }))
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Date</label>
                        <input
                          type="date"
                          disabled={isLocked}
                          value={row.date}
                          onChange={(e) =>
                            onSectionsChange((p) => ({
                              ...p,
                              [sdp.key]: p[sdp.key].map((r) => (r.id === row.id ? { ...r, date: e.target.value } : r)),
                            }))
                          }
                          className={`${inputCls} font-mono`}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>No. of Days</label>
                        <input
                          type="number"
                          min={0}
                          disabled={isLocked}
                          value={row.noOfDays}
                          onChange={(e) =>
                            onSectionsChange((p) => ({
                              ...p,
                              [sdp.key]: p[sdp.key].map((r) => (r.id === row.id ? { ...r, noOfDays: e.target.value } : r)),
                            }))
                          }
                          className={`${inputCls} font-mono`}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className={labelCls}>Venue</label>
                        <input
                          disabled={isLocked}
                          value={row.venue}
                          onChange={(e) =>
                            onSectionsChange((p) => ({
                              ...p,
                              [sdp.key]: p[sdp.key].map((r) => (r.id === row.id ? { ...r, venue: e.target.value } : r)),
                            }))
                          }
                          className={inputCls}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className={labelCls}>Beneficiary Name</label>
                        <input
                          disabled={isLocked}
                          value={row.beneficiaryName}
                          onChange={(e) =>
                            onSectionsChange((p) => ({
                              ...p,
                              [sdp.key]: p[sdp.key].map((r) => (r.id === row.id ? { ...r, beneficiaryName: e.target.value } : r)),
                            }))
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                    <BeneficiaryInputs
                      disabled={isLocked}
                      value={row.beneficiaries}
                      onChange={(b) =>
                        onSectionsChange((p) => ({
                          ...p,
                          [sdp.key]: p[sdp.key].map((r) => (r.id === row.id ? { ...r, beneficiaries: b } : r)),
                        }))
                      }
                    />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <CharLimitedTextarea
                        label="Objectives"
                        maxLength={400}
                        rows={2}
                        disabled={isLocked}
                        value={row.objectives}
                        onChange={(val) =>
                          onSectionsChange((p) => ({
                            ...p,
                            [sdp.key]: p[sdp.key].map((r) => (r.id === row.id ? { ...r, objectives: val } : r)),
                          }))
                        }
                      />
                      <CharLimitedTextarea
                        label="About the Event"
                        maxLength={1000}
                        rows={2}
                        disabled={isLocked}
                        value={row.aboutEvent}
                        onChange={(val) =>
                          onSectionsChange((p) => ({
                            ...p,
                            [sdp.key]: p[sdp.key].map((r) => (r.id === row.id ? { ...r, aboutEvent: val } : r)),
                          }))
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}

        {/* SECTION 8: Other Extension Activities (All 27 Pre-listed) */}
        <section id="sec-8" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-4 border-b border-[#ecefec]">
            <div>
              <h3 className="text-sm font-semibold text-[#151b18]">
                8. Other Extension Activities Carried Out
              </h3>
              <p className="text-xs text-[#535e58]">All 27 official activity rows · Fill only those conducted this month</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8b948e] absolute left-2.5 top-2.5" />
                <input
                  value={s8Search}
                  onChange={(e) => setS8Search(e.target.value)}
                  placeholder="Filter activity..."
                  className="h-8 pl-8 pr-2.5 text-xs bg-[#fafbfa] border border-[#d5dad5] rounded-md focus:outline-none focus:border-[#14532d] w-40"
                />
              </div>
              <button
                type="button"
                onClick={() => setS8FilledOnly((v) => !v)}
                className={`h-8 px-2.5 text-xs font-medium rounded-md border whitespace-nowrap cursor-pointer ${
                  s8FilledOnly
                    ? 'bg-[#14532d] text-white border-[#14532d]'
                    : 'bg-white text-[#535e58] border-[#d5dad5] hover:bg-[#f4f6f4]'
                }`}
              >
                Filled only
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {s8Filtered.length === 0 ? (
              <p className="text-xs text-[#6b756f] py-3">No matching activities.</p>
            ) : (
              s8Filtered.map(({ row, idx }) => (
                <div key={row.activity} className="border border-[#ecefec] rounded-md p-3.5 space-y-3 bg-[#fcfdfc]">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                    <div className="md:col-span-4">
                      <div className="text-xs font-semibold text-[#151b18]">
                        {idx + 1}. {row.activity}
                      </div>
                    </div>
                    <div className="md:col-span-2">
                      <label className={labelCls}>No.</label>
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={row.no}
                        onChange={(e) =>
                          onSectionsChange((p) => {
                            const next = [...p.s8OtherExtension];
                            next[idx] = { ...next[idx], no: e.target.value };
                            return { ...p, s8OtherExtension: next };
                          })
                        }
                        className={`${inputCls} font-mono h-8 text-xs`}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className={labelCls}>Venue</label>
                      <input
                        disabled={isLocked}
                        value={row.venue}
                        onChange={(e) =>
                          onSectionsChange((p) => {
                            const next = [...p.s8OtherExtension];
                            next[idx] = { ...next[idx], venue: e.target.value };
                            return { ...p, s8OtherExtension: next };
                          })
                        }
                        className={`${inputCls} h-8 text-xs`}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className={labelCls}>Ext. Personnel (M)</label>
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={row.extMale === 0 ? '' : row.extMale}
                        placeholder="0"
                        onChange={(e) =>
                          onSectionsChange((p) => {
                            const next = [...p.s8OtherExtension];
                            next[idx] = { ...next[idx], extMale: toNonNegInt(e.target.value) };
                            return { ...p, s8OtherExtension: next };
                          })
                        }
                        className={`${inputCls} font-mono h-8 text-xs`}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className={labelCls}>Ext. Personnel (F)</label>
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={row.extFemale === 0 ? '' : row.extFemale}
                        placeholder="0"
                        onChange={(e) =>
                          onSectionsChange((p) => {
                            const next = [...p.s8OtherExtension];
                            next[idx] = { ...next[idx], extFemale: toNonNegInt(e.target.value) };
                            return { ...p, s8OtherExtension: next };
                          })
                        }
                        className={`${inputCls} font-mono h-8 text-xs`}
                      />
                    </div>
                  </div>
                  <BeneficiaryInputs
                    compact
                    disabled={isLocked}
                    value={row.beneficiaries}
                    onChange={(b) =>
                      onSectionsChange((p) => {
                        const next = [...p.s8OtherExtension];
                        next[idx] = { ...next[idx], beneficiaries: b };
                        return { ...p, s8OtherExtension: next };
                      })
                    }
                  />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <CharLimitedTextarea
                      label="Objectives"
                      maxLength={400}
                      rows={2}
                      disabled={isLocked}
                      value={row.objectives}
                      onChange={(val) =>
                        onSectionsChange((p) => {
                          const next = [...p.s8OtherExtension];
                          next[idx] = { ...next[idx], objectives: val };
                          return { ...p, s8OtherExtension: next };
                        })
                      }
                    />
                    <CharLimitedTextarea
                      label="About the Event"
                      maxLength={1000}
                      rows={2}
                      disabled={isLocked}
                      value={row.aboutEvent}
                      onChange={(val) =>
                        onSectionsChange((p) => {
                          const next = [...p.s8OtherExtension];
                          next[idx] = { ...next[idx], aboutEvent: val };
                          return { ...p, s8OtherExtension: next };
                        })
                      }
                    />
                    <div>
                      <label className={labelCls}>Beneficiary Name</label>
                      <input
                        disabled={isLocked}
                        value={row.beneficiaryName}
                        onChange={(e) =>
                          onSectionsChange((p) => {
                            const next = [...p.s8OtherExtension];
                            next[idx] = { ...next[idx], beneficiaryName: e.target.value };
                            return { ...p, s8OtherExtension: next };
                          })
                        }
                        className={`${inputCls} h-9 text-xs`}
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* SECTION 9: Other Activities */}
        <section id="sec-9" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <h3 className="text-sm font-semibold text-[#151b18] pb-3 mb-4 border-b border-[#ecefec]">
            9. Other Activities During the Reported Month
          </h3>
          <div className="space-y-3">
            {sections.s9OtherActivities.map((row, idx) => (
              <div key={row.particulars} className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <label className="text-xs font-medium text-[#151b18]">{row.particulars}</label>
                <input
                  disabled={isLocked}
                  value={row.achievements}
                  placeholder={idx === 1 ? 'Amount in Rs.' : 'Number'}
                  onChange={(e) =>
                    onSectionsChange((p) => {
                      const next = [...p.s9OtherActivities];
                      next[idx] = { ...next[idx], achievements: e.target.value };
                      return { ...p, s9OtherActivities: next };
                    })
                  }
                  className={`${inputCls} font-mono`}
                />
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 10: Samples Analyzed */}
        <section id="sec-10" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <h3 className="text-sm font-semibold text-[#151b18] pb-3 mb-4 border-b border-[#ecefec]">
            10. Details of Samples Analyzed (Soil Water Lab)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#e2e5e2] text-[#535e58]">
                  <th className="py-2 pr-3 text-left font-medium">Details</th>
                  <th className="py-2 px-2 text-left font-medium">No.</th>
                  <th className="py-2 px-2 text-left font-medium">No. of Farmers</th>
                  <th className="py-2 px-2 text-left font-medium">No. of Villages</th>
                  <th className="py-2 px-2 text-left font-medium">Amount Realized (Rs.)</th>
                  <th className="py-2 pl-2 text-left font-medium">Beneficiary Name</th>
                </tr>
              </thead>
              <tbody>
                {sections.s10SamplesAnalyzed.map((row, idx) => (
                  <tr key={row.details} className="border-b border-[#f0f2f0] last:border-b-0">
                    <td className="py-2 pr-3 font-medium text-[#151b18]">{row.details}</td>
                    {(['no', 'noOfFarmers', 'noOfVillages', 'amountRealized'] as const).map((field) => (
                      <td key={field} className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          disabled={isLocked}
                          value={row[field]}
                          onChange={(e) =>
                            onSectionsChange((p) => {
                              const next = [...p.s10SamplesAnalyzed];
                              next[idx] = { ...next[idx], [field]: e.target.value };
                              return { ...p, s10SamplesAnalyzed: next };
                            })
                          }
                          className={`${inputCls} h-8 text-xs font-mono`}
                        />
                      </td>
                    ))}
                    <td className="py-2 pl-2">
                      <input
                        disabled={isLocked}
                        value={row.beneficiaryName}
                        onChange={(e) =>
                          onSectionsChange((p) => {
                            const next = [...p.s10SamplesAnalyzed];
                            next[idx] = { ...next[idx], beneficiaryName: e.target.value };
                            return { ...p, s10SamplesAnalyzed: next };
                          })
                        }
                        className={`${inputCls} h-8 text-xs`}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* SECTION 11: Mobile / m-Kisan Advisories */}
        <section id="sec-11" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-[#ecefec]">
            <h3 className="text-sm font-semibold text-[#151b18]">
              11. Messages Sent Through Mobiles / m-Kisan Portal
            </h3>
            {!isLocked && (
              <button
                type="button"
                onClick={() =>
                  onSectionsChange((p) => ({
                    ...p,
                    s11MobileAdvisory: [
                      ...p.s11MobileAdvisory,
                      {
                        id: makeId('msg'),
                        farmerName: '',
                        noOfAdvisories: '',
                        msgContent: '',
                        voiceMessage: '',
                        typeCrop: '',
                        typeLivestock: '',
                        typeWeather: '',
                        typeMarketing: '',
                        typeAwareness: '',
                        typeOtherEnterprises: '',
                        typeAnyOther: '',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#d5dad5] bg-white text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Advisory
              </button>
            )}
          </div>
          {sections.s11MobileAdvisory.length === 0 ? (
            <p className="text-xs text-[#6b756f] py-3">No mobile advisories added.</p>
          ) : (
            <div className="space-y-4">
              {sections.s11MobileAdvisory.map((row, idx) => (
                <div key={row.id} className="border-t border-[#ecefec] pt-4 first:border-t-0 first:pt-0 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#535e58] font-mono">Advisory #{idx + 1}</span>
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() =>
                          onSectionsChange((p) => ({
                            ...p,
                            s11MobileAdvisory: p.s11MobileAdvisory.filter((r) => r.id !== row.id),
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#b91c1c] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="md:col-span-2">
                      <label className={labelCls}>Name of Farmer Covered</label>
                      <input
                        disabled={isLocked}
                        value={row.farmerName}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s11MobileAdvisory: p.s11MobileAdvisory.map((r) =>
                              r.id === row.id ? { ...r, farmerName: e.target.value } : r
                            ),
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>No. of Advisories Issued</label>
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={row.noOfAdvisories}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s11MobileAdvisory: p.s11MobileAdvisory.map((r) =>
                              r.id === row.id ? { ...r, noOfAdvisories: e.target.value } : r
                            ),
                          }))
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Voice Message</label>
                      <input
                        disabled={isLocked}
                        value={row.voiceMessage}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s11MobileAdvisory: p.s11MobileAdvisory.map((r) =>
                              r.id === row.id ? { ...r, voiceMessage: e.target.value } : r
                            ),
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>MSG Content</label>
                    <input
                      disabled={isLocked}
                      value={row.msgContent}
                      onChange={(e) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s11MobileAdvisory: p.s11MobileAdvisory.map((r) =>
                            r.id === row.id ? { ...r, msgContent: e.target.value } : r
                          ),
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                    {([
                      ['typeCrop', 'Crop'],
                      ['typeLivestock', 'Livestock'],
                      ['typeWeather', 'Weather'],
                      ['typeMarketing', 'Marketing'],
                      ['typeAwareness', 'Awareness'],
                      ['typeOtherEnterprises', 'Other Ent.'],
                      ['typeAnyOther', 'Any Other'],
                    ] as const).map(([key, label]) => (
                      <div key={key}>
                        <label className="block text-[11px] text-[#535e58] mb-0.5">{label}</label>
                        <input
                          disabled={isLocked}
                          value={row[key]}
                          placeholder="Count/Text"
                          onChange={(e) =>
                            onSectionsChange((p) => ({
                              ...p,
                              s11MobileAdvisory: p.s11MobileAdvisory.map((r) =>
                                r.id === row.id ? { ...r, [key]: e.target.value } : r
                              ),
                            }))
                          }
                          className={`${inputCls} h-8 text-xs font-mono`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 12: Crop Seed Produced */}
        <section id="sec-12" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <h3 className="text-sm font-semibold text-[#151b18] pb-3 mb-4 border-b border-[#ecefec]">
            12. Crop Seed Produced During the Reported Month (in Quintals)
          </h3>
          <div className="space-y-4">
            {sections.s12SeedProduced.map((row, idx) => (
              <div key={row.crop} className="border-t border-[#ecefec] pt-4 first:border-t-0 first:pt-0 space-y-2.5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                  <div className="text-xs font-semibold text-[#151b18] md:pb-2">{row.crop}</div>
                  <div>
                    <label className={labelCls}>Name of Crop / Breed</label>
                    <input
                      disabled={isLocked}
                      value={row.cropBreedName}
                      onChange={(e) =>
                        onSectionsChange((p) => {
                          const next = [...p.s12SeedProduced];
                          next[idx] = { ...next[idx], cropBreedName: e.target.value };
                          return { ...p, s12SeedProduced: next };
                        })
                      }
                      className={`${inputCls} h-8 text-xs`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Quantity (in quintals)</label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      disabled={isLocked}
                      value={row.quantityQuintals}
                      onChange={(e) =>
                        onSectionsChange((p) => {
                          const next = [...p.s12SeedProduced];
                          next[idx] = { ...next[idx], quantityQuintals: e.target.value };
                          return { ...p, s12SeedProduced: next };
                        })
                      }
                      className={`${inputCls} h-8 text-xs font-mono`}
                    />
                  </div>
                </div>
                <BeneficiaryInputs
                  compact
                  disabled={isLocked}
                  value={row.beneficiaries}
                  onChange={(b) =>
                    onSectionsChange((p) => {
                      const next = [...p.s12SeedProduced];
                      next[idx] = { ...next[idx], beneficiaries: b };
                      return { ...p, s12SeedProduced: next };
                    })
                  }
                />
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 13: Crop-wise Saplings Produced */}
        <section id="sec-13" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <h3 className="text-sm font-semibold text-[#151b18] pb-3 mb-4 border-b border-[#ecefec]">
            13. Crop-wise Saplings Produced During the Reported Month (in Numbers)
          </h3>
          <div className="space-y-4">
            {sections.s13SaplingsProduced.map((row, idx) => (
              <div key={row.crop} className="border-t border-[#ecefec] pt-4 first:border-t-0 first:pt-0 space-y-2.5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                  <div className="text-xs font-semibold text-[#151b18] md:pb-2">{row.crop}</div>
                  <div>
                    <label className={labelCls}>Name of Crop Variety</label>
                    <input
                      disabled={isLocked}
                      value={row.cropVarietyName}
                      onChange={(e) =>
                        onSectionsChange((p) => {
                          const next = [...p.s13SaplingsProduced];
                          next[idx] = { ...next[idx], cropVarietyName: e.target.value };
                          return { ...p, s13SaplingsProduced: next };
                        })
                      }
                      className={`${inputCls} h-8 text-xs`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Quantity (in numbers)</label>
                    <input
                      type="number"
                      min={0}
                      disabled={isLocked}
                      value={row.quantityNumbers}
                      onChange={(e) =>
                        onSectionsChange((p) => {
                          const next = [...p.s13SaplingsProduced];
                          next[idx] = { ...next[idx], quantityNumbers: e.target.value };
                          return { ...p, s13SaplingsProduced: next };
                        })
                      }
                      className={`${inputCls} h-8 text-xs font-mono`}
                    />
                  </div>
                </div>
                <BeneficiaryInputs
                  compact
                  disabled={isLocked}
                  value={row.beneficiaries}
                  onChange={(b) =>
                    onSectionsChange((p) => {
                      const next = [...p.s13SaplingsProduced];
                      next[idx] = { ...next[idx], beneficiaries: b };
                      return { ...p, s13SaplingsProduced: next };
                    })
                  }
                />
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 14: Livestock Strains & Fingerlings */}
        <section id="sec-14" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-[#ecefec]">
            <h3 className="text-sm font-semibold text-[#151b18]">
              14. Live-Stock Strains and Finger Lings Produced (in Lakh)
            </h3>
            {!isLocked && (
              <button
                type="button"
                onClick={() =>
                  onSectionsChange((p) => ({
                    ...p,
                    s14Livestock: [
                      ...p.s14Livestock,
                      {
                        id: makeId('ls'),
                        particulars: '',
                        beneficiaries: emptyBeneficiaries(),
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#d5dad5] bg-white text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Entry
              </button>
            )}
          </div>
          {sections.s14Livestock.length === 0 ? (
            <p className="text-xs text-[#6b756f] py-3">No livestock/fingerling entries added.</p>
          ) : (
            <div className="space-y-4">
              {sections.s14Livestock.map((row, idx) => (
                <div key={row.id} className="border-t border-[#ecefec] pt-4 first:border-t-0 first:pt-0 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#535e58] font-mono">Entry #{idx + 1}</span>
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() =>
                          onSectionsChange((p) => ({
                            ...p,
                            s14Livestock: p.s14Livestock.filter((r) => r.id !== row.id),
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#b91c1c] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <div>
                    <label className={labelCls}>Particulars</label>
                    <input
                      disabled={isLocked}
                      value={row.particulars}
                      onChange={(e) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s14Livestock: p.s14Livestock.map((r) =>
                            r.id === row.id ? { ...r, particulars: e.target.value } : r
                          ),
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                  <BeneficiaryInputs
                    compact
                    disabled={isLocked}
                    value={row.beneficiaries}
                    onChange={(b) =>
                      onSectionsChange((p) => ({
                        ...p,
                        s14Livestock: p.s14Livestock.map((r) =>
                          r.id === row.id ? { ...r, beneficiaries: b } : r
                        ),
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 15: Soil Health Programmes */}
        <section id="sec-15" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-4 border-b border-[#ecefec]">
            <div>
              <h3 className="text-sm font-semibold text-[#151b18]">
                15. Details of Programmes Conducted in Soil Health
              </h3>
              <p className="text-xs text-[#535e58]">Action plan items 1–10 including Organic Farming &amp; Swachh Bharat</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8b948e] absolute left-2.5 top-2.5" />
                <input
                  value={s15Search}
                  onChange={(e) => setS15Search(e.target.value)}
                  placeholder="Search code or item..."
                  className="h-8 pl-8 pr-2.5 text-xs bg-[#fafbfa] border border-[#d5dad5] rounded-md focus:outline-none focus:border-[#14532d] w-44"
                />
              </div>
              <button
                type="button"
                onClick={() => setS15FilledOnly((v) => !v)}
                className={`h-8 px-2.5 text-xs font-medium rounded-md border whitespace-nowrap cursor-pointer ${
                  s15FilledOnly
                    ? 'bg-[#14532d] text-white border-[#14532d]'
                    : 'bg-white text-[#535e58] border-[#d5dad5] hover:bg-[#f4f6f4]'
                }`}
              >
                Filled only
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {s15Filtered.map(({ row, idx }) =>
              row.isGroupHeader ? (
                <div
                  key={row.code}
                  className="pt-3 pb-1 text-xs font-semibold text-[#14532d] border-b border-[#e2e5e2]"
                >
                  {row.code}. {row.activity}
                </div>
              ) : (
                <div
                  key={row.code}
                  className="border border-[#ecefec] rounded-md p-3 bg-[#fcfdfc] space-y-2.5"
                >
                  <div className="text-xs font-medium text-[#151b18]">
                    <span className="font-mono text-[#535e58] mr-1.5">{row.code}</span>
                    {row.activity}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-[#535e58] mb-0.5">No. of Programs</label>
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={row.noOfPrograms}
                        onChange={(e) =>
                          onSectionsChange((p) => {
                            const next = [...p.s15SoilHealth];
                            next[idx] = { ...next[idx], noOfPrograms: e.target.value };
                            return { ...p, s15SoilHealth: next };
                          })
                        }
                        className={`${inputCls} h-8 text-xs font-mono`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#535e58] mb-0.5">No. of Participants</label>
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={row.noOfParticipants}
                        onChange={(e) =>
                          onSectionsChange((p) => {
                            const next = [...p.s15SoilHealth];
                            next[idx] = { ...next[idx], noOfParticipants: e.target.value };
                            return { ...p, s15SoilHealth: next };
                          })
                        }
                        className={`${inputCls} h-8 text-xs font-mono`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#535e58] mb-0.5">Thematic Areas</label>
                      <input
                        disabled={isLocked}
                        value={row.thematicAreas}
                        onChange={(e) =>
                          onSectionsChange((p) => {
                            const next = [...p.s15SoilHealth];
                            next[idx] = { ...next[idx], thematicAreas: e.target.value };
                            return { ...p, s15SoilHealth: next };
                          })
                        }
                        className={`${inputCls} h-8 text-xs`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#535e58] mb-0.5">Venue</label>
                      <input
                        disabled={isLocked}
                        value={row.venue}
                        onChange={(e) =>
                          onSectionsChange((p) => {
                            const next = [...p.s15SoilHealth];
                            next[idx] = { ...next[idx], venue: e.target.value };
                            return { ...p, s15SoilHealth: next };
                          })
                        }
                        className={`${inputCls} h-8 text-xs`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#535e58] mb-0.5">Date</label>
                      <input
                        type="date"
                        disabled={isLocked}
                        value={row.date}
                        onChange={(e) =>
                          onSectionsChange((p) => {
                            const next = [...p.s15SoilHealth];
                            next[idx] = { ...next[idx], date: e.target.value };
                            return { ...p, s15SoilHealth: next };
                          })
                        }
                        className={`${inputCls} h-8 text-xs font-mono`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#535e58] mb-0.5">Beneficiary Name</label>
                      <input
                        disabled={isLocked}
                        value={row.beneficiaryName}
                        onChange={(e) =>
                          onSectionsChange((p) => {
                            const next = [...p.s15SoilHealth];
                            next[idx] = { ...next[idx], beneficiaryName: e.target.value };
                            return { ...p, s15SoilHealth: next };
                          })
                        }
                        className={`${inputCls} h-8 text-xs`}
                      />
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        </section>

        {/* SECTION 16: Others */}
        <section id="sec-16" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24">
          <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-[#ecefec]">
            <div>
              <h3 className="text-sm font-semibold text-[#151b18]">
                16. Others
              </h3>
              <p className="text-xs text-[#535e58]">
                Any additional activities, achievements, awards, meetings, or miscellaneous remarks
              </p>
            </div>
            {!isLocked && (
              <button
                type="button"
                onClick={() =>
                  onSectionsChange((p) => ({
                    ...p,
                    s16Others: [
                      ...(p.s16Others || []),
                      {
                        id: makeId('oth'),
                        title: '',
                        date: '',
                        venue: '',
                        beneficiaries: emptyBeneficiaries(),
                        details: '',
                        remarks: '',
                        beneficiaryName: '',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#d5dad5] bg-white text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Entry
              </button>
            )}
          </div>
          {(sections.s16Others || []).length === 0 ? (
            <p className="text-xs text-[#6b756f] py-3">No additional entries added.</p>
          ) : (
            <div className="space-y-4">
              {(sections.s16Others || []).map((row, idx) => (
                <div key={row.id} className="border-t border-[#ecefec] pt-4 first:border-t-0 first:pt-0 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#535e58] font-mono">Other #{idx + 1}</span>
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() =>
                          onSectionsChange((p) => ({
                            ...p,
                            s16Others: (p.s16Others || []).filter((r) => r.id !== row.id),
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#b91c1c] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="md:col-span-2">
                      <label className={labelCls}>Title / Particulars</label>
                      <input
                        disabled={isLocked}
                        value={row.title}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s16Others: (p.s16Others || []).map((r) =>
                              r.id === row.id ? { ...r, title: e.target.value } : r
                            ),
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Date</label>
                      <input
                        type="date"
                        disabled={isLocked}
                        value={row.date}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s16Others: (p.s16Others || []).map((r) =>
                              r.id === row.id ? { ...r, date: e.target.value } : r
                            ),
                          }))
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Venue / Location</label>
                      <input
                        disabled={isLocked}
                        value={row.venue}
                        onChange={(e) =>
                          onSectionsChange((p) => ({
                            ...p,
                            s16Others: (p.s16Others || []).map((r) =>
                              r.id === row.id ? { ...r, venue: e.target.value } : r
                            ),
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>No. of Participants / Beneficiaries</label>
                    <BeneficiaryInputs
                      disabled={isLocked}
                      value={row.beneficiaries || emptyBeneficiaries()}
                      onChange={(b) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s16Others: (p.s16Others || []).map((r) =>
                            r.id === row.id ? { ...r, beneficiaries: b } : r
                          ),
                        }))
                      }
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <CharLimitedTextarea
                      label="Details / Description"
                      maxLength={1000}
                      rows={3}
                      disabled={isLocked}
                      value={row.details}
                      onChange={(val) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s16Others: (p.s16Others || []).map((r) =>
                            r.id === row.id ? { ...r, details: val } : r
                          ),
                        }))
                      }
                    />
                    <CharLimitedTextarea
                      label="Remarks / Outcome"
                      maxLength={400}
                      rows={3}
                      disabled={isLocked}
                      value={row.remarks}
                      onChange={(val) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s16Others: (p.s16Others || []).map((r) =>
                            r.id === row.id ? { ...r, remarks: val } : r
                          ),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Beneficiary / Contact Name (Optional)</label>
                    <input
                      disabled={isLocked}
                      value={row.beneficiaryName}
                      onChange={(e) =>
                        onSectionsChange((p) => ({
                          ...p,
                          s16Others: (p.s16Others || []).map((r) =>
                            r.id === row.id ? { ...r, beneficiaryName: e.target.value } : r
                          ),
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 17: Consolidated Total (Male / Female / Grand Total) */}
        <section id="sec-17" className="bg-white border border-[#e2e5e2] rounded-lg p-5 sm:p-6 scroll-mt-24 space-y-5">
          <div className="pb-3 border-b border-[#ecefec]">
            <h3 className="text-sm font-semibold text-[#151b18]">
              17. Consolidated Total (Male, Female &amp; Total of Both)
            </h3>
            <p className="text-xs text-[#535e58] mt-0.5">
              Automatically calculated across all applicable sections above
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#fafbfa] border border-[#e2e5e2] rounded-lg p-4 text-center">
              <div className="text-xs font-medium text-[#535e58]">Total Males</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#151b18] mt-1">
                {consolidated.grand.totalM.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-[#fafbfa] border border-[#e2e5e2] rounded-lg p-4 text-center">
              <div className="text-xs font-medium text-[#535e58]">Total Females</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#151b18] mt-1">
                {consolidated.grand.totalF.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-[#edf3ef] border border-[#c9d8cd] rounded-lg p-4 text-center">
              <div className="text-xs font-semibold text-[#14532d]">Total of Both (M + F)</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#14532d] mt-1">
                {consolidated.grand.grandTotal.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[760px]">
              <thead className="bg-[#f4f6f4] text-[#3b443f]">
                <tr>
                  <th className="border border-[#d5dad5] px-2.5 py-2 text-left font-medium">Section</th>
                  <th className="border border-[#d5dad5] px-1.5 py-2 text-right font-medium">SC M</th>
                  <th className="border border-[#d5dad5] px-1.5 py-2 text-right font-medium">SC F</th>
                  <th className="border border-[#d5dad5] px-1.5 py-2 text-right font-medium">ST M</th>
                  <th className="border border-[#d5dad5] px-1.5 py-2 text-right font-medium">ST F</th>
                  <th className="border border-[#d5dad5] px-1.5 py-2 text-right font-medium">OBC M</th>
                  <th className="border border-[#d5dad5] px-1.5 py-2 text-right font-medium">OBC F</th>
                  <th className="border border-[#d5dad5] px-1.5 py-2 text-right font-medium">Oth M</th>
                  <th className="border border-[#d5dad5] px-1.5 py-2 text-right font-medium">Oth F</th>
                  <th className="border border-[#d5dad5] px-2 py-2 text-right font-semibold bg-[#eaf0ec]">Total Male</th>
                  <th className="border border-[#d5dad5] px-2 py-2 text-right font-semibold bg-[#eaf0ec]">Total Female</th>
                  <th className="border border-[#d5dad5] px-2.5 py-2 text-right font-semibold bg-[#dce7df] text-[#14532d]">Total</th>
                </tr>
              </thead>
              <tbody>
                {consolidated.rows.map((r) => (
                  <tr key={r.section} className="hover:bg-[#fafbfa]">
                    <td className="border border-[#e2e5e2] px-2.5 py-1.5 text-[#151b18]">{r.section}</td>
                    <td className="border border-[#e2e5e2] px-1.5 py-1.5 text-right font-mono tabular-nums">{r.scM}</td>
                    <td className="border border-[#e2e5e2] px-1.5 py-1.5 text-right font-mono tabular-nums">{r.scF}</td>
                    <td className="border border-[#e2e5e2] px-1.5 py-1.5 text-right font-mono tabular-nums">{r.stM}</td>
                    <td className="border border-[#e2e5e2] px-1.5 py-1.5 text-right font-mono tabular-nums">{r.stF}</td>
                    <td className="border border-[#e2e5e2] px-1.5 py-1.5 text-right font-mono tabular-nums">{r.obcM}</td>
                    <td className="border border-[#e2e5e2] px-1.5 py-1.5 text-right font-mono tabular-nums">{r.obcF}</td>
                    <td className="border border-[#e2e5e2] px-1.5 py-1.5 text-right font-mono tabular-nums">{r.otherM}</td>
                    <td className="border border-[#e2e5e2] px-1.5 py-1.5 text-right font-mono tabular-nums">{r.otherF}</td>
                    <td className="border border-[#e2e5e2] px-2 py-1.5 text-right font-mono tabular-nums font-medium bg-[#f6faf7]">{r.totalM}</td>
                    <td className="border border-[#e2e5e2] px-2 py-1.5 text-right font-mono tabular-nums font-medium bg-[#f6faf7]">{r.totalF}</td>
                    <td className="border border-[#e2e5e2] px-2.5 py-1.5 text-right font-mono tabular-nums font-semibold bg-[#eef4f0] text-[#14532d]">{r.grandTotal}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#edf3ef] font-semibold text-[#14532d]">
                  <td className="border border-[#c9d8cd] px-2.5 py-2">{consolidated.grand.section}</td>
                  <td className="border border-[#c9d8cd] px-1.5 py-2 text-right font-mono tabular-nums">{consolidated.grand.scM}</td>
                  <td className="border border-[#c9d8cd] px-1.5 py-2 text-right font-mono tabular-nums">{consolidated.grand.scF}</td>
                  <td className="border border-[#c9d8cd] px-1.5 py-2 text-right font-mono tabular-nums">{consolidated.grand.stM}</td>
                  <td className="border border-[#c9d8cd] px-1.5 py-2 text-right font-mono tabular-nums">{consolidated.grand.stF}</td>
                  <td className="border border-[#c9d8cd] px-1.5 py-2 text-right font-mono tabular-nums">{consolidated.grand.obcM}</td>
                  <td className="border border-[#c9d8cd] px-1.5 py-2 text-right font-mono tabular-nums">{consolidated.grand.obcF}</td>
                  <td className="border border-[#c9d8cd] px-1.5 py-2 text-right font-mono tabular-nums">{consolidated.grand.otherM}</td>
                  <td className="border border-[#c9d8cd] px-1.5 py-2 text-right font-mono tabular-nums">{consolidated.grand.otherF}</td>
                  <td className="border border-[#c9d8cd] px-2 py-2 text-right font-mono tabular-nums">{consolidated.grand.totalM}</td>
                  <td className="border border-[#c9d8cd] px-2 py-2 text-right font-mono tabular-nums">{consolidated.grand.totalF}</td>
                  <td className="border border-[#c9d8cd] px-2.5 py-2 text-right font-mono tabular-nums">{consolidated.grand.grandTotal}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>

      {/* Bottom Sticky Action Bar */}
      <div
        className={`fixed bottom-0 left-0 right-0 ${
          hasSidebar ? 'lg:left-60' : ''
        } bg-white/95 backdrop-blur border-t border-[#e2e5e2] px-4 sm:px-6 py-3 z-30 no-print`}
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="hidden sm:flex items-center gap-4 text-xs text-[#535e58] font-mono tabular-nums">
            <span>
              Beneficiaries: <strong className="text-[#151b18]">{summary.totalBeneficiaries}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              OFT: <strong className="text-[#151b18]">{summary.oftCount}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              FLD: <strong className="text-[#151b18]">{summary.fldCount}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Trainings: <strong className="text-[#151b18]">{summary.trainingCount}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onPreview}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#d5dad5] bg-white text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              Preview / Print
            </button>
            {!isLocked && (
              <>
                {!publicMode && onSaveDraft && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={onSaveDraft}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#14532d] text-[#14532d] bg-white rounded-md hover:bg-[#f2f6f3] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Saving...' : 'Save Draft'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSubmitClick}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {saving ? 'Submitting...' : 'Submit Report'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      </div>

      {/* Confirmation Modal */}
      {confirmSubmit && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e2e5e2] rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-[#14532d]">
              <CheckCircle2 className="w-5 h-5" />
              <h3 className="text-base font-semibold text-[#151b18]">Submit {periodLabel} Report?</h3>
            </div>
            <p className="text-sm text-[#535e58] leading-relaxed">
              Once submitted, your report is sent to the Programme Coordinator and locked against edits unless returned for revision.
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs bg-[#f7f8f7] border border-[#e2e5e2] rounded-md p-3 font-mono tabular-nums">
              <div>Beneficiaries: <strong>{summary.totalBeneficiaries}</strong></div>
              <div>OFT / FLD: <strong>{summary.oftCount} / {summary.fldCount}</strong></div>
              <div>Trainings: <strong>{summary.trainingCount}</strong></div>
              <div>Soil Samples: <strong>{summary.soilSamplesTested}</strong></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="px-4 py-2 text-xs font-medium border border-[#d5dad5] rounded-md text-[#151b18] hover:bg-[#f4f6f4] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAndSubmit}
                className="px-4 py-2 text-xs font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] cursor-pointer"
              >
                Confirm &amp; Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
