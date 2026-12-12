import React, { useMemo, useState } from 'react';
import {
  Archive,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  RotateCcw,
  Trash2,
} from 'lucide-react';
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
  viewMode?: 'list' | 'cards';
  groupBy?: string;
  onPageChange: (page: number) => void;
  onSelectEntry: (entry: CustomModuleEntryDTO) => void;
  onEditEntry: (entry: CustomModuleEntryDTO) => void;
  onToggleArchive: (entry: CustomModuleEntryDTO) => void;
  onDeleteEntry: (entry: CustomModuleEntryDTO) => void;
  onNavigateLink: (targetPath: string) => void;
}

interface EntryGroup {
  key: string;
  label: string;
  color?: string;
  items: CustomModuleEntryDTO[];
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
  viewMode = 'list',
  groupBy = 'none',
  onPageChange,
  onSelectEntry,
  onEditEntry,
  onToggleArchive,
  onDeleteEntry,
  onNavigateLink,
}) => {
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const fieldByKey = useMemo(() => new Map(fields.map((f) => [f.key, f])), [fields]);
  const userById = useMemo(() => new Map(projectUsers.map((u) => [String(u.id), u])), [projectUsers]);

  const columns = useMemo(
    () =>
      visibleColumns
        .map((key) => fieldByKey.get(key))
        .filter((f): f is CustomFieldSchema => Boolean(f)),
    [visibleColumns, fieldByKey]
  );

  const groupedEntries = useMemo<EntryGroup[]>(() => {
    if (!groupBy || groupBy === 'none') {
      return [{ key: '__all__', label: 'All Entries', items: entries }];
    }

    const groupField = fieldByKey.get(groupBy);
    const groupsMap = new Map<string, EntryGroup>();

    const resolveGroupMeta = (entry: CustomModuleEntryDTO): { key: string; label: string; color?: string } => {
      if (groupBy === 'createdBy') {
        const uid = entry.createdBy?.id;
        if (!uid) return { key: '__empty__', label: 'Unknown Author', color: '#71717a' };
        const name = entry.createdBy?.name || userById.get(String(uid))?.name || `User #${uid}`;
        return { key: String(uid), label: name };
      }

      const rawVal = entry.data?.[groupBy];
      if (
        rawVal === null ||
        rawVal === undefined ||
        rawVal === '' ||
        (Array.isArray(rawVal) && rawVal.length === 0)
      ) {
        return { key: '__empty__', label: 'Unassigned / Empty', color: '#71717a' };
      }

      const firstVal = Array.isArray(rawVal) ? rawVal[0] : rawVal;
      const valStr = String(firstVal);

      if (groupField) {
        if (groupField.type === 'checkbox' || groupField.type === 'toggle_switch') {
          const truthy = Boolean(rawVal);
          return {
            key: truthy ? 'true' : 'false',
            label: truthy ? 'Checked / Yes' : 'Unchecked / No',
            color: truthy ? '#10b981' : '#71717a',
          };
        }

        if (groupField.type === 'user_picker') {
          const u = userById.get(valStr);
          return { key: valStr, label: u ? u.name : `User #${valStr}` };
        }

        const refMeta = resolvedRefs[groupField.key]?.[valStr];
        if (refMeta) {
          return {
            key: valStr,
            label: refMeta.label,
            color: refMeta.color,
          };
        }

        const customOpt = groupField.config?.optionSource?.customOptions?.find(
          (o) => o.id === valStr
        );
        if (customOpt) {
          return {
            key: valStr,
            label: customOpt.label,
            color: customOpt.color,
          };
        }
      }

      return { key: valStr, label: valStr };
    };

    for (const entry of entries) {
      const meta = resolveGroupMeta(entry);
      const existing = groupsMap.get(meta.key);
      if (existing) {
        existing.items.push(entry);
      } else {
        groupsMap.set(meta.key, {
          key: meta.key,
          label: meta.label,
          color: meta.color,
          items: [entry],
        });
      }
    }

    return Array.from(groupsMap.values());
  }, [entries, groupBy, fieldByKey, userById, resolvedRefs]);

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (loading && entries.length === 0) {
    return (
      <div className="space-y-2.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-14 rounded-2xl bg-[#111216] border border-[#27272A] animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="p-12 rounded-2xl border border-[#27272A] bg-[#111216] text-center space-y-2 shadow-sm">
        <p className="text-sm font-semibold text-white">No entries match your view</p>
        <p className="text-xs text-zinc-400">
          Create a new entry or adjust search and filter criteria.
        </p>
      </div>
    );
  }

  const renderActionButtons = (entry: CustomModuleEntryDTO) => (
    <div
      className="inline-flex items-center gap-1"
      onClick={(e) => e.stopPropagation()}
    >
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
  );

  const renderTableSection = (groupItems: CustomModuleEntryDTO[]) => (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-[#27272A] bg-[#111216] text-[11px] font-semibold text-zinc-400">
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

        <tbody className="divide-y divide-[#27272A]/60">
          {groupItems.map((entry) => (
            <tr
              key={entry.id}
              onClick={() => onSelectEntry(entry)}
              className={`group hover:bg-white/[0.025] transition-colors cursor-pointer ${
                entry.isArchived ? 'opacity-60' : ''
              }`}
            >
              {!columns.some((c) => c.type === 'auto_id') && (
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <span
                    className="font-mono text-xs font-semibold"
                    style={{ color: accentColor }}
                  >
                    {entry.entryKey}
                  </span>
                </td>
              )}

              {columns.map((col) => {
                const def = getFieldRegistryItem(col.type);
                return (
                  <td key={col.key} className="px-4 py-3.5 align-middle text-xs">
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

              <td className="px-4 py-3.5 text-right whitespace-nowrap">
                {renderActionButtons(entry)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderCardsSection = (groupItems: CustomModuleEntryDTO[]) => {
    const cardFields = columns.filter((c) => c.type !== 'auto_id').slice(0, 4);
    return (
      <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {groupItems.map((entry) => (
          <div
            key={entry.id}
            onClick={() => onSelectEntry(entry)}
            className={`group rounded-xl border border-[#27272A] bg-[#141720] hover:border-white/20 hover:bg-[#171B26] p-4 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
              entry.isArchived ? 'opacity-60' : ''
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 font-mono text-[11px] font-semibold text-zinc-200">
                  {entry.entryKey}
                </span>
                <div className="opacity-80 group-hover:opacity-100 transition-opacity">
                  {renderActionButtons(entry)}
                </div>
              </div>

              {entry.title && (
                <h4 className="text-sm font-semibold text-white line-clamp-1">
                  {entry.title}
                </h4>
              )}

              <div className="space-y-2 pt-1">
                {cardFields.map((col) => {
                  const def = getFieldRegistryItem(col.type);
                  return (
                    <div key={col.key} className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-[11px] text-zinc-500 truncate">{col.label}</span>
                      <div className="min-w-0 max-w-[65%] truncate text-right">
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
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const isGrouped = Boolean(groupBy && groupBy !== 'none');

  return (
    <div className="rounded-2xl border border-[#27272A] bg-[#111216] overflow-hidden shadow-sm">
      {isGrouped ? (
        <div className="divide-y divide-[#27272A]">
          {groupedEntries.map((group) => {
            const collapsed = Boolean(collapsedGroups[group.key]);
            return (
              <div key={group.key}>
                <button
                  type="button"
                  onClick={() => toggleGroup(group.key)}
                  className="w-full px-4 py-3 bg-[#13151D]/90 hover:bg-[#181A24] flex items-center justify-between text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {collapsed ? (
                      <ChevronRight size={14} className="text-zinc-400 shrink-0" />
                    ) : (
                      <ChevronDown size={14} className="text-zinc-400 shrink-0" />
                    )}
                    {group.color && (
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: group.color }}
                      />
                    )}
                    <span className="text-xs font-semibold text-zinc-200 truncate">
                      {group.label}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-mono text-zinc-300">
                      {group.items.length}
                    </span>
                  </div>
                </button>
                {!collapsed &&
                  (viewMode === 'cards'
                    ? renderCardsSection(group.items)
                    : renderTableSection(group.items))}
              </div>
            );
          })}
        </div>
      ) : viewMode === 'cards' ? (
        renderCardsSection(entries)
      ) : (
        renderTableSection(entries)
      )}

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
