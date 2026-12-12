import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Clock, Copy, Eye, EyeOff, KeyRound, Palette, Plus, Tag, X } from 'lucide-react';
import { ThemeColorPicker } from '../../../settings/ThemeColorPicker';
import type { CustomFieldSchema } from '../../../../types/customModule';

interface InputProps {
  field: CustomFieldSchema;
  value: unknown;
  onChange: (val: unknown) => void;
  accentColor: string;
  disabled?: boolean;
}

const baseInputCls =
  'w-full px-3.5 py-2 bg-[#111216] border border-[#27272A] rounded-lg text-xs sm:text-[13px] text-[#F4F4F5] placeholder-[#71717A] outline-none transition-colors focus:border-zinc-500';

export const ToggleSwitchInput: React.FC<InputProps> = ({
  field,
  value,
  onChange,
  accentColor,
  disabled,
}) => {
  const checked = Boolean(value);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`w-full min-h-[40px] flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg border bg-[#111216] transition-colors ${
        disabled ? 'opacity-50 cursor-not-allowed border-[#27272A]' : 'border-[#27272A] hover:border-zinc-600 cursor-pointer'
      }`}
    >
      <span className="text-xs text-zinc-200 truncate">
        {field.config?.placeholder || (checked ? 'Enabled' : 'Disabled')}
      </span>
      <div
        className="w-10 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0"
        style={{
          backgroundColor: checked ? accentColor : '#27272A',
          justifyContent: checked ? 'flex-end' : 'flex-start',
        }}
      >
        <motion.div
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
          className="w-4 h-4 rounded-full bg-white shadow"
        />
      </div>
    </button>
  );
};

const QUICK_SWATCHES = [
  '#8B5CF6',
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#EC4899',
  '#06B6D4',
  '#FFFFFF',
];

export const ColorPickerInput: React.FC<InputProps> = ({
  field,
  value,
  onChange,
  disabled,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const hex = typeof value === 'string' && value.trim() ? value.trim() : '';
  const activeColor = /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : '#8B5CF6';

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => !disabled && setPickerOpen(true)}
          className="h-10 px-3 rounded-lg border border-[#27272A] hover:border-zinc-500 bg-[#111216] flex items-center gap-2 cursor-pointer shrink-0 transition-colors disabled:opacity-50"
          title="Open custom color picker"
        >
          <span
            className="w-4 h-4 rounded-full border border-white/25 shrink-0"
            style={{ backgroundColor: activeColor }}
          />
          <Palette size={13} className="text-zinc-400" />
        </button>
        <input
          type="text"
          disabled={disabled}
          value={hex}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.config?.placeholder || '#8B5CF6'}
          className={`${baseInputCls} font-mono uppercase`}
        />
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        {QUICK_SWATCHES.map((swatch) => (
          <button
            key={swatch}
            type="button"
            disabled={disabled}
            onClick={() => onChange(swatch)}
            className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
              hex.toUpperCase() === swatch ? 'scale-110 ring-2 ring-white/80' : 'border-white/20 hover:scale-105'
            }`}
            style={{ backgroundColor: swatch }}
            title={swatch}
          />
        ))}
      </div>

      {pickerOpen && (
        <div
          className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
          onClick={() => setPickerOpen(false)}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm">
            <ThemeColorPicker
              initialHex={activeColor}
              initialName={field.label}
              onConfirm={({ hex: chosenHex }) => {
                onChange(chosenHex.toUpperCase());
                setPickerOpen(false);
              }}
              onCancel={() => setPickerOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export const SliderInput: React.FC<InputProps> = ({
  field,
  value,
  onChange,
  accentColor,
  disabled,
}) => {
  const min = typeof field.config?.min === 'number' ? field.config.min : 0;
  const max = typeof field.config?.max === 'number' ? field.config.max : 100;
  const step = typeof field.config?.step === 'number' && field.config.step > 0 ? field.config.step : 1;
  const current =
    typeof value === 'number' && Number.isFinite(value)
      ? value
      : value !== undefined && value !== null && value !== '' && Number.isFinite(Number(value))
      ? Number(value)
      : min;

  return (
    <div className="p-3 rounded-xl bg-[#111216] border border-[#27272A] space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-zinc-400 font-mono text-[10px]">
          {min} {field.config?.unitLabel || ''}
        </span>
        <span
          className="px-2 py-0.5 rounded-md font-mono text-xs font-semibold"
          style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
        >
          {current} {field.config?.unitLabel || ''}
        </span>
        <span className="text-zinc-400 font-mono text-[10px]">
          {max} {field.config?.unitLabel || ''}
        </span>
      </div>
      <input
        type="range"
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        value={current}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-[#27272A]"
        style={{ accentColor }}
      />
    </div>
  );
};

export const TagsInput: React.FC<InputProps> = ({
  field,
  value,
  onChange,
  accentColor,
  disabled,
}) => {
  const [draft, setDraft] = useState('');
  const tags: string[] = Array.isArray(value) ? value.map(String) : [];

  const addTag = (raw: string) => {
    const clean = raw.trim().replace(/,+$/, '').trim();
    if (!clean || tags.includes(clean)) {
      setDraft('');
      return;
    }
    onChange([...tags, clean]);
    setDraft('');
  };

  return (
    <div className="p-2 rounded-lg bg-[#111216] border border-[#27272A] focus-within:border-zinc-500 space-y-2">
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <span
              key={t}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border"
              style={{
                backgroundColor: `${accentColor}1E`,
                borderColor: `${accentColor}45`,
                color: '#F4F4F5',
              }}
            >
              <Tag size={10} style={{ color: accentColor }} />
              <span>{t}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => onChange(tags.filter((x) => x !== t))}
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X size={10} />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          disabled={disabled}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              addTag(draft);
            } else if (e.key === 'Backspace' && !draft && tags.length > 0) {
              onChange(tags.slice(0, -1));
            }
          }}
          placeholder={field.config?.placeholder || 'Type a tag and press Enter...'}
          className="flex-1 bg-transparent px-1.5 py-1 text-xs text-white placeholder-zinc-500 outline-none"
        />
        {draft.trim() && (
          <button
            type="button"
            onClick={() => addTag(draft)}
            className="p-1 rounded bg-white/10 hover:bg-white/15 text-white cursor-pointer"
          >
            <Plus size={12} />
          </button>
        )}
      </div>
    </div>
  );
};

export const TimeInput: React.FC<InputProps> = ({ value, onChange, disabled }) => (
  <div className="relative">
    <Clock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
    <input
      type="time"
      disabled={disabled}
      value={typeof value === 'string' ? value : ''}
      onChange={(e) => onChange(e.target.value || null)}
      className={`${baseInputCls} pl-9`}
    />
  </div>
);

export const SecretInput: React.FC<InputProps> = ({ field, value, onChange, disabled }) => {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const str = typeof value === 'string' ? value : '';

  const handleCopy = () => {
    if (!str) return;
    navigator.clipboard.writeText(str);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="relative flex items-center">
      <KeyRound size={14} className="absolute left-3 text-zinc-500 pointer-events-none" />
      <input
        type={revealed ? 'text' : 'password'}
        disabled={disabled}
        value={str}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.config?.placeholder || 'Enter secret / API key...'}
        className={`${baseInputCls} pl-9 pr-16 font-mono`}
      />
      <div className="absolute right-2 flex items-center gap-1">
        <button
          type="button"
          onClick={() => setRevealed((r) => !r)}
          className="p-1 rounded text-zinc-400 hover:text-white cursor-pointer"
          title={revealed ? 'Hide value' : 'Reveal value'}
        >
          {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
        </button>
        {str && (
          <button
            type="button"
            onClick={handleCopy}
            className="p-1 rounded text-zinc-400 hover:text-white cursor-pointer"
            title="Copy secret"
          >
            {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
          </button>
        )}
      </div>
    </div>
  );
};
