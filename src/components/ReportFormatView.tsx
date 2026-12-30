import React from 'react';
import { Printer, FileDown, ArrowRight } from 'lucide-react';
import {
  CROP_CATEGORIES,
  SECTION_10_DETAILS,
  SECTION_15_ITEMS,
  SECTION_8_ACTIVITIES,
  SECTION_9_PARTICULARS,
} from '../types/mpr';

interface ReportFormatViewProps {
  onStartSubmit: () => void;
}

const BenHeaderRow: React.FC = () => (
  <tr className="bg-[#f4f6f4] text-[10px] font-medium text-[#3b443f]">
    <th className="border border-[#cfd5cf] px-1 py-1">SC M</th>
    <th className="border border-[#cfd5cf] px-1 py-1">SC F</th>
    <th className="border border-[#cfd5cf] px-1 py-1">ST M</th>
    <th className="border border-[#cfd5cf] px-1 py-1">ST F</th>
    <th className="border border-[#cfd5cf] px-1 py-1">OBC M</th>
    <th className="border border-[#cfd5cf] px-1 py-1">OBC F</th>
    <th className="border border-[#cfd5cf] px-1 py-1">Other M</th>
    <th className="border border-[#cfd5cf] px-1 py-1">Other F</th>
    <th className="border border-[#cfd5cf] px-1 py-1 font-semibold bg-[#eaf0ec]">Tot M</th>
    <th className="border border-[#cfd5cf] px-1 py-1 font-semibold bg-[#eaf0ec]">Tot F</th>
  </tr>
);

const BlankBenCells: React.FC = () => (
  <>
    {Array.from({ length: 10 }).map((_, i) => (
      <td key={i} className="border border-[#cfd5cf] px-1 py-2.5 text-center text-[10px] text-[#9aa39e]">
        &nbsp;
      </td>
    ))}
  </>
);

export const ReportFormatView: React.FC<ReportFormatViewProps> = ({ onStartSubmit }) => {
  return (
    <div className="space-y-6 pb-12">
      {/* Action Bar */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e2e5e2]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#151b18]">
            Official Monthly Progress Report Format
          </h1>
          <p className="text-xs text-[#535e58] mt-0.5">
            Reference template displaying all 17 sections required by KVK Pulwama
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/assets/aistudio/Format_for_Monthly_Progress_Report_for_the_Month_06c6340f.pdf"
            download="KVK_Pulwama_MPR_Format.pdf"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#d5dad5] text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            Original PDF
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#d5dad5] text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Format
          </button>
          <button
            type="button"
            onClick={onStartSubmit}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] whitespace-nowrap cursor-pointer"
          >
            Fill &amp; Submit Online
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Simple Printable Format Sheet */}
      <div className="bg-white border border-[#e2e5e2] rounded-lg p-6 sm:p-8 space-y-6 text-xs print-sheet">
        <div className="text-center border-b border-[#cfd5cf] pb-4 space-y-1.5">
          <h2 className="text-base font-bold text-[#151b18]">
            KVK Pulwama — Format for Monthly Progress Report
          </h2>
          <p className="text-xs text-[#535e58]">
            Month / Year: ___________________ &nbsp;&nbsp; Scientist Name: ___________________ &nbsp;&nbsp; Domain / Discipline: ___________________ &nbsp;&nbsp; Date: ____________
          </p>
        </div>

        {/* 1. OFT */}
        <section className="space-y-1.5">
          <h3 className="font-semibold text-[#151b18]">1. Details of On Farm Trials (OFT)</h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[820px]">
              <thead className="bg-[#f4f6f4]">
                <tr>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">S.No</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Title of OFT</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Crop (Variety)</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1">Exec / Comp Date</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1">Area (ha)</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Venue</th>
                  <th colSpan={10} className="border border-[#cfd5cf] px-2 py-1">No. of Beneficiaries / Farmers Benefitted</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Objectives (≤400 chars)</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">About Event (≤1000 chars)</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Beneficiary Name</th>
                </tr>
                <BenHeaderRow />
              </thead>
              <tbody>
                <tr>
                  <td className="border border-[#cfd5cf] px-2 py-3 text-center">1</td>
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                  <BlankBenCells />
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. FLD */}
        <section className="space-y-1.5">
          <h3 className="font-semibold text-[#151b18]">2. Details of Frontline Demonstrations (FLDs)</h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[820px]">
              <thead className="bg-[#f4f6f4]">
                <tr>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1">S.No</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Title of FLD</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1">No. of FLD</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1">Exec / Comp Date</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1">Area (ha)</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Venue</th>
                  <th colSpan={10} className="border border-[#cfd5cf] px-2 py-1">Beneficiaries</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Objectives (≤400)</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">About Event (≤1000)</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Beneficiary Name</th>
                </tr>
                <BenHeaderRow />
              </thead>
              <tbody>
                <tr>
                  <td className="border border-[#cfd5cf] px-2 py-3 text-center">1</td>
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                  <BlankBenCells />
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 3, 4, 5, 6, 7 */}
        <div className="grid grid-cols-1 gap-5">
          {[
            {
              title: '3. Field Days / Kissan Gosthi organized under FLDs',
              rows: ['Field Day', 'Kissan Gosthi'],
              extra: 'No. of Activity · Venue · Date of Visit · Objectives (≤400) · About Event (≤1000) · Beneficiary Name',
            },
            {
              title: '4. Diagnostic Services During the Reported Month',
              rows: ["Scientist's Visit to Farmers' Fields", "Farmers' Visit to KVK"],
              extra: 'Venue · Date of Visit · Objectives (≤400) · About Event (≤1000) · Beneficiary Name',
            },
            {
              title: '5. Trainings Conducted During the Reported Month',
              rows: ['PF/FW', 'RY (Rural Youth)', 'Extension Personnel'],
              extra: 'Title of Training · Date · Venue · Objectives (≤400) · About Event (≤1000) · Beneficiary Name',
            },
            {
              title: '6. Skill Development Programme (16 Hrs. & Less Than 200 Hrs.)',
              rows: ['Training Title · Date · Venue · No. of Days'],
              extra: 'Beneficiaries (SC/ST/OBC/Other M/F + Total) · Objectives (≤400) · About Event (≤1000) · Beneficiary Name',
            },
            {
              title: '7. Skill Development Programme (200 Hrs. & Above)',
              rows: ['Training Title · Date · Venue · No. of Days'],
              extra: 'Beneficiaries (SC/ST/OBC/Other M/F + Total) · Objectives (≤400) · About Event (≤1000) · Beneficiary Name',
            },
          ].map((sec) => (
            <section key={sec.title} className="space-y-1">
              <h3 className="font-semibold text-[#151b18]">{sec.title}</h3>
              <p className="text-[11px] text-[#535e58]">
                Categories: {sec.rows.join(' / ')} — Columns: {sec.extra}
              </p>
            </section>
          ))}
        </div>

        {/* 8. Other Extension Activities */}
        <section className="space-y-1.5">
          <h3 className="font-semibold text-[#151b18]">8. Other Extension Activities (All 27 Listed Categories)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1 text-[11px] text-[#3b443f] border border-[#ecefec] rounded p-3 bg-[#fafbfa]">
            {SECTION_8_ACTIVITIES.map((act, i) => (
              <div key={act}>
                <span className="font-mono text-[#6b756f] mr-1.5">{String(i + 1).padStart(2, '0')}.</span>
                {act}
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#535e58]">
            Columns: No. · Venue · Beneficiaries (SC/ST/OBC/Other M/F + Total) · Extension Personnel (M/F) · Objectives (≤400) · About Event (≤1000) · Beneficiary Name
          </p>
        </section>

        {/* 9, 10, 11, 12, 13, 14 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="space-y-1">
            <h3 className="font-semibold text-[#151b18]">9. Other Activities</h3>
            <ul className="list-disc pl-4 text-[11px] text-[#3b443f] space-y-0.5">
              {SECTION_9_PARTICULARS.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
          <section className="space-y-1">
            <h3 className="font-semibold text-[#151b18]">10. Details of Samples Analyzed (Soil Water Lab)</h3>
            <ul className="list-disc pl-4 text-[11px] text-[#3b443f] space-y-0.5">
              {SECTION_10_DETAILS.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
          <section className="space-y-1">
            <h3 className="font-semibold text-[#151b18]">11. Message Sent Through Mobiles / m-Kisan Portal</h3>
            <p className="text-[11px] text-[#3b443f]">
              Farmer Covered · Advisories Issued · MSG Content · Voice Message · Type (Crop, Livestock, Weather, Marketing, Awareness, Other Enterprises, Any Other)
            </p>
          </section>
          <section className="space-y-1">
            <h3 className="font-semibold text-[#151b18]">12–14. Seeds, Saplings &amp; Livestock Strains</h3>
            <p className="text-[11px] text-[#3b443f]">
              Crop categories: {CROP_CATEGORIES.join(', ')} (Seed in quintals, Saplings in numbers, Livestock/Fingerlings in lakh) + Beneficiaries M/F matrix
            </p>
          </section>
        </div>

        {/* 15. Soil Health */}
        <section className="space-y-1.5">
          <h3 className="font-semibold text-[#151b18]">15. Details of Programmes Conducted in Soil Health</h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[680px]">
              <thead className="bg-[#f4f6f4]">
                <tr>
                  <th className="border border-[#cfd5cf] px-2 py-1 text-left w-14">S.No</th>
                  <th className="border border-[#cfd5cf] px-2 py-1 text-left">Activity / Action Plan</th>
                  <th className="border border-[#cfd5cf] px-2 py-1">No. of Programs</th>
                  <th className="border border-[#cfd5cf] px-2 py-1">Participants</th>
                  <th className="border border-[#cfd5cf] px-2 py-1 text-left">Thematic Area</th>
                  <th className="border border-[#cfd5cf] px-2 py-1 text-left">Venue / Date</th>
                </tr>
              </thead>
              <tbody>
                {SECTION_15_ITEMS.map((item) => (
                  <tr key={item.code} className={item.isGroupHeader ? 'bg-[#fafbfa] font-semibold' : ''}>
                    <td className="border border-[#cfd5cf] px-2 py-1 font-mono">{item.code}</td>
                    <td className="border border-[#cfd5cf] px-2 py-1">{item.activity}</td>
                    <td className="border border-[#cfd5cf] px-2 py-1" />
                    <td className="border border-[#cfd5cf] px-2 py-1" />
                    <td className="border border-[#cfd5cf] px-2 py-1" />
                    <td className="border border-[#cfd5cf] px-2 py-1" />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 16. Others */}
        <section className="space-y-1.5">
          <h3 className="font-semibold text-[#151b18]">16. Others</h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[820px]">
              <thead className="bg-[#f4f6f4]">
                <tr>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left w-14">S.No</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Title / Particulars</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1">Date</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Venue</th>
                  <th colSpan={10} className="border border-[#cfd5cf] px-2 py-1">No. of Participants / Beneficiaries</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Details (≤1000 chars)</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Remarks (≤400 chars)</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Beneficiary Name</th>
                </tr>
                <BenHeaderRow />
              </thead>
              <tbody>
                <tr>
                  <td className="border border-[#cfd5cf] px-2 py-3 text-center">1</td>
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                  <BlankBenCells />
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                  <td className="border border-[#cfd5cf]" />
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 17. Consolidated Total */}
        <section className="space-y-1.5">
          <h3 className="font-semibold text-[#151b18]">17. Consolidated Total (Male, Female &amp; Total)</h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[680px]">
              <thead className="bg-[#f4f6f4]">
                <tr>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 text-left">Particulars</th>
                  <th colSpan={8} className="border border-[#cfd5cf] px-2 py-1">Category-wise Breakdown (SC / ST / OBC / Other)</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 bg-[#eaf0ec]">Total Male</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 bg-[#eaf0ec]">Total Female</th>
                  <th rowSpan={2} className="border border-[#cfd5cf] px-2 py-1 bg-[#dce7df] font-semibold">Total (M + F)</th>
                </tr>
                <tr className="text-[10px] font-medium text-[#3b443f]">
                  <th className="border border-[#cfd5cf] px-1 py-1">SC M</th>
                  <th className="border border-[#cfd5cf] px-1 py-1">SC F</th>
                  <th className="border border-[#cfd5cf] px-1 py-1">ST M</th>
                  <th className="border border-[#cfd5cf] px-1 py-1">ST F</th>
                  <th className="border border-[#cfd5cf] px-1 py-1">OBC M</th>
                  <th className="border border-[#cfd5cf] px-1 py-1">OBC F</th>
                  <th className="border border-[#cfd5cf] px-1 py-1">Other M</th>
                  <th className="border border-[#cfd5cf] px-1 py-1">Other F</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-[#cfd5cf] px-2 py-3 font-semibold">Consolidated Grand Total (Sections 1–16)</td>
                  {Array.from({ length: 11 }).map((_, i) => (
                    <td key={i} className="border border-[#cfd5cf] px-1 py-3" />
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
