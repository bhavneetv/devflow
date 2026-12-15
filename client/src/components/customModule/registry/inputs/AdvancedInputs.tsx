import React, { useState } from 'react';
import { Check, Code2, Copy, Plus, Trash2 } from 'lucide-react';
import { CustomCheckbox } from '../../../common/CustomCheckbox';
import type { CustomFieldSchema, RepeaterColumnSchema } from '../../../../types/customModule';

interface AdvancedInputProps {
  field: CustomFieldSchema;
  value: unknown;
  onChange: (val: unknown) => void;
  accentColor: string;
  disabled?: boolean;
}

export const TableRepeaterInput: React.FC<AdvancedInputProps> = ({
  field,
  value,
  onChange,
  accentColor,
  disabled,
}) => {
  const columns: RepeaterColumnSchema[] =
    field.config?.repeaterColumns && field.config.repeaterColumns.length > 0
      ? field.config.repeaterColumns
      : [
          { key: 'item', label: 'Item', type: 'short_text' },
          { key: 'qty', label: 'Qty', type: 'number' },
        ];

  const rows: Array<Record<string, unknown>> = Array.isArray(value) ? value : [];

  const addRow = () => {
    const blank: Record<string, unknown> = {};
    for (const col of columns) {
      blank[col.key] = col.type === 'checkbox' ? false : '';
    }
    onChange([...rows, blank]);
  };

  const updateCell = (rowIdx: number, colKey: string, nextVal: unknown) => {
    const copy = rows.map((r, i) => (i === rowIdx ? { ...r, [colKey]: nextVal } : r));
    onChange(copy);
  };

  const removeRow = (rowIdx: number) => {
    onChange(rows.filter((_, i) => i !== rowIdx));
  };

  return (
    <div className="rounded-xl border border-[#27272A] bg-[#0E0F14] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#15171E] border-b border-[#27272A] text-zinc-400">
            <tr>
              <th className="px-2.5 py-2 w-8 font-mono text-[10px]">#</th>
              {columns.map((col) => (
                <th key={col.key} className="px-2.5 py-2 font-medium whitespace-nowrap">
                  {col.label}
                  {col.required && <span className="text-red-400 ml-0.5">*</span>}
                </th>
              ))}
              {!disabled && <th className="px-2 py-2 w-9" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05]">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (disabled ? 1 : 2)}
                  className="px-3 py-4 text-center text-zinc-500"
                >
                  No rows yet. Click "Add Row" below.
                </td>
              </tr>
            ) : (
              rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-white/[0.02]">
                  <td className="px-2.5 py-1.5 font-mono text-[10px] text-zinc-500">
                    {rIdx + 1}
                  </td>
                  {columns.map((col) => {
                    const cell = row[col.key];
                    return (
                      <td key={col.key} className="px-2 py-1.5 min-w-[110px]">
                        {col.type === 'checkbox' ? (
                          <CustomCheckbox
                            checked={Boolean(cell)}
                            onChange={(v) => updateCell(rIdx, col.key, v)}
                            accentColor={accentColor}
                            disabled={disabled}
                            size="sm"
                          />
                        ) : col.type === 'dropdown' ? (
                          <select
                            disabled={disabled}
                            value={cell == null ? '' : String(cell)}
                            onChange={(e) => updateCell(rIdx, col.key, e.target.value)}
                            className="w-full px-2 py-1 rounded bg-[#14161D] border border-[#27272A] text-xs text-zinc-200 outline-none"
                          >
                            <option value="">Select...</option>
                            {(col.options || []).map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : col.type === 'date' ? (
                          <input
                            type="date"
                            disabled={disabled}
                            value={cell ? String(cell).slice(0, 10) : ''}
                            onChange={(e) => updateCell(rIdx, col.key, e.target.value)}
                            className="w-full px-2 py-1 rounded bg-[#14161D] border border-[#27272A] text-xs text-zinc-200 outline-none"
                          />
                        ) : col.type === 'number' || col.type === 'currency' ? (
                          <input
                            type="number"
                            step="any"
                            disabled={disabled}
                            value={cell === undefined || cell === null ? '' : String(cell)}
                            onChange={(e) =>
                              updateCell(
                                rIdx,
                                col.key,
                                e.target.value === '' ? '' : Number(e.target.value)
                              )
                            }
                            className="w-full px-2 py-1 rounded bg-[#14161D] border border-[#27272A] text-xs text-zinc-200 outline-none"
                          />
                        ) : (
                          <input
                            type="text"
                            disabled={disabled}
                            value={cell == null ? '' : String(cell)}
                            onChange={(e) => updateCell(rIdx, col.key, e.target.value)}
                            className="w-full px-2 py-1 rounded bg-[#14161D] border border-[#27272A] text-xs text-zinc-200 outline-none"
                          />
                        )}
                      </td>
                    );
                  })}
                  {!disabled && (
                    <td className="px-2 py-1.5 text-right">
                      <button
                        type="button"
                        onClick={() => removeRow(rIdx)}
                        className="p-1 rounded text-zinc-500 hover:text-red-400 cursor-pointer"
                        title="Remove row"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {!disabled && (
        <div className="px-3 py-2 border-t border-[#27272A] bg-[#13151C]">
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1.5 text-xs font-medium hover:brightness-125 cursor-pointer"
            style={{ color: accentColor }}
          >
            <Plus size={13} />
            <span>Add Row</span>
          </button>
        </div>
      )}
    </div>
  );
};

export const CodeBlockInput: React.FC<AdvancedInputProps> = ({
  field,
  value,
  onChange,
  disabled,
}) => {
  const [copied, setCopied] = useState(false);
  const lang = field.config?.codeLanguage || 'json';
  const code = typeof value === 'string' ? value : value == null ? '' : String(value);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="rounded-xl border border-[#27272A] bg-[#0B0C10] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#14161D] border-b border-[#27272A]">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-zinc-400 uppercase">
          <Code2 size={12} />
          {lang}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white cursor-pointer"
        >
          {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <textarea
        rows={6}
        disabled={disabled}
        spellCheck={false}
        value={code}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.config?.placeholder || `// Paste ${lang} snippet here...`}
        className="w-full p-3 bg-transparent font-mono text-xs text-zinc-100 placeholder-zinc-600 outline-none resize-y leading-relaxed"
      />
    </div>
  );
};
