import React from 'react';
import { Clock, Star } from 'lucide-react';
import type { CurrencyValue, CustomFieldSchema } from '../../../../types/customModule';

interface InputProps {
  field: CustomFieldSchema;
  value: unknown;
  onChange: (val: unknown) => void;
  accentColor: string;
  disabled?: boolean;
}

const baseInputCls =
  'w-full px-3.5 py-2 bg-[#111216] border border-[#27272A] rounded-lg text-xs sm:text-[13px] text-[#F4F4F5] placeholder-[#71717A] outline-none transition-colors focus:border-zinc-500';

export const NumberInput: React.FC<InputProps> = ({ field, value, onChange, disabled }) => (
  <input
    type="number"
    disabled={disabled}
    step={field.config?.step ?? 'any'}
    min={field.config?.min}
    max={field.config?.max}
    value={value === undefined || value === null ? '' : String(value)}
    onChange={(e) => {
      const raw = e.target.value;
      onChange(raw === '' ? null : Number(raw));
    }}
    placeholder={field.config?.placeholder || '0'}
    className={baseInputCls}
  />
);

export const CurrencyInput: React.FC<InputProps> = ({ field, value, onChange, disabled }) => {
  const defaultCurrency = field.config?.currencyCode || 'USD';
  const obj: CurrencyValue =
    typeof value === 'object' && value !== null
      ? (value as CurrencyValue)
      : { amount: value === undefined || value === null ? '' : Number(value), currency: defaultCurrency };

  return (
    <div className="flex items-center gap-2">
      <div className="px-3 py-2 bg-[#171920] border border-[#27272A] rounded-lg text-xs font-mono text-zinc-300 shrink-0">
        {obj.currency || defaultCurrency}
      </div>
      <input
        type="number"
        disabled={disabled}
        step={field.config?.step ?? 0.01}
        min={field.config?.min}
        max={field.config?.max}
        value={obj.amount === undefined || obj.amount === null ? '' : String(obj.amount)}
        onChange={(e) => {
          const raw = e.target.value;
          onChange(
            raw === ''
              ? null
              : { amount: Number(raw), currency: obj.currency || defaultCurrency }
          );
        }}
        placeholder={field.config?.placeholder || '0.00'}
        className={baseInputCls}
      />
    </div>
  );
};

export const PercentageInput: React.FC<InputProps> = ({
  field,
  value,
  onChange,
  accentColor,
  disabled,
}) => {
  const num = typeof value === 'number' ? value : value === '' || value == null ? 0 : Number(value);
  const hasVal = value !== undefined && value !== null && value !== '';

  return (
    <div className="space-y-2">
      <div className="relative flex items-center">
        <input
          type="number"
          disabled={disabled}
          min={0}
          max={100}
          step={field.config?.step ?? 1}
          value={hasVal ? String(num) : ''}
          onChange={(e) => {
            const raw = e.target.value;
            onChange(raw === '' ? null : Math.min(100, Math.max(0, Number(raw))));
          }}
          placeholder="0"
          className={`${baseInputCls} pr-9`}
        />
        <span className="absolute right-3 text-xs font-mono text-zinc-400">%</span>
      </div>
      <input
        type="range"
        disabled={disabled}
        min={0}
        max={100}
        value={hasVal && Number.isFinite(num) ? num : 0}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-[#27272A]"
        style={{ accentColor }}
      />
    </div>
  );
};

export const RatingInput: React.FC<InputProps> = ({
  field,
  value,
  onChange,
  accentColor,
  disabled,
}) => {
  const max = field.config?.ratingMax || 5;
  const current = typeof value === 'number' ? value : Number(value) || 0;

  return (
    <div className="flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 bg-[#111216] border border-[#27272A] rounded-lg">
      {Array.from({ length: max }).map((_, idx) => {
        const score = idx + 1;
        const active = score <= current;
        return (
          <button
            key={score}
            type="button"
            disabled={disabled}
            onClick={() => onChange(current === score ? 0 : score)}
            className="p-1 rounded hover:bg-white/[0.06] transition-transform active:scale-90 cursor-pointer"
            title={`${score} of ${max}`}
          >
            <Star
              size={18}
              fill={active ? accentColor : 'transparent'}
              style={{ color: active ? accentColor : '#52525B' }}
            />
          </button>
        );
      })}
      <span className="ml-auto text-xs font-mono text-zinc-400">
        {current > 0 ? `${current}/${max}` : 'Unrated'}
      </span>
    </div>
  );
};

export const DurationInput: React.FC<InputProps> = ({ field, value, onChange, disabled }) => {
  const unit = field.config?.durationUnit || 'hours';
  return (
    <div className="flex items-center gap-2">
      <div className="relative flex-1">
        <Clock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
        <input
          type="number"
          disabled={disabled}
          min={0}
          step={field.config?.step ?? 0.5}
          value={value === undefined || value === null ? '' : String(value)}
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
          placeholder="0"
          className={`${baseInputCls} pl-9`}
        />
      </div>
      <div className="px-3 py-2 bg-[#171920] border border-[#27272A] rounded-lg text-xs font-mono text-zinc-400 capitalize shrink-0">
        {unit}
      </div>
    </div>
  );
};
