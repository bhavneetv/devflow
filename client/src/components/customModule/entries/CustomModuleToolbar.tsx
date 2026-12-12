import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownUp,
  Columns3,
  Filter,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { AnimatedSelect } from '../../settings/AnimatedSelect';
import { CustomCheckbox } from '../../common/CustomCheckbox';
import { getAccentContrastColor } from '../../../services/accentTheme.service';
import type {
  CustomFieldSchema,
  SummaryCardFilterRule,
} from '../../../types/customModule';
import { LAYOUT_FIELD_TYPES } from '../../../types/customModule';

interface CustomModuleToolbarProps {
  fields: CustomFieldSchema[];
  visibleColumns: string[];
  onVisibleColumnsChange: (cols: string[]) => void;
  search: string;
  onSearchChange: (q: string) => void;
  filters: SummaryCardFilterRule[];
  onFiltersChange: (rules: SummaryCardFilterRule[]) => void;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  onSortChange: (sortBy: string, sortDir: 'asc' | 'desc') => void;
  includeArchived: boolean;
  onIncludeArchivedChange: (val: boolean) => void;
  onRefresh: () => void;
  onCreateEntry: () => void;
  accentColor: string;
}

export const CustomModuleToolbar: React.FC<CustomModuleToolbarProps> = ({
  fields,
  visibleColumns,
  onVisibleColumnsChange,
  search,
  onSearchChange,
  filters,
  onFiltersChange,
  sortBy,
  sortDir,
  onSortChange,
  includeArchived,
  onIncludeArchivedChange,
  onRefresh,
  onCreateEntry,
  accentColor,
}) => {
  const [openMenu, setOpenMenu] = useState<'filter' | 'sort' | 'columns' | null>(null);
  const [draftFieldKey, setDraftFieldKey] = useState<string>('');
  const [draftOperator, setDraftOperator] = useState<SummaryCardFilterRule['operator']>('contains');
  const [draftValue, setDraftValue] = useState<string>('');
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    if (openMenu) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [openMenu]);

  const dataFields = fields.filter((f) => !LAYOUT_FIELD_TYPES.has(f.type));
  const fieldOptions = dataFields.map((f) => ({
    value: f.key,
    label: f.label,
    sublabel: f.type,
  }));

  const sortOptions = [
    { value: 'createdAt', label: 'Created Date' },
    { value: 'updatedAt', label: 'Updated Date' },
    { value: 'sequenceNumber', label: 'Entry ID' },
    { value: 'title', label: 'Title' },
    ...dataFields
      .filter((f) => f.type !== 'auto_id' && f.type !== 'created_at' && f.type !== 'updated_at')
      .map((f) => ({ value: `data.${f.key}`, label: f.label })),
  ];

  const handleApplyFilter = () => {
    if (!draftFieldKey) {
      setOpenMenu(null);
      return;
    }
    const nextRule: SummaryCardFilterRule = {
      fieldKey: draftFieldKey,
      operator: draftOperator,
      value: draftValue,
    };
    onFiltersChange([nextRule]);
    setOpenMenu(null);
  };

  return (
    <div
      ref={toolbarRef}
      className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-[#101218] border border-[#27272A]"
    >
      {/* Left: Search + Filter + Sort + Columns */}
      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
        <div className="relative flex-1 max-w-sm min-w-[180px]">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search entries..."
            className="w-full pl-9 pr-8 py-2 bg-[#0B0C10] border border-[#27272A] rounded-xl text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-zinc-500"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Filter Icon Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'filter' ? null : 'filter'))}
            className="relative p-2.5 rounded-xl border bg-[#0B0C10] hover:bg-white/[0.05] transition-colors cursor-pointer"
            style={{
              borderColor: filters.length > 0 || includeArchived ? accentColor : '#27272A',
              color: filters.length > 0 || includeArchived ? accentColor : '#D4D4D8',
            }}
            title="Filters"
          >
            <Filter size={15} />
            {filters.length > 0 && (
              <span
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center"
                style={{
                  backgroundColor: accentColor,
                  color: getAccentContrastColor(accentColor),
                }}
              >
                {filters.length}
              </span>
            )}
          </button>

          <AnimatePresence>
            {openMenu === 'filter' && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 2, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                className="absolute left-0 top-full mt-1.5 z-[9980] w-80 p-3.5 rounded-2xl bg-[#13151D] border border-[#27272A] shadow-2xl space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Filter Entries</span>
                  {(filters.length > 0 || includeArchived) && (
                    <button
                      type="button"
                      onClick={() => {
                        onFiltersChange([]);
                        onIncludeArchivedChange(false);
                        setDraftFieldKey('');
                        setDraftValue('');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <RotateCcw size={11} /> Reset
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Field</label>
                    <AnimatedSelect
                      value={draftFieldKey}
                      onChange={setDraftFieldKey}
                      options={fieldOptions}
                      placeholder="Choose field..."
                      accentColor={accentColor}
                      dropdownMinWidth="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Condition</label>
                    <AnimatedSelect
                      value={draftOperator}
                      onChange={(v) => setDraftOperator(v as any)}
                      options={[
                        { value: 'contains', label: 'Contains' },
                        { value: 'eq', label: 'Equals' },
                        { value: 'neq', label: 'Does not equal' },
                        { value: 'not_empty', label: 'Is not empty' },
                        { value: 'gt', label: 'Greater than' },
                        { value: 'lt', label: 'Less than' },
                        { value: 'overdue', label: 'Past due date' },
                      ]}
                      accentColor={accentColor}
                      dropdownMinWidth="w-full"
                    />
                  </div>
                  {draftOperator !== 'not_empty' && draftOperator !== 'overdue' && (
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Value</label>
                      <input
                        type="text"
                        value={draftValue}
                        onChange={(e) => setDraftValue(e.target.value)}
                        placeholder="Enter value..."
                        className="w-full px-3 py-1.5 rounded-lg bg-[#0B0C10] border border-[#27272A] text-xs text-white outline-none focus:border-zinc-500"
                      />
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-white/[0.06]">
                  <CustomCheckbox
                    checked={includeArchived}
                    onChange={onIncludeArchivedChange}
                    accentColor={accentColor}
                    label="Include archived entries"
                    size="sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleApplyFilter}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: accentColor,
                      color: getAccentContrastColor(accentColor),
                    }}
                  >
                    Apply Filter
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Sort Icon Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'sort' ? null : 'sort'))}
            className="p-2.5 rounded-xl border border-[#27272A] bg-[#0B0C10] hover:bg-white/[0.05] text-zinc-300 transition-colors cursor-pointer"
            title="Sort Entries"
          >
            <ArrowDownUp size={15} />
          </button>

          <AnimatePresence>
            {openMenu === 'sort' && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 2, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                className="absolute left-0 top-full mt-1.5 z-[9980] w-64 p-2.5 rounded-2xl bg-[#13151D] border border-[#27272A] shadow-2xl space-y-2"
              >
                <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 px-1.5">
                  Sort Field
                </div>
                <div className="max-h-52 overflow-y-auto space-y-0.5 pr-1">
                  {sortOptions.map((opt) => {
                    const active = sortBy === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          onSortChange(opt.value, sortDir);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                          active ? 'font-semibold text-white' : 'text-zinc-300 hover:bg-white/[0.06]'
                        }`}
                        style={active ? { backgroundColor: `${accentColor}22`, color: accentColor } : undefined}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <div className="pt-2 border-t border-white/[0.06] grid grid-cols-2 gap-1">
                  {(['desc', 'asc'] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => onSortChange(sortBy, dir)}
                      className={`py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                        sortDir === dir ? 'text-white' : 'text-zinc-400 hover:bg-white/[0.05]'
                      }`}
                      style={sortDir === dir ? { backgroundColor: `${accentColor}22`, color: accentColor } : undefined}
                    >
                      {dir === 'desc' ? 'Newest / Z→A' : 'Oldest / A→Z'}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Columns Chooser Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'columns' ? null : 'columns'))}
            className="p-2.5 rounded-xl border border-[#27272A] bg-[#0B0C10] hover:bg-white/[0.05] text-zinc-300 transition-colors cursor-pointer"
            title="Choose Visible Columns"
          >
            <Columns3 size={15} />
          </button>

          <AnimatePresence>
            {openMenu === 'columns' && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 2, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                className="absolute left-0 top-full mt-1.5 z-[9980] w-64 p-3 rounded-2xl bg-[#13151D] border border-[#27272A] shadow-2xl space-y-2"
              >
                <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                  Visible Columns
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {dataFields.map((f) => {
                    const checked = visibleColumns.includes(f.key);
                    return (
                      <div key={f.key} className="py-0.5">
                        <CustomCheckbox
                          checked={checked}
                          onChange={(next) => {
                            if (next) {
                              onVisibleColumnsChange([...visibleColumns, f.key]);
                            } else {
                              onVisibleColumnsChange(visibleColumns.filter((k) => k !== f.key));
                            }
                          }}
                          accentColor={accentColor}
                          label={f.label}
                          size="sm"
                        />
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {filters.map((f, idx) => (
          <span
            key={idx}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border"
            style={{
              backgroundColor: `${accentColor}1A`,
              borderColor: `${accentColor}40`,
              color: '#F4F4F5',
            }}
          >
            <span>
              {fields.find((fld) => fld.key === f.fieldKey)?.label || f.fieldKey}:{' '}
              {f.operator === 'overdue'
                ? 'Overdue'
                : f.operator === 'last_days'
                ? `Last ${f.value}d`
                : String(f.value ?? f.operator)}
            </span>
            <button
              type="button"
              onClick={() => onFiltersChange(filters.filter((_, i) => i !== idx))}
              className="hover:text-white cursor-pointer"
            >
              <X size={11} />
            </button>
          </span>
        ))}
      </div>

      {/* Right: Refresh + New Entry */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onRefresh}
          className="p-2.5 rounded-xl border border-[#27272A] bg-[#0B0C10] hover:bg-white/[0.05] text-zinc-300 cursor-pointer"
          title="Refresh Entries"
        >
          <RefreshCw size={15} />
        </button>

        <button
          type="button"
          onClick={onCreateEntry}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
          style={{
            backgroundColor: accentColor,
            color: getAccentContrastColor(accentColor),
          }}
        >
          <Plus size={14} />
          <span>New Entry</span>
        </button>
      </div>
    </div>
  );
};
