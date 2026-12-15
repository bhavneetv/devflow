import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { AnimatedSelect, SelectOption } from '../../settings/AnimatedSelect';
import { getAccentContrastColor } from '../../../services/accentTheme.service';
import type {
  CustomFieldSchema,
  CustomSummaryCard,
  SummaryCalculationType,
} from '../../../types/customModule';
import { SUMMARY_ICON_MAP } from './SummaryCardsRow';

interface SummaryCardModalProps {
  initialCard?: CustomSummaryCard | null;
  fields: CustomFieldSchema[];
  accentColor: string;
  onClose: () => void;
  onSave: (card: CustomSummaryCard) => void;
}

const CALC_OPTIONS: SelectOption[] = [
  { value: 'total_count', label: 'Total Entries Count', sublabel: 'Count all active entries' },
  { value: 'field_equals_count', label: 'Count Where Field Equals', sublabel: 'Count matching a specific value' },
  { value: 'condition_percentage', label: 'Percentage Meeting Condition', sublabel: 'Share of entries matching value' },
  { value: 'number_sum', label: 'Sum of Number / Currency', sublabel: 'Total numeric aggregation' },
  { value: 'number_avg', label: 'Average of Number / Currency', sublabel: 'Mean value across entries' },
  { value: 'number_min', label: 'Minimum Value', sublabel: 'Lowest numeric entry' },
  { value: 'number_max', label: 'Maximum Value', sublabel: 'Highest numeric entry' },
  { value: 'recent_days_count', label: 'Created / Updated Recently', sublabel: 'Entries within last 7 or 30 days' },
  { value: 'overdue_count', label: 'Overdue Items Count', sublabel: 'Date field earlier than today' },
  { value: 'select_breakdown', label: 'Breakdown Mini Chart', sublabel: 'Distribution bar by choice field' },
];

const CARD_COLORS = [
  '#8B5CF6',
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#EC4899',
  '#06B6D4',
];

const NUMERIC_TYPES = new Set(['number', 'currency', 'percentage', 'rating', 'duration']);
const DATE_TYPES = new Set(['date', 'datetime', 'date_range', 'created_at', 'updated_at']);
const CHOICE_TYPES = new Set(['dropdown', 'multi_select', 'radio', 'checkbox', 'checklist']);

export const SummaryCardModal: React.FC<SummaryCardModalProps> = ({
  initialCard,
  fields,
  accentColor,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState(initialCard?.title || '');
  const [icon, setIcon] = useState(initialCard?.icon || 'layers');
  const [color, setColor] = useState(initialCard?.color || accentColor);
  const [calculation, setCalculation] = useState<SummaryCalculationType>(
    initialCard?.calculation || 'total_count'
  );
  const [targetFieldKey, setTargetFieldKey] = useState<string>(
    initialCard?.targetFieldKey || ''
  );
  const [compareValue, setCompareValue] = useState<string>(
    initialCard?.compareValue !== undefined && initialCard?.compareValue !== null
      ? String(initialCard.compareValue)
      : ''
  );
  const [daysWindow, setDaysWindow] = useState<7 | 30>(initialCard?.daysWindow === 30 ? 30 : 7);

  const candidateFields = useMemo<SelectOption[]>(() => {
    const active = fields.filter((f) => f.type !== 'section_heading' && f.type !== 'divider' && f.type !== 'info_text');

    if (
      calculation === 'number_sum' ||
      calculation === 'number_avg' ||
      calculation === 'number_min' ||
      calculation === 'number_max'
    ) {
      return active
        .filter((f) => NUMERIC_TYPES.has(f.type))
        .map((f) => ({ value: f.key, label: f.label, sublabel: f.type }));
    }

    if (calculation === 'overdue_count') {
      return active
        .filter((f) => DATE_TYPES.has(f.type))
        .map((f) => ({ value: f.key, label: f.label, sublabel: f.type }));
    }

    if (calculation === 'recent_days_count') {
      return [
        { value: '__createdAt', label: 'Created At (Default)', sublabel: 'Entry creation timestamp' },
        ...active
          .filter((f) => DATE_TYPES.has(f.type))
          .map((f) => ({ value: f.key, label: f.label, sublabel: f.type })),
      ];
    }

    if (calculation === 'select_breakdown') {
      return active
        .filter((f) => CHOICE_TYPES.has(f.type) || f.type === 'module_link')
        .map((f) => ({ value: f.key, label: f.label, sublabel: f.type }));
    }

    return active.map((f) => ({ value: f.key, label: f.label, sublabel: f.type }));
  }, [fields, calculation]);

  const needsField = calculation !== 'total_count';
  const needsCompare =
    calculation === 'field_equals_count' || calculation === 'condition_percentage';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({
      id: initialCard?.id || `card_${Date.now()}`,
      title: title.trim(),
      icon,
      color,
      position: initialCard?.position ?? 0,
      calculation,
      targetFieldKey: needsField ? targetFieldKey || candidateFields[0]?.value || null : null,
      compareValue: needsCompare ? compareValue : undefined,
      daysWindow: calculation === 'recent_days_count' ? daysWindow : undefined,
      clickFilter: initialCard?.clickFilter ?? null,
    });
  };

  return (
    <div className="fixed inset-0 z-[9990] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-[#11131A] border border-[#27272A] shadow-2xl overflow-visible">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#27272A] rounded-t-2xl">
          <h3 className="text-sm font-semibold text-white">
            {initialCard ? 'Edit Summary Card' : 'Add Summary Card'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Card Title <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Open Defects, Total Spend, Due This Week"
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C10] border border-[#27272A] text-xs text-white placeholder-zinc-600 outline-none focus:border-zinc-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Icon</label>
              <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-[#0B0C10] border border-[#27272A]">
                {Object.entries(SUMMARY_ICON_MAP).map(([key, IconComp]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setIcon(key)}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      icon === key ? 'bg-white/15 text-white' : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    <IconComp size={14} style={icon === key ? { color } : undefined} />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Accent Color</label>
              <div className="flex flex-wrap gap-2 p-2.5 rounded-xl bg-[#0B0C10] border border-[#27272A]">
                {CARD_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      color === hex ? 'scale-110 ring-2 ring-white' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Calculation Metric
            </label>
            <AnimatedSelect
              value={calculation}
              onChange={(val) => {
                setCalculation(val as SummaryCalculationType);
                setTargetFieldKey('');
              }}
              options={CALC_OPTIONS}
              accentColor={accentColor}
              dropdownMinWidth="w-full"
            />
          </div>

          {needsField && (
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Target Field
              </label>
              <AnimatedSelect
                value={targetFieldKey}
                onChange={setTargetFieldKey}
                options={candidateFields}
                placeholder="Select compatible field..."
                accentColor={accentColor}
                dropdownMinWidth="w-full"
              />
            </div>
          )}

          {needsCompare && (
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Match Value (e.g. Open, Completed, true)
              </label>
              <input
                type="text"
                required
                value={compareValue}
                onChange={(e) => setCompareValue(e.target.value)}
                placeholder="Enter exact value to match..."
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C10] border border-[#27272A] text-xs text-white placeholder-zinc-600 outline-none focus:border-zinc-500"
              />
            </div>
          )}

          {calculation === 'recent_days_count' && (
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Time Window
              </label>
              <div className="grid grid-cols-2 gap-2">
                {([7, 30] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setDaysWindow(days)}
                    className={`py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                      daysWindow === days
                        ? 'text-white'
                        : 'bg-[#0B0C10] border-[#27272A] text-zinc-400 hover:text-zinc-200'
                    }`}
                    style={
                      daysWindow === days
                        ? { backgroundColor: `${accentColor}20`, borderColor: accentColor }
                        : undefined
                    }
                  >
                    Last {days} Days
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#27272A]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#27272A] text-xs font-medium text-zinc-300 hover:bg-white/[0.06] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-semibold hover:brightness-110 cursor-pointer"
              style={{
                backgroundColor: accentColor,
                color: getAccentContrastColor(accentColor),
              }}
            >
              {initialCard ? 'Update Card' : 'Add Card'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
