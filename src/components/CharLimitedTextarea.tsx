import React from 'react';

interface CharLimitedTextareaProps {
  label: string;
  value: string;
  maxLength: number;
  onChange: (next: string) => void;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
}

export const CharLimitedTextarea: React.FC<CharLimitedTextareaProps> = ({
  label,
  value,
  maxLength,
  onChange,
  placeholder,
  rows = 3,
  disabled = false,
}) => {
  const remaining = maxLength - value.length;
  const isNear = remaining <= Math.floor(maxLength * 0.1);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-[#3b443f]">{label}</label>
        <span
          className={`text-[11px] font-mono tabular-nums ${
            isNear ? 'text-[#b45309] font-medium' : 'text-[#6b756f]'
          }`}
        >
          {value.length} / {maxLength}
        </span>
      </div>
      <textarea
        value={value}
        maxLength={maxLength}
        rows={rows}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.slice(0, maxLength))}
        className="w-full px-3 py-2 text-sm bg-white border border-[#d5dad5] rounded-md text-[#151b18] placeholder:text-[#8b948e] focus:outline-none focus:border-[#14532d] disabled:bg-[#f0f2f0] disabled:text-[#6b756f] resize-y"
      />
    </div>
  );
};
