import React from 'react';
import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { CustomCheckbox } from '../../../common/CustomCheckbox';
import { useOptionSource } from '../../../../hooks/useOptionSource';
import type {
  ChecklistItemValue,
  CustomFieldSchema,
  ResolvedOptionItem,
} from '../../../../types/customModule';
import { LiveMultiSelect, LiveSingleSelect } from './LiveOptionPickers';

interface ChoiceInputProps {
  projectId: number;
  submoduleId: number;
  field: CustomFieldSchema;
  value: unknown;
  onChange: (val: unknown) => void;
  accentColor: string;
  disabled?: boolean;
  resolvedMetaMap?: Record<string, ResolvedOptionItem>;
}

export const DropdownFieldInput: React.FC<ChoiceInputProps> = ({
  projectId,
  submoduleId,
  field,
  value,
  onChange,
  accentColor,
  disabled,
  resolvedMetaMap,
}) => {
  const source = field.config?.optionSource || { kind: 'custom', customOptions: [] };
  const live = useOptionSource({
    projectId,
    submoduleId,
    fieldKey: field.key,
    source,
    enabled: !disabled,
  });

  return (
    <LiveSingleSelect
      value={typeof value === 'string' ? value : value == null ? '' : String(value)}
      onChange={(next) => onChange(next || null)}
      items={live.items}
      loading={live.loading}
      loadingMore={live.loadingMore}
      hasMore={live.hasMore}
      error={live.error}
      query={live.query}
      onQueryChange={live.setQuery}
      onLoadMore={live.loadMore}
      onRefresh={live.refresh}
      accentColor={accentColor}
      placeholder={field.config?.placeholder || `Select ${field.label.toLowerCase()}...`}
      disabled={disabled}
      resolvedMetaMap={resolvedMetaMap}
    />
  );
};

export const MultiSelectFieldInput: React.FC<ChoiceInputProps> = ({
  projectId,
  submoduleId,
  field,
  value,
  onChange,
  accentColor,
  disabled,
  resolvedMetaMap,
}) => {
  const source = field.config?.optionSource || { kind: 'custom', customOptions: [] };
  const live = useOptionSource({
    projectId,
    submoduleId,
    fieldKey: field.key,
    source,
    enabled: !disabled,
  });

  const values = Array.isArray(value) ? value.map(String) : [];

  return (
    <LiveMultiSelect
      values={values}
      onChange={(next) => onChange(next)}
      items={live.items}
      loading={live.loading}
      loadingMore={live.loadingMore}
      hasMore={live.hasMore}
      error={live.error}
      query={live.query}
      onQueryChange={live.setQuery}
      onLoadMore={live.loadMore}
      onRefresh={live.refresh}
      accentColor={accentColor}
      placeholder={field.config?.placeholder || `Select ${field.label.toLowerCase()}...`}
      disabled={disabled}
      resolvedMetaMap={resolvedMetaMap}
    />
  );
};

export const RadioFieldInput: React.FC<ChoiceInputProps> = ({
  projectId,
  submoduleId,
  field,
  value,
  onChange,
  accentColor,
  disabled,
}) => {
  const source = field.config?.optionSource || { kind: 'custom', customOptions: [] };
  const live = useOptionSource({
    projectId,
    submoduleId,
    fieldKey: field.key,
    source,
    enabled: !disabled,
    pageSize: 30,
  });

  const selectedVal = typeof value === 'string' ? value : value == null ? '' : String(value);

  if (live.loading && live.items.length === 0) {
    return (
      <div className="flex items-center gap-2 py-2 text-xs text-zinc-400">
        <Loader2 size={13} className="animate-spin" style={{ color: accentColor }} />
        <span>Loading options...</span>
      </div>
    );
  }

  if (live.error && live.items.length === 0) {
    return (
      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300">
        <span className="flex items-center gap-1.5">
          <AlertCircle size={13} /> {live.error}
        </span>
        <button type="button" onClick={live.refresh} className="underline cursor-pointer">
          Retry
        </button>
      </div>
    );
  }

  if (live.items.length === 0) {
    return (
      <div className="px-3 py-2 rounded-lg bg-[#111216] border border-[#27272A] text-xs text-zinc-500">
        No options configured yet.
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-2">
        {live.items.map((opt) => {
          const checked = opt.value === selectedVal;
          const color = opt.color || accentColor;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={disabled}
              onClick={() => onChange(checked ? null : opt.value)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs transition-all cursor-pointer ${
                checked
                  ? 'font-semibold text-white'
                  : 'bg-[#111216] border-[#27272A] text-zinc-300 hover:border-zinc-600'
              }`}
              style={
                checked
                  ? {
                      backgroundColor: `${color}20`,
                      borderColor: color,
                    }
                  : undefined
              }
            >
              <span
                className="w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0"
                style={{ borderColor: checked ? color : '#52525B' }}
              >
                {checked && (
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                )}
              </span>
              <span className="truncate max-w-[220px]">{opt.label}</span>
            </button>
          );
        })}
      </div>
      {live.hasMore && (
        <button
          type="button"
          onClick={live.loadMore}
          className="text-[11px] text-zinc-400 hover:text-white underline cursor-pointer"
        >
          {live.loadingMore ? 'Loading...' : 'Load more options'}
        </button>
      )}
    </div>
  );
};

export const CheckboxFieldInput: React.FC<{
  field: CustomFieldSchema;
  value: unknown;
  onChange: (val: unknown) => void;
  accentColor: string;
  disabled?: boolean;
}> = ({ field, value, onChange, accentColor, disabled }) => (
  <div className="min-h-[40px] flex items-center px-3 py-2 bg-[#111216] border border-[#27272A] rounded-lg">
    <CustomCheckbox
      checked={Boolean(value)}
      onChange={(next) => onChange(next)}
      accentColor={accentColor}
      disabled={disabled}
      strikethrough
      label={field.config?.placeholder || `Mark "${field.label}" as checked`}
    />
  </div>
);

export const ChecklistFieldInput: React.FC<ChoiceInputProps> = ({
  projectId,
  submoduleId,
  field,
  value,
  onChange,
  accentColor,
  disabled,
}) => {
  const source = field.config?.optionSource || { kind: 'custom', customOptions: [] };
  const live = useOptionSource({
    projectId,
    submoduleId,
    fieldKey: field.key,
    source,
    enabled: !disabled,
    pageSize: 40,
  });

  // Value is stored as Array<{ id, label, checked }> OR fallback string[] of checked IDs
  const existingMap = new Map<string, boolean>();
  if (Array.isArray(value)) {
    for (const item of value) {
      if (item && typeof item === 'object') {
        existingMap.set(String((item as ChecklistItemValue).id), Boolean((item as ChecklistItemValue).checked));
      } else if (typeof item === 'string') {
        existingMap.set(item, true);
      }
    }
  }

  const toggleItem = (opt: ResolvedOptionItem) => {
    const nextList: ChecklistItemValue[] = live.items.map((item) => {
      const wasChecked = existingMap.get(item.value) || false;
      const isTarget = item.value === opt.value;
      return {
        id: item.value,
        label: item.label,
        checked: isTarget ? !wasChecked : wasChecked,
      };
    });
    onChange(nextList);
  };

  if (live.loading && live.items.length === 0) {
    return (
      <div className="flex items-center gap-2 py-2 text-xs text-zinc-400">
        <Loader2 size={13} className="animate-spin" style={{ color: accentColor }} />
        <span>Loading checklist...</span>
      </div>
    );
  }

  if (live.error && live.items.length === 0) {
    return (
      <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300">
        <span>{live.error}</span>
        <button type="button" onClick={live.refresh} className="inline-flex items-center gap-1 underline cursor-pointer">
          <RefreshCw size={11} /> Retry
        </button>
      </div>
    );
  }

  if (live.items.length === 0) {
    return (
      <div className="px-3 py-2 rounded-lg bg-[#111216] border border-[#27272A] text-xs text-zinc-500">
        Add options in Field Settings to populate checklist items.
      </div>
    );
  }

  const completedCount = live.items.filter((i) => existingMap.get(i.value)).length;

  return (
    <div className="p-3 rounded-xl bg-[#111216] border border-[#27272A] space-y-2">
      <div className="flex items-center justify-between text-[11px] text-zinc-400 pb-1 border-b border-white/[0.06]">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 size={12} style={{ color: accentColor }} />
          {completedCount} of {live.items.length} completed
        </span>
        <span className="font-mono">
          {live.items.length > 0 ? Math.round((completedCount / live.items.length) * 100) : 0}%
        </span>
      </div>
      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
        {live.items.map((opt) => {
          const isChecked = Boolean(existingMap.get(opt.value));
          return (
            <div
              key={opt.value}
              className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-white/[0.03]"
            >
              <CustomCheckbox
                checked={isChecked}
                onChange={() => toggleItem(opt)}
                accentColor={accentColor}
                disabled={disabled}
                strikethrough
                label={opt.label}
                sublabel={opt.sublabel}
                size="sm"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
