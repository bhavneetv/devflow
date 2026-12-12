import React, { useMemo } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { CustomCheckbox } from '../../common/CustomCheckbox';
import { AnimatedSelect, SelectOption } from '../../settings/AnimatedSelect';
import { getFieldRegistryItem } from '../registry/fieldRegistry';
import {
  CustomFieldSchema,
  CustomModuleViewConfig,
  LAYOUT_FIELD_TYPES,
} from '../../../types/customModule';

interface IndexColumnRowProps {
  field: CustomFieldSchema;
  checked: boolean;
  idx: number;
  total: number;
  accentColor: string;
  onToggle: (checked: boolean) => void;
  onMove: (dir: -1 | 1) => void;
}

const IndexColumnRow: React.FC<IndexColumnRowProps> = ({
  field,
  checked,
  idx,
  total,
  accentColor,
  onToggle,
  onMove,
}) => {
  const dragControls = useDragControls();
  const def = getFieldRegistryItem(field.type);
  const Icon = def.icon;

  return (
    <Reorder.Item
      value={field.key}
      dragListener={false}
      dragControls={dragControls}
      layout="position"
      transition={{ layout: { type: 'spring', stiffness: 460, damping: 34, mass: 0.8 } }}
      whileDrag={{ scale: 1.015, zIndex: 30, boxShadow: '0 10px 26px rgba(0,0,0,0.45)' }}
      className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border transition-colors select-none ${
        checked
          ? 'bg-[#12151F] border-[#27272A]'
          : 'bg-[#0C0D12] border-[#27272A]/60 opacity-65'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            dragControls.start(e);
          }}
          className="p-0.5 text-zinc-500 hover:text-zinc-200 cursor-grab active:cursor-grabbing shrink-0 touch-none"
          title="Drag to reorder column"
        >
          <GripVertical size={14} />
        </button>

        <CustomCheckbox
          checked={checked}
          onChange={onToggle}
          accentColor={accentColor}
          size="sm"
          stopPropagation
        />

        <div
          className="w-6 h-6 rounded-md flex items-center justify-center bg-[#181B25] border border-white/[0.06] shrink-0"
          style={{ color: accentColor }}
        >
          <Icon size={12} />
        </div>

        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="text-xs font-medium text-white truncate">{field.label}</div>
          <div className="text-[10px] font-mono text-zinc-500 truncate">
            {def.label} • {field.key}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-0.5 shrink-0">
        <span className="text-[10px] font-mono text-zinc-500 mr-1">
          {checked ? `#${idx + 1}` : 'Hidden'}
        </span>
        <button
          type="button"
          disabled={idx === 0}
          onClick={() => onMove(-1)}
          className="p-1 rounded text-zinc-500 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 cursor-pointer"
          title="Move left / up"
        >
          <ArrowUp size={12} />
        </button>
        <button
          type="button"
          disabled={idx === total - 1}
          onClick={() => onMove(1)}
          className="p-1 rounded text-zinc-500 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 cursor-pointer"
          title="Move right / down"
        >
          <ArrowDown size={12} />
        </button>
      </div>
    </Reorder.Item>
  );
};

interface IndexOrderPanelProps {
  fields: CustomFieldSchema[];
  viewConfig: CustomModuleViewConfig;
  onChangeViewConfig: (next: CustomModuleViewConfig) => void;
  accentColor: string;
}

export const IndexOrderPanel: React.FC<IndexOrderPanelProps> = ({
  fields,
  viewConfig,
  onChangeViewConfig,
  accentColor,
}) => {
  const dataFields = useMemo(
    () =>
      [...fields]
        .filter((f) => !LAYOUT_FIELD_TYPES.has(f.type))
        .sort((a, b) => a.position - b.position),
    [fields]
  );

  const fieldMap = useMemo(
    () => new Map(dataFields.map((f) => [f.key, f])),
    [dataFields]
  );

  const visibleCols = useMemo(() => {
    const raw = viewConfig.visibleColumns;
    if (raw && raw.length > 0) {
      return raw.filter((k) => fieldMap.has(k));
    }
    return dataFields.filter((f) => !f.isHidden).slice(0, 6).map((f) => f.key);
  }, [viewConfig.visibleColumns, fieldMap, dataFields]);

  const visibleSet = useMemo(() => new Set(visibleCols), [visibleCols]);

  // Combined ordered keys: visible first in user order, then remaining hidden fields
  const orderedKeys = useMemo(() => {
    const rest = dataFields.map((f) => f.key).filter((k) => !visibleSet.has(k));
    return [...visibleCols, ...rest];
  }, [visibleCols, visibleSet, dataFields]);

  const handleReorderAll = (nextKeys: string[]) => {
    const nextVisible = nextKeys.filter((k) => visibleSet.has(k));
    onChangeViewConfig({ ...viewConfig, visibleColumns: nextVisible });
  };

  const handleToggleColumn = (key: string, show: boolean) => {
    const nextVisible = show
      ? orderedKeys.filter((k) => k === key || visibleSet.has(k))
      : visibleCols.filter((k) => k !== key);
    onChangeViewConfig({ ...viewConfig, visibleColumns: nextVisible });
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= orderedKeys.length) return;
    const copy = [...orderedKeys];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    handleReorderAll(copy);
  };

  const sortOptions: SelectOption[] = [
    { value: 'createdAt', label: 'Created Date' },
    { value: 'updatedAt', label: 'Updated Date' },
    { value: 'sequenceNumber', label: 'Entry ID' },
    { value: 'title', label: 'Title' },
    ...dataFields
      .filter((f) => f.type !== 'auto_id' && f.type !== 'created_at' && f.type !== 'updated_at')
      .map((f) => ({ value: `data.${f.key}`, label: f.label })),
  ];

  const groupableOptions: SelectOption[] = [
    { value: 'none', label: 'No Default Grouping' },
    ...dataFields
      .filter((f) =>
        [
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
        ].includes(f.type)
      )
      .map((f) => ({ value: f.key, label: f.label })),
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left: Ordered Columns */}
      <div className="lg:col-span-7 p-3.5 rounded-2xl bg-[#0D0E13] border border-[#27272A] space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-xs font-semibold text-white">Index Table Columns & Order</h4>
            <p className="text-[11px] text-zinc-500">
              Drag or use arrows to set how columns appear in the module index.
            </p>
          </div>
          <span className="text-[10px] font-mono text-zinc-400">
            {visibleCols.length} / {dataFields.length} shown
          </span>
        </div>

        <div className="max-h-[420px] overflow-y-auto pr-1 space-y-1.5 scrollbar-thin scrollbar-thumb-zinc-800">
          <Reorder.Group
            axis="y"
            values={orderedKeys}
            onReorder={handleReorderAll}
            className="space-y-1.5"
          >
            {orderedKeys.map((key, idx) => {
              const fld = fieldMap.get(key);
              if (!fld) return null;
              return (
                <IndexColumnRow
                  key={key}
                  field={fld}
                  checked={visibleSet.has(key)}
                  idx={idx}
                  total={orderedKeys.length}
                  accentColor={accentColor}
                  onToggle={(next) => handleToggleColumn(key, next)}
                  onMove={(dir) => handleMove(idx, dir)}
                />
              );
            })}
          </Reorder.Group>
        </div>
      </div>

      {/* Right: Default Index Sort & Grouping */}
      <div className="lg:col-span-5 p-4 rounded-2xl bg-[#101218] border border-[#27272A] space-y-4">
        <h4 className="text-xs font-semibold text-white pb-2 border-b border-white/[0.06]">
          Default Index Ordering & Grouping
        </h4>

        <div>
          <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
            Default Sort Field
          </label>
          <AnimatedSelect
            value={viewConfig.sortBy || 'createdAt'}
            onChange={(val) => onChangeViewConfig({ ...viewConfig, sortBy: val })}
            options={sortOptions}
            accentColor={accentColor}
            dropdownMinWidth="w-full"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
            Default Sort Direction
          </label>
          <div className="grid grid-cols-2 gap-1.5 bg-[#0B0C10] p-1 rounded-xl border border-[#27272A]">
            {[
              { id: 'desc', label: 'Newest / Z → A' },
              { id: 'asc', label: 'Oldest / A → Z' },
            ].map((dir) => (
              <button
                key={dir.id}
                type="button"
                onClick={() =>
                  onChangeViewConfig({ ...viewConfig, sortDir: dir.id as 'asc' | 'desc' })
                }
                className={`py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  (viewConfig.sortDir || 'desc') === dir.id
                    ? 'bg-white/10 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {dir.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
            Default Group By
          </label>
          <AnimatedSelect
            value={viewConfig.groupBy || 'none'}
            onChange={(val) => onChangeViewConfig({ ...viewConfig, groupBy: val })}
            options={groupableOptions}
            accentColor={accentColor}
            dropdownMinWidth="w-full"
          />
        </div>
      </div>
    </div>
  );
};
