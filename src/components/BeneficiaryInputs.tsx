import React from 'react';
import { Beneficiaries } from '../types/mpr';
import { calcBeneficiaryTotals, toNonNegInt } from '../lib/mprHelpers';

interface BeneficiaryInputsProps {
  value: Beneficiaries;
  onChange: (next: Beneficiaries) => void;
  disabled?: boolean;
  compact?: boolean;
}

const FIELDS: Array<{ key: keyof Beneficiaries; group: string; sex: 'M' | 'F' }> = [
  { key: 'scM', group: 'SC', sex: 'M' },
  { key: 'scF', group: 'SC', sex: 'F' },
  { key: 'stM', group: 'ST', sex: 'M' },
  { key: 'stF', group: 'ST', sex: 'F' },
  { key: 'obcM', group: 'OBC', sex: 'M' },
  { key: 'obcF', group: 'OBC', sex: 'F' },
  { key: 'otherM', group: 'Other', sex: 'M' },
  { key: 'otherF', group: 'Other', sex: 'F' },
];

export const BeneficiaryInputs: React.FC<BeneficiaryInputsProps> = ({
  value,
  onChange,
  disabled = false,
  compact = false,
}) => {
  const totals = calcBeneficiaryTotals(value);

  const handleChange = (key: keyof Beneficiaries, raw: string) => {
    const cleaned = raw === '' ? 0 : toNonNegInt(raw);
    onChange({ ...value, [key]: cleaned });
  };

  return (
    <div className={compact ? 'overflow-x-auto' : ''}>
      <div className="grid grid-cols-5 gap-2 min-w-[340px]">
        {(['SC', 'ST', 'OBC', 'Other'] as const).map((group) => (
          <div key={group} className="border border-[#e2e5e2] rounded-md p-1.5 bg-[#fafbfa]">
            <div className="text-[11px] font-medium text-[#535e58] text-center mb-1">
              {group}
            </div>
            <div className="grid grid-cols-2 gap-1">
              {FIELDS.filter((f) => f.group === group).map((f) => (
                <label key={f.key} className="flex flex-col items-center">
                  <span className="text-[10px] text-[#6b756f] mb-0.5">{f.sex}</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    disabled={disabled}
                    value={value[f.key] === 0 ? '' : value[f.key]}
                    placeholder="0"
                    onChange={(e) => handleChange(f.key, e.target.value)}
                    className="w-full h-8 px-1 text-center text-xs font-mono tabular-nums bg-white border border-[#d5dad5] rounded focus:outline-none focus:border-[#14532d] disabled:bg-[#f0f2f0] disabled:text-[#6b756f]"
                  />
                </label>
              ))}
            </div>
          </div>
        ))}

        <div className="border border-[#c9d8cd] rounded-md p-1.5 bg-[#f2f6f3]">
          <div className="text-[11px] font-semibold text-[#14532d] text-center mb-1">
            Total ({totals.grandTotal})
          </div>
          <div className="grid grid-cols-2 gap-1">
            <div className="flex flex-col items-center">
              <span className="text-[10px] text-[#3f624c] mb-0.5">M</span>
              <div className="w-full h-8 flex items-center justify-center text-xs font-mono font-semibold tabular-nums text-[#14532d] bg-white/80 border border-[#d4e0d7] rounded">
                {totals.totalM}
              </div>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[10px] text-[#3f624c] mb-0.5">F</span>
              <div className="w-full h-8 flex items-center justify-center text-xs font-mono font-semibold tabular-nums text-[#14532d] bg-white/80 border border-[#d4e0d7] rounded">
                {totals.totalF}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
