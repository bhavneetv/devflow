import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Layers, Plus, Sparkles } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { customModuleService } from '../../../services/customModule.service';
import { getAccentContrastColor, useAccentTheme } from '../../../services/accentTheme.service';
import { useToast } from '../../../context/ToastContext';
import { TestingPageHeader } from '../../testing/TestingPageHeader';
import { TerminalModuleLoader } from '../../common/TerminalModuleLoader';
import {
  CustomModuleDefinitionDTO,
  CustomModuleEntryDTO,
  CustomSummaryCard,
  LAYOUT_FIELD_TYPES,
  ProjectUserLite,
  ResolvedReferenceMeta,
  SummaryCardFilterRule,
  SummaryCardResult,
} from '../../../types/customModule';
import { SummaryCardsRow } from './SummaryCardsRow';
import { SummaryCardModal } from './SummaryCardModal';
import { CustomModuleToolbar } from './CustomModuleToolbar';
import { CustomEntriesTable } from './CustomEntriesTable';
import { DynamicEntryModal } from './DynamicEntryModal';
import { EntryDetailDrawer } from './EntryDetailDrawer';

interface CustomModuleWorkspaceProps {
  projectId: number;
  submodule: {
    id: number;
    moduleId: number;
    name: string;
    icon?: string | null;
    type: string;
  };
  parentModule?: {
    id: number;
    name: string;
  } | null;
}

export const CustomModuleWorkspace: React.FC<CustomModuleWorkspaceProps> = ({
  projectId,
  submodule,
  parentModule,
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { accentColor } = useAccentTheme();
  const { toast } = useToast();

  const [loadingDef, setLoadingDef] = useState(true);
  const [definition, setDefinition] = useState<CustomModuleDefinitionDTO | null>(null);
  const [projectUsers, setProjectUsers] = useState<ProjectUserLite[]>([]);

  // Summary state
  const [summaryResults, setSummaryResults] = useState<SummaryCardResult[]>([]);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<CustomSummaryCard | null>(null);

  // Entries list state
  const [entries, setEntries] = useState<CustomModuleEntryDTO[]>([]);
  const [resolvedRefs, setResolvedRefs] = useState<
    Record<string, Record<string, ResolvedReferenceMeta>>
  >({});
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [totalEntries, setTotalEntries] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<SummaryCardFilterRule[]>([]);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [groupBy, setGroupBy] = useState('none');
  const [viewMode, setViewMode] = useState<'list' | 'cards'>('list');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<string[]>([]);

  // Modals / Drawers
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<CustomModuleEntryDTO | null>(null);
  const [detailEntry, setDetailEntry] = useState<CustomModuleEntryDTO | null>(null);
  const [detailRefs, setDetailRefs] = useState<
    Record<string, Record<string, ResolvedReferenceMeta>>
  >({});

  const computeDefaultColumns = useCallback((def: CustomModuleDefinitionDTO): string[] => {
    if (def.viewConfig?.visibleColumns && def.viewConfig.visibleColumns.length > 0) {
      return def.viewConfig.visibleColumns;
    }
    return def.fields
      .filter((f) => !LAYOUT_FIELD_TYPES.has(f.type) && !f.isHidden)
      .sort((a, b) => a.position - b.position)
      .slice(0, 6)
      .map((f) => f.key);
  }, []);

  const loadBootstrap = useCallback(async () => {
    setLoadingDef(true);
    const res = await customModuleService.getDefinition(projectId, submodule.id);
    if (res.success && res.data) {
      setDefinition(res.data.definition);
      setProjectUsers(res.data.projectUsers || []);
      setVisibleColumns(computeDefaultColumns(res.data.definition));
      if (res.data.definition.viewConfig?.sortBy) {
        setSortBy(res.data.definition.viewConfig.sortBy);
      }
      if (res.data.definition.viewConfig?.sortDir) {
        setSortDir(res.data.definition.viewConfig.sortDir);
      }
      if (res.data.definition.viewConfig?.groupBy) {
        setGroupBy(res.data.definition.viewConfig.groupBy);
      }
    } else {
      toast.error(res.error || 'Failed to load module definition');
    }
    setLoadingDef(false);
  }, [projectId, submodule.id, computeDefaultColumns, toast]);

  const loadSummary = useCallback(async () => {
    const res = await customModuleService.getSummary(projectId, submodule.id);
    if (res.success && res.data) {
      setSummaryResults(res.data.results || []);
    }
  }, [projectId, submodule.id]);

  const loadEntries = useCallback(async () => {
    setLoadingEntries(true);
    const res = await customModuleService.listEntries(projectId, submodule.id, {
      search: search.trim() || undefined,
      includeArchived,
      sortBy,
      sortDir,
      page,
      limit: definition?.viewConfig?.pageSize || 20,
      filters,
    });
    if (res.success && res.data) {
      setEntries(res.data.items);
      setTotalEntries(res.data.total);
      setTotalPages(res.data.totalPages);
      setResolvedRefs(res.data.resolvedRefs || {});
    }
    setLoadingEntries(false);
  }, [
    projectId,
    submodule.id,
    search,
    includeArchived,
    sortBy,
    sortDir,
    page,
    filters,
    definition?.viewConfig?.pageSize,
  ]);

  useEffect(() => {
    setPage(1);
    setFilters([]);
    setSearch('');
    setDetailEntry(null);
    loadBootstrap();
    loadSummary();
  }, [loadBootstrap, loadSummary]);

  useEffect(() => {
    if (definition) {
      loadEntries();
    }
  }, [definition, loadEntries]);

  // Deep-link ?entry=<id> support (e.g. clicking module_link chip)
  useEffect(() => {
    const entryParam = searchParams.get('entry');
    if (!entryParam || !definition) return;
    const entryId = parseInt(entryParam, 10);
    if (!Number.isFinite(entryId)) return;

    (async () => {
      const res = await customModuleService.getEntry(projectId, submodule.id, entryId);
      if (res.success && res.data) {
        setDetailEntry(res.data.entry);
        setDetailRefs(res.data.resolvedRefs || {});
      }
    })();
  }, [searchParams, definition, projectId, submodule.id]);

  const handlePersistSummaryCards = async (nextCards: CustomSummaryCard[]) => {
    const normalized = nextCards.map((c, idx) => ({ ...c, position: idx }));
    const res = await customModuleService.updateSummaryCards(
      projectId,
      submodule.id,
      normalized
    );
    if (res.success && res.data) {
      setDefinition((prev) =>
        prev ? { ...prev, summaryCards: res.data!.summaryCards } : prev
      );
      setSummaryResults(res.data.results);
      toast.success('Summary cards updated');
    } else {
      toast.error(res.error || 'Failed to update summary cards');
    }
  };

  const handleVisibleColumnsChange = async (cols: string[]) => {
    setVisibleColumns(cols);
    if (!definition) return;
    await customModuleService.saveDefinition(projectId, submodule.id, {
      viewConfig: { ...definition.viewConfig, visibleColumns: cols, sortBy, sortDir },
    });
  };

  const handleEntrySaved = async (saved: CustomModuleEntryDTO) => {
    setEntryModalOpen(false);
    setEditingEntry(null);
    toast.success(editingEntry ? `Updated ${saved.entryKey}` : `Created ${saved.entryKey}`);
    await Promise.all([loadEntries(), loadSummary()]);
    if (detailEntry && detailEntry.id === saved.id) {
      const fresh = await customModuleService.getEntry(projectId, submodule.id, saved.id);
      if (fresh.success && fresh.data) {
        setDetailEntry(fresh.data.entry);
        setDetailRefs(fresh.data.resolvedRefs || {});
      }
    }
  };

  const handleToggleArchive = async (entry: CustomModuleEntryDTO) => {
    const res = await customModuleService.updateEntry(projectId, submodule.id, entry.id, {
      isArchived: !entry.isArchived,
    });
    if (res.success && res.data) {
      toast.success(entry.isArchived ? `Restored ${entry.entryKey}` : `Archived ${entry.entryKey}`);
      if (detailEntry?.id === entry.id) {
        setDetailEntry(res.data.entry);
      }
      loadEntries();
      loadSummary();
    }
  };

  const handleDeleteEntry = async (entry: CustomModuleEntryDTO) => {
    const res = await customModuleService.deleteEntry(projectId, submodule.id, entry.id);
    if (res.success) {
      toast.success(`Deleted ${entry.entryKey}`);
      if (detailEntry?.id === entry.id) {
        setDetailEntry(null);
      }
      loadEntries();
      loadSummary();
    } else {
      toast.error(res.error || 'Failed to delete entry');
    }
  };

  const openDetail = async (entry: CustomModuleEntryDTO) => {
    setDetailEntry(entry);
    setDetailRefs(resolvedRefs);
    const res = await customModuleService.getEntry(projectId, submodule.id, entry.id);
    if (res.success && res.data) {
      setDetailEntry(res.data.entry);
      setDetailRefs(res.data.resolvedRefs || {});
    }
  };

  if (loadingDef || !definition) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <TerminalModuleLoader name={submodule.name} />
      </div>
    );
  }

  const activeCardFilter = filters.length === 1 ? filters[0] : null;

  const contrastTextColor = getAccentContrastColor(accentColor);

  return (
    <div className="p-4 sm:p-6 max-w-[1680px] mx-auto space-y-5">
      <TestingPageHeader
        projectId={projectId}
        activeKey="custom"
        title={submodule.name}
        description={
          parentModule?.name
            ? `${parentModule.name} • ${definition.entryPrefix} Custom Module (${definition.fields.length} fields)`
            : `${definition.entryPrefix} Custom Module`
        }
        hideIcon
        hideCategory
        hideBadge
        showTabs={false}
        actions={
          <button
            type="button"
            onClick={() => {
              setEditingEntry(null);
              setEntryModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-md hover:brightness-110 transition-all cursor-pointer"
            style={{ backgroundColor: accentColor, color: contrastTextColor }}
          >
            <Plus className="w-4 h-4" />
            <span>New Entry</span>
          </button>
        }
      />

      {/* Top Metric Summary Cards Row (full width, matching predefined modules) */}
      <SummaryCardsRow
        mode="kpi"
        cards={definition.summaryCards}
        results={summaryResults}
        activeFilter={activeCardFilter}
        onCardFilterToggle={(rule) => {
          setPage(1);
          setFilters(rule ? [rule] : []);
        }}
        onAddCard={() => {
          setEditingCard(null);
          setCardModalOpen(true);
        }}
        onEditCard={(card) => {
          setEditingCard(card);
          setCardModalOpen(true);
        }}
        onDeleteCard={(cardId) => {
          handlePersistSummaryCards(
            definition.summaryCards.filter((c) => c.id !== cardId)
          );
        }}
        onMoveCard={(cardId, dir) => {
          const sorted = [...definition.summaryCards].sort(
            (a, b) => a.position - b.position
          );
          const idx = sorted.findIndex((c) => c.id === cardId);
          const target = idx + dir;
          if (idx < 0 || target < 0 || target >= sorted.length) return;
          const [moved] = sorted.splice(idx, 1);
          sorted.splice(target, 0, moved);
          handlePersistSummaryCards(sorted);
        }}
        accentColor={accentColor}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-9 min-w-0 space-y-4">
          <CustomModuleToolbar
            fields={definition.fields}
            visibleColumns={visibleColumns}
            onVisibleColumnsChange={handleVisibleColumnsChange}
            search={search}
            onSearchChange={(q) => {
              setPage(1);
              setSearch(q);
            }}
            filters={filters}
            onFiltersChange={(rules) => {
              setPage(1);
              setFilters(rules);
            }}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={(nextBy, nextDir) => {
              setSortBy(nextBy);
              setSortDir(nextDir);
            }}
            groupBy={groupBy}
            onGroupByChange={(nextGroup) => setGroupBy(nextGroup)}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            includeArchived={includeArchived}
            onIncludeArchivedChange={(val) => {
              setPage(1);
              setIncludeArchived(val);
            }}
            onRefresh={() => {
              loadEntries();
              loadSummary();
            }}
            onCreateEntry={() => {
              setEditingEntry(null);
              setEntryModalOpen(true);
            }}
            accentColor={accentColor}
          />

          <CustomEntriesTable
            entries={entries}
            fields={definition.fields}
            visibleColumns={visibleColumns}
            resolvedRefs={resolvedRefs}
            projectUsers={projectUsers}
            page={page}
            totalPages={totalPages}
            total={totalEntries}
            loading={loadingEntries}
            accentColor={accentColor}
            viewMode={viewMode}
            groupBy={groupBy}
            onPageChange={setPage}
            onSelectEntry={openDetail}
            onEditEntry={(e) => {
              setEditingEntry(e);
              setEntryModalOpen(true);
            }}
            onToggleArchive={handleToggleArchive}
            onDeleteEntry={handleDeleteEntry}
            onNavigateLink={(path) => navigate(path)}
          />
        </div>

        <aside className="xl:col-span-3 space-y-4">
          {/* Module Overview Card */}
          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white uppercase tracking-wider">
                <Layers className="w-3.5 h-3.5" style={{ color: accentColor }} />
                <span>Module Overview</span>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 font-mono text-[10px] font-semibold text-zinc-300">
                {definition.entryPrefix}
              </span>
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300">Entries Loaded</span>
                  <span className="font-mono text-zinc-200 font-semibold">
                    {entries.length} / {totalEntries}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#1C1E26] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${totalEntries > 0 ? Math.min(100, Math.round((entries.length / totalEntries) * 100)) : 0}%`,
                      backgroundColor: accentColor,
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-1 border-t border-[#27272A]/70">
                <span>Configured Fields</span>
                <span className="font-mono text-zinc-200">{definition.fields.length}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Visible Columns</span>
                <span className="font-mono text-zinc-200">{visibleColumns.length}</span>
              </div>
            </div>
          </div>

          {/* Quick Actions Card */}
          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-4 sm:p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
              Quick Actions
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingEntry(null);
                  setEntryModalOpen(true);
                }}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-xl bg-[#161820] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" style={{ color: accentColor }} />
                <span className="text-[10px] font-medium">New Entry</span>
                <span className="text-[9px] font-mono text-zinc-500">{definition.entryPrefix}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingCard(null);
                  setCardModalOpen(true);
                }}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-xl bg-[#161820] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white transition-all cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-zinc-400" />
                <span className="text-[10px] font-medium">Summary Card</span>
                <span className="text-[9px] font-mono text-zinc-500">
                  {definition.summaryCards.length} active
                </span>
              </button>
            </div>
          </div>

          {/* Distribution Summary Cards (select_breakdown) */}
          <SummaryCardsRow
            mode="breakdown"
            cards={definition.summaryCards}
            results={summaryResults}
            activeFilter={activeCardFilter}
            onCardFilterToggle={(rule) => {
              setPage(1);
              setFilters(rule ? [rule] : []);
            }}
            onAddCard={() => {
              setEditingCard(null);
              setCardModalOpen(true);
            }}
            onEditCard={(card) => {
              setEditingCard(card);
              setCardModalOpen(true);
            }}
            onDeleteCard={(cardId) => {
              handlePersistSummaryCards(
                definition.summaryCards.filter((c) => c.id !== cardId)
              );
            }}
            onMoveCard={(cardId, dir) => {
              const sorted = [...definition.summaryCards].sort(
                (a, b) => a.position - b.position
              );
              const idx = sorted.findIndex((c) => c.id === cardId);
              const target = idx + dir;
              if (idx < 0 || target < 0 || target >= sorted.length) return;
              const [moved] = sorted.splice(idx, 1);
              sorted.splice(target, 0, moved);
              handlePersistSummaryCards(sorted);
            }}
            accentColor={accentColor}
          />
        </aside>
      </div>

      {cardModalOpen && (
        <SummaryCardModal
          initialCard={editingCard}
          fields={definition.fields}
          accentColor={accentColor}
          onClose={() => {
            setCardModalOpen(false);
            setEditingCard(null);
          }}
          onSave={(card) => {
            setCardModalOpen(false);
            setEditingCard(null);
            const exists = definition.summaryCards.some((c) => c.id === card.id);
            const nextList = exists
              ? definition.summaryCards.map((c) => (c.id === card.id ? card : c))
              : [...definition.summaryCards, { ...card, position: definition.summaryCards.length }];
            handlePersistSummaryCards(nextList);
          }}
        />
      )}

      <AnimatePresence>
        {entryModalOpen && (
          <DynamicEntryModal
            projectId={projectId}
            submoduleId={submodule.id}
            entryPrefix={definition.entryPrefix}
            fields={definition.fields}
            projectUsers={projectUsers}
            initialEntry={editingEntry}
            initialResolvedRefs={editingEntry ? resolvedRefs : undefined}
            accentColor={accentColor}
            onClose={() => {
              setEntryModalOpen(false);
              setEditingEntry(null);
            }}
            onSaved={handleEntrySaved}
          />
        )}
      </AnimatePresence>

      {detailEntry && (
        <EntryDetailDrawer
          entry={detailEntry}
          fields={definition.fields}
          resolvedRefs={detailRefs}
          projectUsers={projectUsers}
          accentColor={accentColor}
          onClose={() => {
            setDetailEntry(null);
            if (searchParams.has('entry')) {
              searchParams.delete('entry');
              setSearchParams(searchParams, { replace: true });
            }
          }}
          onEdit={() => {
            setEditingEntry(detailEntry);
            setEntryModalOpen(true);
          }}
          onToggleArchive={() => handleToggleArchive(detailEntry)}
          onDelete={() => handleDeleteEntry(detailEntry)}
          onNavigateLink={(path) => navigate(path)}
        />
      )}
    </div>
  );
};
