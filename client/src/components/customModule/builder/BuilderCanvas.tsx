import React from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Lock,
  Trash2,
} from 'lucide-react';
import { getFieldRegistryItem } from '../registry/fieldRegistry';
import type { CustomFieldSchema } from '../../../types/customModule';

interface BuilderFieldRowProps {
  field: CustomFieldSchema;
  idx: number;
  total: number;
  isSelected: boolean;
  accentColor: string;
  onSelect: () => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onToggleHidden: () => void;
  onDelete: () => void;
}

const BuilderFieldRow: React.FC<BuilderFieldRowProps> = ({
  field,
  idx,
  total,
  isSelected,
  accentColor,
  onSelect,
  onMove,
  onDuplicate,
  onToggleHidden,
  onDelete,
}) => {
  const dragControls = useDragControls();
  const def = getFieldRegistryItem(field.type);
  const Icon = def.icon;

  return (
    <Reorder.Item
      value={field}
      dragListener={false}
      dragControls={dragControls}
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: field.isHidden ? 0.6 : 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{
        layout: { type: 'spring', stiffness: 460, damping: 34, mass: 0.8 },
        duration: 0.18,
      }}
      whileDrag={{
        scale: 1.02,
        zIndex: 40,
        boxShadow: '0 14px 32px rgba(0,0,0,0.55)',
      }}
      onClick={onSelect}
      className={`group relative flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition-colors cursor-pointer select-none ${
        isSelected
          ? 'bg-[#161924]'
          : 'bg-[#111218] border-[#27272A] hover:border-zinc-600'
      }`}
      style={
        isSelected
          ? {
              borderColor: accentColor,
              boxShadow: `0 0 0 1px ${accentColor}40`,
            }
          : undefined
      }
    >
      <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            dragControls.start(e);
          }}
          onClick={(e) => e.stopPropagation()}
          className="p-0.5 text-zinc-500 hover:text-zinc-200 cursor-grab active:cursor-grabbing shrink-0 touch-none"
          title="Drag to reorder"
          aria-label="Drag to reorder"
        >
          <GripVertical size={14} />
        </button>

        <div
          className="w-7 h-7 rounded-lg flex items-center justify-center border border-white/[0.08] bg-[#181B25] shrink-0"
          style={{ color: accentColor }}
        >
          <Icon size={14} />
        </div>

        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
            <span className="text-xs font-semibold text-white truncate">
              {field.type === 'divider' ? 'Horizontal Divider' : field.label}
            </span>
            {field.config?.required && (
              <span className="px-1 py-0.2 rounded bg-red-500/15 text-red-300 text-[9.5px] font-medium shrink-0">
                Req
              </span>
            )}
            {field.isTitleField && (
              <span
                className="px-1 py-0.2 rounded text-[9.5px] font-medium shrink-0"
                style={{
                  backgroundColor: `${accentColor}20`,
                  color: accentColor,
                }}
              >
                Title
              </span>
            )}
            {field.isHidden && (
              <span className="px-1 py-0.2 rounded bg-zinc-700/50 text-zinc-300 text-[9.5px] shrink-0">
                Hidden
              </span>
            )}
            {def.isReadOnly && (
              <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-white/[0.06] text-zinc-400 text-[9.5px] shrink-0">
                <Lock size={8} /> Auto
              </span>
            )}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5 truncate whitespace-nowrap">
            {def.label}
            {!def.isLayout && (
              <>
                {' • '}
                <span className="font-mono">{field.key}</span>
                {' • '}
                <span className="capitalize">{field.width || 'full'}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Accessibility + Quick Action Controls */}
      <div
        className="flex items-center gap-0.5 shrink-0 pl-1"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={idx === 0}
          onClick={() => onMove(-1)}
          className="p-1 rounded-md text-zinc-500 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 cursor-pointer"
          title="Move up"
          aria-label="Move field up"
        >
          <ArrowUp size={12} />
        </button>
        <button
          type="button"
          disabled={idx === total - 1}
          onClick={() => onMove(1)}
          className="p-1 rounded-md text-zinc-500 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 cursor-pointer"
          title="Move down"
          aria-label="Move field down"
        >
          <ArrowDown size={12} />
        </button>
        <button
          type="button"
          onClick={onDuplicate}
          className="p-1 rounded-md text-zinc-500 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          title="Duplicate field"
        >
          <Copy size={12} />
        </button>
        {!def.isLayout && (
          <button
            type="button"
            onClick={onToggleHidden}
            className="p-1 rounded-md text-zinc-500 hover:text-amber-300 hover:bg-white/[0.06] cursor-pointer"
            title={field.isHidden ? 'Show field on form' : 'Hide field (preserves entry data)'}
          >
            {field.isHidden ? <EyeOff size={12} /> : <Eye size={12} />}
          </button>
        )}
        <button
          type="button"
          onClick={onDelete}
          className="p-1 rounded-md text-zinc-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
          title="Remove field (keeps existing entry data safe)"
        >
          <Trash2 size={12} />
        </button>
      </div>
    </Reorder.Item>
  );
};

interface BuilderCanvasProps {
  fields: CustomFieldSchema[];
  selectedFieldId: string | null;
  onSelectField: (id: string) => void;
  onReorderFields: (reordered: CustomFieldSchema[]) => void;
  onMoveField: (idx: number, dir: -1 | 1) => void;
  onDuplicateField: (idx: number) => void;
  onToggleHidden: (idx: number) => void;
  onDeleteField: (idx: number) => void;
  accentColor: string;
}

export const BuilderCanvas: React.FC<BuilderCanvasProps> = ({
  fields,
  selectedFieldId,
  onSelectField,
  onReorderFields,
  onMoveField,
  onDuplicateField,
  onToggleHidden,
  onDeleteField,
  accentColor,
}) => {
  if (fields.length === 0) {
    return (
      <div className="h-full min-h-[340px] flex flex-col items-center justify-center p-8 border border-dashed border-[#27272A] rounded-2xl bg-[#0D0E13] text-center">
        <p className="text-sm font-medium text-zinc-300">No fields configured yet</p>
        <p className="text-xs text-zinc-500 mt-1 max-w-xs">
          Click any input or layout element in the Field Library on the left to start designing your module schema.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Reorder.Group
        axis="y"
        values={fields}
        onReorder={(next) =>
          onReorderFields(next.map((f, i) => ({ ...f, position: i })))
        }
        className="space-y-2"
      >
        {fields.map((field, idx) => (
          <BuilderFieldRow
            key={field.id}
            field={field}
            idx={idx}
            total={fields.length}
            isSelected={field.id === selectedFieldId}
            accentColor={accentColor}
            onSelect={() => onSelectField(field.id)}
            onMove={(dir) => onMoveField(idx, dir)}
            onDuplicate={() => onDuplicateField(idx)}
            onToggleHidden={() => onToggleHidden(idx)}
            onDelete={() => onDeleteField(idx)}
          />
        ))}
      </Reorder.Group>
    </div>
  );
};
