import React from 'react';
import { CustomDatePicker } from '../../../settings/CustomDatePicker';
import type { CustomFieldSchema, DateRangeValue } from '../../../../types/customModule';

interface InputProps {
  field: CustomFieldSchema;
  value: unknown;
  onChange: (val: unknown) => void;
  disabled?: boolean;
}

export const DateInput: React.FC<InputProps> = ({ field, value, onChange }) => {
  const dateStr = typeof value === 'string' ? value.slice(0, 10) : '';
  return (
    <CustomDatePicker
      value={dateStr}
      onChange={(next) => onChange(next || null)}
      placeholder={field.config?.placeholder || 'Select date...'}
      className="w-full"
    />
  );
};

export const DateTimeInput: React.FC<InputProps> = ({ field, value, onChange, disabled }) => {
  const raw = typeof value === 'string' ? value : '';
  const [datePart, timePartRaw] = raw.includes('T') ? raw.split('T') : [raw.slice(0, 10), ''];
  const timePart = (timePartRaw || '').slice(0, 5);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <CustomDatePicker
        value={datePart || ''}
        onChange={(nextDate) => {
          if (!nextDate) {
            onChange(null);
            return;
          }
          onChange(`${nextDate}T${timePart || '09:00'}`);
        }}
        placeholder={field.config?.placeholder || 'Select date...'}
      />
      <input
        type="time"
        disabled={disabled}
        value={timePart}
        onChange={(e) => {
          const nextTime = e.target.value;
          const baseDate = datePart || new Date().toISOString().slice(0, 10);
          onChange(nextTime ? `${baseDate}T${nextTime}` : datePart || null);
        }}
        className="w-full px-3.5 py-2 bg-[#111216] border border-[#27272A] rounded-lg text-xs sm:text-[13px] text-[#F4F4F5] outline-none focus:border-zinc-500"
      />
    </div>
  );
};

export const DateRangeInput: React.FC<InputProps> = ({ value, onChange }) => {
  const range: DateRangeValue =
    typeof value === 'object' && value !== null ? (value as DateRangeValue) : {};

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <CustomDatePicker
        value={range.start || ''}
        onChange={(start) => onChange({ ...range, start: start || undefined })}
        placeholder="Start date"
      />
      <CustomDatePicker
        value={range.end || ''}
        onChange={(end) => onChange({ ...range, end: end || undefined })}
        placeholder="End date"
      />
    </div>
  );
};
