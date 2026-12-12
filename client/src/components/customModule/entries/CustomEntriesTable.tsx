import React from 'react';
import { Archive, ChevronLeft, ChevronRight, Edit3, Eye, RotateCcw, Trash2 } from 'lucide-react';
import { getFieldRegistryItem } from '../registry/fieldRegistry';
import type {
  CustomFieldSchema,
  CustomModuleEntryDTO,
  ProjectUserLite,
  ResolvedReferenceMeta,
} from '../../../types/customModule';

interface CustomEntriesTableProps {
  entries: CustomModuleEntryDTO[];
  fields: CustomFieldSchema[];
  visibleColumns: string[];
  resolvedRefs: Record<string, Record<string, ResolvedReferenceMeta>>;
  projectUsers: ProjectUserLite[];
  page: number;
  totalPages: number;
  total: number;
  loading: boolean;
  accentColor: string;
  onPageChange: (page: number) => void;
  onSelectEntry: (entry: CustomModuleEntryDTO) => void;
  onEditEntry: (entry: CustomModuleEntryDTO) => void;
  onToggleArchive: (entry: CustomModuleEntryDTO) => void;
  onDeleteEntry: (entry: CustomModuleEntryDTO) => void;
  onNavigateLink: (targetPath: string) => void;
}

export const CustomEntriesTable: React.FC<CustomEntriesTableProps> = ({
  entries,
  fields,
  visibleColumns,
  resolvedRefs,
  projectUsers,
  page,
  totalPages,
  total,
  loading,
  accentColor,
  onPageChange,
  onSelectEntry,
  onEditEntry,
  onToggleArchive,
  onDeleteEntry,
  onNavigateLink,
}) => {
  const fieldByKey = new Map(fields.map((f) => [f.key, f]));
  const columns = visibleColumns
    .map((key) => fieldByKey.get(key))
    .filter((f): f is CustomFieldSchema => Boolean(f));

  if (loading && entries.length === 0) {
    return (
      <div className="p-10 rounded-2xl border border-[#27272A] bg-[#101218] text-center text-xs text-zinc-400">
        Loading entries...
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="p-12 rounded-2xl border border-[#27272A] bg-[#101218] text-center space-y-2">
        <p className="text-sm font-medium text-zinc-200">No entries match your view</p>
        <p className="text-xs text-zinc-500">
          Create a new entry or adjust search and filter criteria.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#27272A] bg-[#101218] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#141720] border-b border-[#27272A] text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
            <tr>
              {!columns.some((c) => c.type === 'auto_id') && (
                <th className="px-4 py-3 whitespace-nowrap">Key</th>
              )}
              {columns.map((col) => (
                <th key={col.key} className="px-4 py-3 whitespace-nowrap">
                  {col.label}
                </th>
              ))}
              <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-white/[0.05]">
            {entries.map((entry) => (
              <tr
                key={entry.id}
                onClick={() => onSelectEntry(entry)}
                className={`group hover:bg-white/[0.03] transition-colors cursor-pointer ${
                  entry.isArchived ? 'opacity-60' : ''
                }`}
              >
                {!columns.some((c) => c.type === 'auto_id') && (
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 font-mono text-[11px] font-semibold text-zinc-200">
                      {entry.entryKey}
                    </span>
                  </td>
                )}

                {columns.map((col) => {
                  const def = getFieldRegistryItem(col.type);
                  return (
                    <td key={col.key} className="px-4 py-3 align-middle">
                      {def.renderDisplay({
                        field: col,
                        value: entry.data[col.key],
                        entry,
                        resolvedRefs,
                        projectUsers,
                        accentColor,
                        mode: 'table',
                        onNavigateLink,
                      })}
                    </td>
                  );
                })}

                <td
                  className="px-4 py-3 text-right whitespace-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSelectEntry(entry)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                      title="View details"
                    >
                      <Eye size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditEntry(entry)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                      title="Edit"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleArchive(entry)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-white/[0.06] cursor-pointer"
                      title={entry.isArchived ? 'Restore entry' : 'Archive entry'}
                    >
                      {entry.isArchived ? <RotateCcw size={14} /> : <Archive size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                      title="Delete permanently"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer Pagination */}
      <div className="px-4 py-3 border-t border-[#27272A] bg-[#13151C] flex items-center justify-between text-xs text-zinc-400">
        <span>
          Showing <strong className="text-zinc-200">{entries.length}</strong> of{' '}
          <strong className="text-zinc-200">{total}</strong>{' '}
          {total === 1 ? 'entry' : 'entries'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="p-1.5 rounded-lg border border-[#27272A] bg-[#0B0C10] hover:bg-white/[0.06] disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft size={14} />
          </button>
          <span className="font-mono text-[11px] text-zinc-300">
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="p-1.5 rounded-lg border border-[#27272A] bg-[#0B0C10] hover:bg-white/[0.06] disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
