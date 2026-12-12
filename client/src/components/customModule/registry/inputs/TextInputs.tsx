import React, { useState } from 'react';
import { Bold, Code, Eye, Heading2, Italic, Link2, List, Mail, Phone, Globe } from 'lucide-react';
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

export const ShortTextInput: React.FC<InputProps> = ({
  field,
  value,
  onChange,
  disabled,
}) => (
  <input
    type="text"
    disabled={disabled}
    value={typeof value === 'string' ? value : value == null ? '' : String(value)}
    onChange={(e) => onChange(e.target.value)}
    placeholder={field.config?.placeholder || `Enter ${field.label.toLowerCase()}...`}
    className={baseInputCls}
  />
);

export const LongTextInput: React.FC<InputProps> = ({
  field,
  value,
  onChange,
  disabled,
}) => (
  <textarea
    rows={4}
    disabled={disabled}
    value={typeof value === 'string' ? value : value == null ? '' : String(value)}
    onChange={(e) => onChange(e.target.value)}
    placeholder={field.config?.placeholder || `Enter ${field.label.toLowerCase()}...`}
    className={`${baseInputCls} resize-y min-h-[92px]`}
  />
);

export const RichTextInput: React.FC<InputProps> = ({
  field,
  value,
  onChange,
  accentColor,
  disabled,
}) => {
  const [preview, setPreview] = useState(false);
  const str = typeof value === 'string' ? value : value == null ? '' : String(value);

  const insertToken = (before: string, after = '') => {
    onChange(`${str}${str && !str.endsWith(' ') && !str.endsWith('\n') ? ' ' : ''}${before}text${after}`);
  };

  return (
    <div className="border border-[#27272A] rounded-xl overflow-hidden bg-[#111216]">
      <div className="flex items-center justify-between px-2.5 py-1.5 bg-[#15171E] border-b border-[#27272A]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={disabled}
            onClick={() => insertToken('**', '**')}
            className="p-1.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
            title="Bold"
          >
            <Bold size={13} />
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => insertToken('_', '_')}
            className="p-1.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
            title="Italic"
          >
            <Italic size={13} />
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => insertToken('\n## ', '')}
            className="p-1.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
            title="Heading"
          >
            <Heading2 size={13} />
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => insertToken('\n- ', '')}
            className="p-1.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
            title="Bullet List"
          >
            <List size={13} />
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => insertToken('`', '`')}
            className="p-1.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
            title="Inline Code"
          >
            <Code size={13} />
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => insertToken('[', '](https://)')}
            className="p-1.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
            title="Link"
          >
            <Link2 size={13} />
          </button>
        </div>
        <button
          type="button"
          onClick={() => setPreview((p) => !p)}
          className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors"
          style={
            preview
              ? { backgroundColor: `${accentColor}22`, color: accentColor }
              : { color: '#A1A1AA' }
          }
        >
          <Eye size={12} />
          <span>{preview ? 'Edit' : 'Preview'}</span>
        </button>
      </div>

      {preview ? (
        <div className="p-3.5 min-h-[120px] text-xs text-zinc-200 whitespace-pre-wrap leading-relaxed">
          {str || <span className="text-zinc-500 italic">Nothing to preview yet...</span>}
        </div>
      ) : (
        <textarea
          rows={5}
          disabled={disabled}
          value={str}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.config?.placeholder || 'Write formatted notes or specifications...'}
          className="w-full p-3.5 bg-transparent text-xs sm:text-[13px] text-[#F4F4F5] placeholder-[#71717A] outline-none resize-y min-h-[120px]"
        />
      )}
    </div>
  );
};

export const EmailInput: React.FC<InputProps> = ({ field, value, onChange, disabled }) => (
  <div className="relative">
    <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
    <input
      type="email"
      disabled={disabled}
      value={typeof value === 'string' ? value : ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.config?.placeholder || 'name@company.com'}
      className={`${baseInputCls} pl-9`}
    />
  </div>
);

export const UrlInput: React.FC<InputProps> = ({ field, value, onChange, disabled }) => (
  <div className="relative">
    <Globe size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
    <input
      type="url"
      disabled={disabled}
      value={typeof value === 'string' ? value : ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.config?.placeholder || 'https://example.com'}
      className={`${baseInputCls} pl-9`}
    />
  </div>
);

export const PhoneInput: React.FC<InputProps> = ({ field, value, onChange, disabled }) => (
  <div className="relative">
    <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
    <input
      type="tel"
      disabled={disabled}
      value={typeof value === 'string' ? value : ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.config?.placeholder || '+1 (555) 123-4567'}
      className={`${baseInputCls} pl-9`}
    />
  </div>
);
