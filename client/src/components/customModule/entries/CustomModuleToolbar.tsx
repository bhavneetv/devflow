import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownUp,
  Calendar,
  Check,
  ChevronRight,
  Columns3,
  Filter,
  Hash,
  Layers,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { AnimatedSelect } from '../../settings/AnimatedSelect';
import { CustomCheckbox } from '../../common/CustomCheckbox';
import { getAccentContrastColor } from '../../../services/accentTheme.service';
import { getFieldRegistryItem } from '../registry/fieldRegistry';
import type {
  CustomFieldSchema,
  SummaryCardFilterRule,
} from '../../../types/customModule';
import { LAYOUT_FIELD_TYPES } from '../../../types/customModule';

const GROUPABLE_FIELD_TYPES = new Set([
  'dropdown',
  'multi_select',
  'radio',
  'checkbox',
  'toggle_switch',
  'user_picker',
  'module_link',
  'rating',
  'date',
  'tags',
  'color_picker',
  'short_text',
]);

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
  groupBy: string;
  onGroupByChange: (groupBy: string) => void;
  viewMode: 'list' | 'cards';
  onViewModeChange: (mode: 'list' | 'cards') => void;
  includeArchived: boolean;
  onIncludeArchivedChange: (val: boolean) => void;
  onRefresh: () => void;
  onCreateEntry?: () => void;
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
  groupBy,
  onGroupByChange,
  viewMode,
  onViewModeChange,
  includeArchived,
  onIncludeArchivedChange,
  onRefresh,
  onCreateEntry,
  accentColor,
}) => {
  const [openMenu, setOpenMenu] = useState<'filter' | 'sort' | 'columns' | null>(null);
  const [isGroupHover, setIsGroupHover] = useState(false);
  const [draftFieldKey, setDraftFieldKey] = useState<string>('');
  const [draftOperator, setDraftOperator] = useState<SummaryCardFilterRule['operator']>('contains');
  const [draftValue, setDraftValue] = useState<string>('');
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setIsGroupHover(false);
      }
    };
    if (openMenu) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [openMenu]);

  const dataFields = useMemo(
    () =>
      [...fields]
        .filter((f) => !LAYOUT_FIELD_TYPES.has(f.type))
        .sort((a, b) => a.position - b.position),
    [fields]
  );

  const fieldOptions = useMemo(
    () =>
      dataFields.map((f) => ({
        value: f.key,
        label: f.label,
        sublabel: f.type,
      })),
    [dataFields]
  );

  // Dynamically built Sort Options using each field's Registry Icon
  const sortOptions = useMemo(() => {
    const base: Array<{
      value: string;
      label: string;
      sublabel: string;
      icon: React.ReactNode;
    }> = [
      {
        value: 'createdAt',
        label: 'Newest / Created Date',
        sublabel: 'Sort by creation time',
        icon: <Calendar size={13} className="text-blue-400 shrink-0" />,
      },
      {
        value: 'updatedAt',
        label: 'Recently Updated',
        sublabel: 'Sort by last modified',
        icon: <Calendar size={13} className="text-emerald-400 shrink-0" />,
      },
      {
        value: 'sequenceNumber',
        label: 'Entry ID',
        sublabel: 'Sequential order',
        icon: <Hash size={13} className="text-zinc-400 shrink-0" />,
      },
    ];

    for (const f of dataFields) {
      if (f.type === 'auto_id' || f.type === 'created_at' || f.type === 'updated_at') continue;
      const def = getFieldRegistryItem(f.type);
      const Icon = def.icon;
      base.push({
        value: `data.${f.key}`,
        label: f.label,
        sublabel: def.label,
        icon: <Icon size={13} className="shrink-0" style={{ color: accentColor }} />,
      });
    }
    return base;
  }, [dataFields, accentColor]);

  // Dynamically built Group By Options from module inputs with their Registry Icons
  const groupOptions = useMemo(() => {
    const list: Array<{
      key: string;
      label: string;
      sublabel: string;
      shortLabel: string;
      icon: React.ReactNode;
    }> = [
      {
        key: 'none',
        label: 'No Grouping',
        sublabel: 'Flat list or card view',
        shortLabel: 'None',
        icon: <List size={13} className="text-zinc-400 shrink-0" />,
      },
    ];

    for (const f of dataFields) {
      if (!GROUPABLE_FIELD_TYPES.has(f.type)) continue;
      const def = getFieldRegistryItem(f.type);
      const Icon = def.icon;
      list.push({
        key: f.key,
        label: f.label,
        sublabel: `Group by ${def.label.toLowerCase()}`,
        shortLabel: f.label,
        icon: <Icon size={13} className="shrink-0" style={{ color: accentColor }} />,
      });
    }
    return list;
  }, [dataFields, accentColor]);

  const activeGroupMeta =
    groupOptions.find((g) => g.key === groupBy) || groupOptions[0];
  const isSortGroupModified =
    sortBy !== 'createdAt' || sortDir !== 'desc' || groupBy !== 'none';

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
      className="rounded-2xl bg-[#111216] border border-[#27272A] p-2.5 sm:p-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Full-flex Search Bar */}
        <div className="relative flex-1 min-w-[200px] sm:min-w-[280px]">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search key, title, or fields..."
            className="w-full h-9 pl-9 pr-8 bg-[#0B0D12] border border-[#27272A] rounded-xl text-xs text-white placeholder-zinc-500 outline-none focus:border-zinc-500 transition-colors"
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

        {/* Right Controls: Icon-Only Filter + Icon-Only Sort & Group + List/Cards + Columns + Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          {/* 1. Icon-only Filter Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'filter' ? null : 'filter'))}
              className="relative h-9 w-9 flex items-center justify-center rounded-xl border bg-[#0B0D12] hover:bg-[#181A22] transition-colors cursor-pointer"
              style={{
                borderColor: filters.length > 0 || includeArchived ? accentColor : '#27272A',
                color: filters.length > 0 || includeArchived ? accentColor : '#A1A1AA',
              }}
              title="Filters"
              aria-label="Filters"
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
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="absolute right-0 top-full mt-2 z-[9980] w-80 p-3.5 rounded-2xl bg-[#14161C]/98 backdrop-blur-xl border border-[#27272A] shadow-2xl space-y-3"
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

          {/* 2. Icon-Only Sort & Group Button (Matching DefectsView UI) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'sort' ? null : 'sort'))}
              className="relative h-9 w-9 flex items-center justify-center rounded-xl border bg-[#0B0D12] hover:bg-[#181A22] transition-colors cursor-pointer"
              style={{
                borderColor: isSortGroupModified ? accentColor : '#27272A',
                color: isSortGroupModified ? accentColor : '#A1A1AA',
              }}
              title="Sort & Group options"
              aria-label="Sort & Group options"
            >
              <ArrowDownUp size={15} />
              {isSortGroupModified && (
                <span
                  className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: accentColor }}
                />
              )}
            </button>

            <AnimatePresence>
              {openMenu === 'sort' && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="absolute right-0 top-full mt-2 w-72 overflow-visible rounded-2xl bg-[#14161C]/98 backdrop-blur-xl border border-[#27272A] p-2.5 shadow-2xl z-[9980] space-y-2 text-left"
                >
                  {/* Header + Direction Quick Switch */}
                  <div className="flex items-center justify-between px-1.5 pb-1 border-b border-white/[0.06]">
                    <span className="text-xs font-semibold text-white">Sort &amp; Group</span>
                    <div className="flex items-center gap-1 bg-[#0B0C10] border border-[#27272A] rounded-lg p-0.5">
                      {(['desc', 'asc'] as const).map((dir) => (
                        <button
                          key={dir}
                          type="button"
                          onClick={() => onSortChange(sortBy, dir)}
                          className={`px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer transition-colors ${
                            sortDir === dir ? 'text-white' : 'text-zinc-500 hover:text-zinc-200'
                          }`}
                          style={
                            sortDir === dir
                              ? { backgroundColor: `${accentColor}28`, color: accentColor }
                              : undefined
                          }
                        >
                          {dir === 'desc' ? 'Desc' : 'Asc'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Section 1: Dynamic Sort Options with Registry Icons */}
                  <div className="px-1.5 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                    Sort Order ({sortOptions.length})
                  </div>
                  <div className="space-y-0.5 max-h-56 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-zinc-700">
                    {sortOptions.map((opt) => {
                      const isSelected = sortBy === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => onSortChange(opt.value, sortDir)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs transition-all cursor-pointer border ${
                            isSelected
                              ? 'font-medium shadow-sm'
                              : 'text-[#D4D4D8] border-transparent hover:bg-white/[0.06] hover:text-white'
                          }`}
                          style={
                            isSelected
                              ? {
                                  backgroundColor: `${accentColor}20`,
                                  borderColor: `${accentColor}40`,
                                  color: '#FFFFFF',
                                }
                              : undefined
                          }
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {opt.icon}
                            <div className="text-left min-w-0">
                              <div className="truncate font-medium text-white">{opt.label}</div>
                              <div className="text-[10px] text-zinc-500 truncate">{opt.sublabel}</div>
                            </div>
                          </div>
                          {isSelected && <Check size={12} style={{ color: accentColor }} className="shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="border-t border-[#27272A]/80" />

                  {/* Section 2: Group By with Dynamic Submenu Flyout */}
                  <div
                    className="relative"
                    onMouseEnter={() => setIsGroupHover(true)}
                    onMouseLeave={() => setIsGroupHover(false)}
                  >
                    <button
                      type="button"
                      onClick={() => setIsGroupHover((p) => !p)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-all cursor-pointer border ${
                        groupBy !== 'none'
                          ? 'font-medium'
                          : 'text-[#D4D4D8] border-transparent hover:bg-white/[0.06] hover:text-white'
                      }`}
                      style={
                        groupBy !== 'none'
                          ? {
                              backgroundColor: `${accentColor}18`,
                              borderColor: `${accentColor}35`,
                              color: '#FFFFFF',
                            }
                          : undefined
                      }
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Layers size={14} className="text-purple-400 shrink-0" />
                        <span className="font-semibold text-white">Group by</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-mono border truncate max-w-[100px]"
                          style={
                            groupBy !== 'none'
                              ? { borderColor: `${accentColor}50`, color: accentColor }
                              : { borderColor: '#3F3F46', color: '#A1A1AA' }
                          }
                        >
                          {activeGroupMeta.shortLabel}
                        </span>
                        <ChevronRight size={13} className="text-zinc-500" />
                      </div>
                    </button>

                    <AnimatePresence>
                      {isGroupHover && (
                        <motion.div
                          initial={{ opacity: 0, x: -6, scale: 0.97 }}
                          animate={{ opacity: 1, x: 0, scale: 1 }}
                          exit={{ opacity: 0, x: -6, scale: 0.97 }}
                          transition={{ duration: 0.14 }}
                          className="absolute right-full top-0 mr-2 w-60 rounded-2xl bg-[#14161C]/98 backdrop-blur-xl border border-[#27272A] p-2 shadow-2xl z-[9985] max-h-72 overflow-y-auto space-y-0.5 scrollbar-thin scrollbar-thumb-zinc-700"
                        >
                          <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                            Group By Field ({groupOptions.length - 1})
                          </div>
                          {groupOptions.map((g) => {
                            const active = groupBy === g.key;
                            return (
                              <button
                                key={g.key}
                                type="button"
                                onClick={() => {
                                  onGroupByChange(g.key);
                                  setIsGroupHover(false);
                                  setOpenMenu(null);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                                  active ? 'font-medium text-white' : 'text-zinc-300 hover:bg-white/[0.06]'
                                }`}
                                style={
                                  active ? { backgroundColor: `${accentColor}22`, color: '#FFFFFF' } : undefined
                                }
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {g.icon}
                                  <div className="text-left min-w-0">
                                    <div className="truncate font-medium">{g.label}</div>
                                    <div className="text-[10px] text-zinc-500 truncate">{g.sublabel}</div>
                                  </div>
                                </div>
                                {active && <Check size={12} style={{ color: accentColor }} className="shrink-0" />}
                              </button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Reset Button */}
                  {isSortGroupModified && (
                    <button
                      type="button"
                      onClick={() => {
                        onSortChange('createdAt', 'desc');
                        onGroupByChange('none');
                        setOpenMenu(null);
                      }}
                      className="w-full py-1.5 rounded-xl border border-[#27272A] bg-[#0B0C10] hover:bg-white/[0.05] text-[11px] font-medium text-zinc-300 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw size={11} />
                      <span>Reset to Default</span>
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 3. List / Cards Animated View Switcher */}
          <div className="relative h-9 p-1 rounded-xl bg-[#0B0D12] border border-[#27272A] flex items-center">
            {(['list', 'cards'] as const).map((m) => {
              const active = viewMode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => onViewModeChange(m)}
                  className={`relative z-10 h-7 w-7 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                  title={m === 'list' ? 'Table View' : 'Card Grid View'}
                >
                  {active && (
                    <motion.span
                      layoutId="customViewModePill"
                      className="absolute inset-0 rounded-lg bg-[#1C1E26] border border-[#2E313D] -z-10"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    />
                  )}
                  {m === 'list' ? <List size={14} /> : <LayoutGrid size={14} />}
                </button>
              );
            })}
          </div>

          {/* 4. Columns Visibility Chooser */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'columns' ? null : 'columns'))}
              className="h-9 w-9 flex items-center justify-center rounded-xl border border-[#27272A] bg-[#0B0D12] hover:bg-[#181A22] text-zinc-400 hover:text-white transition-colors cursor-pointer"
              title="Visible Columns"
            >
              <Columns3 size={14} />
            </button>

            <AnimatePresence>
              {openMenu === 'columns' && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  className="absolute right-0 top-full mt-2 z-[9980] w-64 p-3 rounded-2xl bg-[#14161C] border border-[#27272A] shadow-2xl space-y-2"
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

          {/* 5. Refresh */}
          <button
            type="button"
            onClick={onRefresh}
            className="h-9 w-9 flex items-center justify-center rounded-xl border border-[#27272A] bg-[#161820] hover:border-zinc-600 text-zinc-400 hover:text-white transition-colors cursor-pointer"
            title="Refresh Entries"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Active Filter / Group Chips Row */}
      {(filters.length > 0 || groupBy !== 'none') && (
        <div className="flex flex-wrap items-center gap-1.5">
          {groupBy !== 'none' && (
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border bg-[#111216] text-zinc-200"
              style={{ borderColor: `${accentColor}45` }}
            >
              <Layers size={11} style={{ color: accentColor }} />
              <span>Grouped by: {activeGroupMeta.label}</span>
              <button
                type="button"
                onClick={() => onGroupByChange('none')}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X size={11} />
              </button>
            </span>
          )}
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
      )}
    </div>
  );
};
