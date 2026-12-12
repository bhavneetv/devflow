import React from 'react';
import { Archive, Edit3, RotateCcw, Trash2, X } from 'lucide-react';
import { getFieldRegistryItem } from '../registry/fieldRegistry';
import {
  CustomFieldSchema,
  CustomModuleEntryDTO,
  LAYOUT_FIELD_TYPES,
  ProjectUserLite,
  ResolvedReferenceMeta,
} from '../../../types/customModule';

interface EntryDetailDrawerProps {
  entry: CustomModuleEntryDTO;
  fields: CustomFieldSchema[];
  resolvedRefs: Record<string, Record<string, ResolvedReferenceMeta>>;
  projectUsers: ProjectUserLite[];
  accentColor: string;
  onClose: () => void;
  onEdit: () => void;
  onToggleArchive: () => void;
  onDelete: () => void;
  onNavigateLink: (targetPath: string) => void;
}

export const EntryDetailDrawer: React.FC<EntryDetailDrawerProps> = ({
  entry,
  fields,
  resolvedRefs,
  projectUsers,
  accentColor,
  onClose,
  onEdit,
  onToggleArchive,
  onDelete,
  onNavigateLink,
}) => {
  const orderedFields = [...fields].sort((a, b) => a.position - b.position);
  const schemaKeySet = new Set(fields.map((f) => f.key));
  const legacyEntries = Object.entries(entry.data || {}).filter(
    ([k, v]) => !schemaKeySet.has(k) && v !== null && v !== undefined && v !== ''
  );

  return (
    <div className="fixed inset-0 z-[9985] flex justify-end bg-black/65 backdrop-blur-sm">
      <div
        className="flex-1"
        onClick={onClose}
      />
      <div className="w-full max-w-2xl h-full bg-[#101218] border-l border-[#27272A] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="px-5 py-4 border-b border-[#27272A] bg-[#14161F] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold"
                style={{
                  backgroundColor: `${accentColor}20`,
                  color: accentColor,
                }}
              >
                {entry.entryKey}
              </span>
              {entry.isArchived && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-medium">
                  Archived
                </span>
              )}
            </div>
            <h3 className="text-base font-semibold text-white mt-1.5 break-words">
              {entry.title || entry.entryKey}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] bg-[#191C26] hover:bg-white/[0.08] text-xs font-medium text-white cursor-pointer"
            >
              <Edit3 size={13} />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={onToggleArchive}
              className="p-2 rounded-lg border border-[#27272A] bg-[#191C26] hover:text-amber-300 text-zinc-400 cursor-pointer"
              title={entry.isArchived ? 'Restore' : 'Archive'}
            >
              {entry.isArchived ? <RotateCcw size={14} /> : <Archive size={14} />}
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="p-2 rounded-lg border border-[#27272A] bg-[#191C26] hover:text-red-400 text-zinc-400 cursor-pointer"
              title="Delete permanently"
            >
              <Trash2 size={14} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {orderedFields.map((field) => {
              const def = getFieldRegistryItem(field.type);
              const isLayout = LAYOUT_FIELD_TYPES.has(field.type);
              const spanFull = isLayout || (field.width || 'full') === 'full';

              if (isLayout) {
                return (
                  <div key={field.id} className="md:col-span-2">
                    {def.renderInput({
                      projectId: entry.projectId,
                      submoduleId: entry.submoduleId,
                      field,
                      value: undefined,
                      onChange: () => {},
                      accentColor,
                      projectUsers,
                    })}
                  </div>
                );
              }

              return (
                <div
                  key={field.id}
                  className={`p-3 rounded-xl bg-[#0C0D12] border border-[#27272A]/80 ${
                    spanFull ? 'md:col-span-2' : 'md:col-span-1'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-medium text-zinc-400">
                      {field.label}
                    </span>
                    {field.isHidden && (
                      <span className="text-[10px] text-zinc-500 italic">Hidden field</span>
                    )}
                  </div>
                  {def.renderDisplay({
                    field,
                    value: entry.data[field.key],
                    entry,
                    resolvedRefs,
                    projectUsers,
                    accentColor,
                    mode: 'detail',
                    onNavigateLink,
                  })}
                </div>
              );
            })}
          </div>

          {legacyEntries.length > 0 && (
            <div className="pt-4 border-t border-white/[0.06] space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                Preserved Historical Fields (Removed From Current Schema)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {legacyEntries.map(([key, val]) => (
                  <div
                    key={key}
                    className="p-2.5 rounded-xl bg-[#0B0C10] border border-[#27272A]/60 text-xs"
                  >
                    <div className="font-mono text-[10px] text-zinc-500 mb-1">{key}</div>
                    <div className="text-zinc-300 break-words">
                      {typeof val === 'object' ? JSON.stringify(val) : String(val)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
