import React from 'react';
import { Link2, Plus, Trash2 } from 'lucide-react';
import { CustomCheckbox } from '../../../common/CustomCheckbox';
import { AnimatedSelect } from '../../../settings/AnimatedSelect';
import type {
  CustomFieldSchema,
  ProjectRepoLite,
  ProjectSubmoduleLite,
  RepeaterColumnSchema,
} from '../../../../types/customModule';
import { AUTO_READONLY_FIELD_TYPES, LAYOUT_FIELD_TYPES } from '../../../../types/customModule';
import { OptionSourceEditor } from './OptionSourceEditor';

interface SettingsProps {
  field: CustomFieldSchema;
  onChange: (updated: CustomFieldSchema) => void;
  projectSubmodules: ProjectSubmoduleLite[];
  projectRepos: ProjectRepoLite[];
  currentSubmoduleId: number;
  accentColor: string;
}

const inputCls =
  'w-full px-3 py-1.5 bg-[#0E0F14] border border-[#27272A] rounded-lg text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-zinc-500';

export const FieldSettingsPanel: React.FC<SettingsProps> = ({
  field,
  onChange,
  projectSubmodules,
  projectRepos,
  currentSubmoduleId,
  accentColor,
}) => {
  const isLayout = LAYOUT_FIELD_TYPES.has(field.type);
  const isReadonly = AUTO_READONLY_FIELD_TYPES.has(field.type);

  const patchConfig = (patch: Partial<CustomFieldSchema['config']>) => {
    onChange({
      ...field,
      config: { ...field.config, ...patch },
    });
  };

  return (
    <div className="space-y-4">
      {/* Label & Width */}
      {field.type !== 'divider' && (
        <div>
          <label className="block text-[11px] font-medium text-zinc-400 mb-1">
            Field Label
          </label>
          <input
            type="text"
            value={field.label}
            onChange={(e) => onChange({ ...field, label: e.target.value })}
            className={inputCls}
          />
        </div>
      )}

      {!isLayout && (
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
              Storage Key
            </label>
            <input
              type="text"
              value={field.key}
              onChange={(e) =>
                onChange({
                  ...field,
                  key: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase(),
                })
              }
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
              Layout Width
            </label>
            <div className="grid grid-cols-2 gap-1 bg-[#0E0F14] p-0.5 rounded-lg border border-[#27272A]">
              {(['half', 'full'] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onChange({ ...field, width: w })}
                  className={`py-1 rounded-md text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                    (field.width || 'full') === w
                      ? 'bg-white/10 text-white'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Required & Hide & Title flags */}
      {!isLayout && !isReadonly && (
        <div className="space-y-2 p-3 rounded-xl bg-[#0D0E12] border border-[#27272A]">
          <CustomCheckbox
            checked={Boolean(field.config?.required)}
            onChange={(checked) => patchConfig({ required: checked })}
            accentColor={accentColor}
            label="Required field"
            size="sm"
          />
          <CustomCheckbox
            checked={Boolean(field.isHidden)}
            onChange={(checked) => onChange({ ...field, isHidden: checked })}
            accentColor={accentColor}
            label="Hide from entry forms (keeps existing data)"
            size="sm"
          />
          {(field.type === 'short_text' || field.type === 'email' || field.type === 'url') && (
            <CustomCheckbox
              checked={Boolean(field.isTitleField)}
              onChange={(checked) => onChange({ ...field, isTitleField: checked })}
              accentColor={accentColor}
              label="Use as primary display title in links & cards"
              size="sm"
            />
          )}
        </div>
      )}

      {/* Placeholder & Help Text */}
      {!isLayout && !isReadonly && field.type !== 'checkbox' && (
        <div className="space-y-2.5">
          <div>
            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
              Placeholder
            </label>
            <input
              type="text"
              value={field.config?.placeholder || ''}
              onChange={(e) => patchConfig({ placeholder: e.target.value })}
              placeholder="Optional placeholder text..."
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
              Help Text
            </label>
            <input
              type="text"
              value={field.config?.helpText || ''}
              onChange={(e) => patchConfig({ helpText: e.target.value })}
              placeholder="Hint shown beneath field..."
              className={inputCls}
            />
          </div>
        </div>
      )}

      {/* Type-specific settings */}
      {(field.type === 'short_text' ||
        field.type === 'long_text' ||
        field.type === 'rich_text' ||
        field.type === 'secret') && (
        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/[0.06]">
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Min Length</label>
            <input
              type="number"
              min={0}
              value={field.config?.minLength ?? ''}
              onChange={(e) =>
                patchConfig({
                  minLength: e.target.value === '' ? undefined : Number(e.target.value),
                })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Max Length</label>
            <input
              type="number"
              min={1}
              value={field.config?.maxLength ?? ''}
              onChange={(e) =>
                patchConfig({
                  maxLength: e.target.value === '' ? undefined : Number(e.target.value),
                })
              }
              className={inputCls}
            />
          </div>
        </div>
      )}

      {(field.type === 'number' || field.type === 'currency' || field.type === 'slider') && (
        <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
          {field.type === 'slider' && (
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Unit Suffix (optional)</label>
              <input
                type="text"
                value={field.config?.unitLabel || ''}
                onChange={(e) => patchConfig({ unitLabel: e.target.value })}
                placeholder="e.g. pts, MB, days"
                className={inputCls}
              />
            </div>
          )}
          {field.type === 'currency' && (
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Currency Code</label>
              <AnimatedSelect
                value={field.config?.currencyCode || 'USD'}
                onChange={(val) => patchConfig({ currencyCode: val })}
                options={[
                  { value: 'USD', label: 'USD ($)' },
                  { value: 'EUR', label: 'EUR (€)' },
                  { value: 'GBP', label: 'GBP (£)' },
                  { value: 'INR', label: 'INR (₹)' },
                  { value: 'JPY', label: 'JPY (¥)' },
                ]}
                accentColor={accentColor}
                dropdownMinWidth="w-full"
              />
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Min</label>
              <input
                type="number"
                value={field.config?.min ?? ''}
                onChange={(e) =>
                  patchConfig({ min: e.target.value === '' ? undefined : Number(e.target.value) })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Max</label>
              <input
                type="number"
                value={field.config?.max ?? ''}
                onChange={(e) =>
                  patchConfig({ max: e.target.value === '' ? undefined : Number(e.target.value) })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Step</label>
              <input
                type="number"
                step="any"
                value={field.config?.step ?? ''}
                onChange={(e) =>
                  patchConfig({ step: e.target.value === '' ? undefined : Number(e.target.value) })
                }
                className={inputCls}
              />
            </div>
          </div>
        </div>
      )}

      {field.type === 'rating' && (
        <div className="pt-2 border-t border-white/[0.06]">
          <label className="block text-[11px] text-zinc-400 mb-1">Max Stars</label>
          <AnimatedSelect
            value={String(field.config?.ratingMax || 5)}
            onChange={(val) => patchConfig({ ratingMax: Number(val) })}
            options={[
              { value: '3', label: '3 Stars' },
              { value: '5', label: '5 Stars' },
              { value: '10', label: '10 Stars' },
            ]}
            accentColor={accentColor}
            dropdownMinWidth="w-full"
          />
        </div>
      )}

      {field.type === 'duration' && (
        <div className="pt-2 border-t border-white/[0.06]">
          <label className="block text-[11px] text-zinc-400 mb-1">Duration Unit</label>
          <AnimatedSelect
            value={field.config?.durationUnit || 'hours'}
            onChange={(val) => patchConfig({ durationUnit: val as any })}
            options={[
              { value: 'minutes', label: 'Minutes' },
              { value: 'hours', label: 'Hours' },
              { value: 'days', label: 'Days' },
            ]}
            accentColor={accentColor}
            dropdownMinWidth="w-full"
          />
        </div>
      )}

      {field.type === 'code_block' && (
        <div className="pt-2 border-t border-white/[0.06]">
          <label className="block text-[11px] text-zinc-400 mb-1">Language</label>
          <AnimatedSelect
            value={field.config?.codeLanguage || 'json'}
            onChange={(val) => patchConfig({ codeLanguage: val })}
            options={[
              { value: 'json', label: 'JSON' },
              { value: 'typescript', label: 'TypeScript' },
              { value: 'javascript', label: 'JavaScript' },
              { value: 'python', label: 'Python' },
              { value: 'sql', label: 'SQL' },
              { value: 'bash', label: 'Shell / Bash' },
              { value: 'yaml', label: 'YAML' },
            ]}
            accentColor={accentColor}
            dropdownMinWidth="w-full"
          />
        </div>
      )}

      {field.type === 'user_picker' && (
        <div className="pt-2 border-t border-white/[0.06]">
          <CustomCheckbox
            checked={Boolean(field.config?.allowMultipleUsers)}
            onChange={(checked) => patchConfig({ allowMultipleUsers: checked })}
            accentColor={accentColor}
            label="Allow picking multiple users"
            size="sm"
          />
        </div>
      )}

      {(field.type === 'file_upload' || field.type === 'image') && (
        <div className="pt-2 border-t border-white/[0.06]">
          <label className="block text-[11px] text-zinc-400 mb-1">Max Files per Entry</label>
          <input
            type="number"
            min={1}
            max={20}
            value={field.config?.maxFiles ?? 5}
            onChange={(e) => patchConfig({ maxFiles: Math.max(1, Number(e.target.value) || 5) })}
            className={inputCls}
          />
        </div>
      )}

      {(field.type === 'dropdown' ||
        field.type === 'multi_select' ||
        field.type === 'radio' ||
        field.type === 'checklist') && (
        <OptionSourceEditor
          value={field.config?.optionSource}
          onChange={(optSource) => patchConfig({ optionSource: optSource })}
          projectSubmodules={projectSubmodules}
          projectRepos={projectRepos}
          currentSubmoduleId={currentSubmoduleId}
          accentColor={accentColor}
        />
      )}

      {field.type === 'module_link' && (
        <div className="space-y-3 pt-2 border-t border-white/[0.06]">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-medium text-zinc-300 flex items-center gap-1.5">
              <Link2 size={12} style={{ color: accentColor }} />
              <span>Select Target Submodule</span>
            </label>
          </div>
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
            {projectSubmodules
              .filter((s) => s.id !== currentSubmoduleId)
              .map((sub) => {
                const selected = field.config?.moduleLink?.targetSubmoduleId === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() =>
                      patchConfig({
                        moduleLink: {
                          targetSubmoduleId: sub.id,
                          allowMultiple: Boolean(field.config?.moduleLink?.allowMultiple),
                        },
                      })
                    }
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left text-xs transition-all cursor-pointer ${
                      selected
                        ? 'text-white font-medium'
                        : 'bg-[#0D0E12] border-[#27272A] text-zinc-300 hover:border-zinc-600'
                    }`}
                    style={
                      selected
                        ? {
                            backgroundColor: `${accentColor}1E`,
                            borderColor: accentColor,
                          }
                        : undefined
                    }
                  >
                    <span className="truncate">{sub.name}</span>
                    <span className="text-[10px] font-mono text-zinc-400 shrink-0 ml-2">
                      {sub.moduleName}
                    </span>
                  </button>
                );
              })}
          </div>
          <CustomCheckbox
            checked={Boolean(field.config?.moduleLink?.allowMultiple)}
            onChange={(checked) =>
              patchConfig({
                moduleLink: {
                  targetSubmoduleId: field.config?.moduleLink?.targetSubmoduleId ?? null,
                  allowMultiple: checked,
                },
              })
            }
            accentColor={accentColor}
            label="Allow linking multiple items"
            size="sm"
          />
        </div>
      )}

      {field.type === 'table_repeater' && (
        <div className="space-y-2 pt-2 border-t border-white/[0.06]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-zinc-400">Table Columns</span>
            <button
              type="button"
              onClick={() => {
                const cols = field.config?.repeaterColumns || [];
                const nextCol: RepeaterColumnSchema = {
                  key: `col_${cols.length + 1}_${Date.now().toString().slice(-3)}`,
                  label: `Column ${cols.length + 1}`,
                  type: 'short_text',
                };
                patchConfig({ repeaterColumns: [...cols, nextCol] });
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
              style={{ color: accentColor }}
            >
              <Plus size={12} /> Add Column
            </button>
          </div>
          <div className="space-y-1.5">
            {(field.config?.repeaterColumns || []).map((col, idx) => (
              <div
                key={col.key}
                className="flex items-center gap-1.5 p-1.5 rounded-lg bg-[#0D0E12] border border-[#27272A]"
              >
                <input
                  type="text"
                  value={col.label}
                  onChange={(e) => {
                    const cols = [...(field.config?.repeaterColumns || [])];
                    cols[idx] = { ...cols[idx], label: e.target.value };
                    patchConfig({ repeaterColumns: cols });
                  }}
                  className="flex-1 min-w-0 px-2 py-1 rounded bg-[#14161D] border border-[#27272A] text-xs text-zinc-100 outline-none"
                />
                <select
                  value={col.type}
                  onChange={(e) => {
                    const cols = [...(field.config?.repeaterColumns || [])];
                    cols[idx] = { ...cols[idx], type: e.target.value as any };
                    patchConfig({ repeaterColumns: cols });
                  }}
                  className="px-2 py-1 rounded bg-[#14161D] border border-[#27272A] text-[11px] text-zinc-200 outline-none"
                >
                  <option value="short_text">Text</option>
                  <option value="number">Number</option>
                  <option value="currency">Currency</option>
                  <option value="date">Date</option>
                  <option value="checkbox">Checkbox</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const cols = (field.config?.repeaterColumns || []).filter((_, i) => i !== idx);
                    patchConfig({ repeaterColumns: cols });
                  }}
                  className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {(field.type === 'section_heading' || field.type === 'info_text') && (
        <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
          {field.type === 'info_text' && (
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Banner Tone</label>
              <AnimatedSelect
                value={field.config?.infoTone || 'info'}
                onChange={(val) => patchConfig({ infoTone: val as any })}
                options={[
                  { value: 'neutral', label: 'Neutral' },
                  { value: 'info', label: 'Info (Blue)' },
                  { value: 'warning', label: 'Warning (Amber)' },
                  { value: 'success', label: 'Success (Emerald)' },
                ]}
                accentColor={accentColor}
                dropdownMinWidth="w-full"
              />
            </div>
          )}
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">
              {field.type === 'section_heading' ? 'Section Subtitle' : 'Banner Content'}
            </label>
            <textarea
              rows={3}
              value={field.config?.content || ''}
              onChange={(e) => patchConfig({ content: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      )}
    </div>
  );
};
