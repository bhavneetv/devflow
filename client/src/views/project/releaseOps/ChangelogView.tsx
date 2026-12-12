import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Archive,
  ArrowUpDown,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit3,
  Globe,
  History,
  LayoutGrid,
  List,
  ListFilter,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Wrench,
  X,
} from 'lucide-react';
import { releaseOpsService } from '../../../services/releaseOps.service';
import { useAccentTheme } from '../../../services/accentTheme.service';
import { useToast } from '../../../context/ToastContext';
import { useNavigation } from '../../../context/NavigationContext';
import { confirmDeleteSwal } from '../../../lib/confirmAlert';
import { AnimatedSelect, type SelectOption } from '../../../components/settings/AnimatedSelect';
import { CustomCheckbox } from '../../../components/common/CustomCheckbox';
import { UserAvatar } from '../../../components/common/UserAvatar';
import { TestingPageHeader } from '../../../components/testing/TestingPageHeader';
import {
  ChangelogTypeBadge,
  ChangelogVisibilityBadge,
  formatReleaseDate,
} from './ReleaseOpsBadges';
import { ChangelogModal } from './ChangelogModal';
import { ChangelogDrawer } from './ChangelogDrawer';
import type { ChangelogEntryItem, ReleaseOpsMetaData } from '../../../types/releaseOps';

interface ChangelogViewProps {
  projectId?: number;
  submoduleId?: number;
  title?: string;
}

type ChangelogGroupBy = 'none' | 'version' | 'changeType' | 'visibility';

const GROUP_OPTIONS: Array<{
  key: ChangelogGroupBy;
  label: string;
  sublabel: string;
  shortLabel: string;
  icon: React.ReactNode;
}> = [
  { key: 'none', label: 'No Grouping', sublabel: 'Flat list or card view', shortLabel: 'None', icon: <List size={13} className="text-zinc-400" /> },
  { key: 'version', label: 'Release Version', sublabel: 'Group entries by version', shortLabel: 'Version', icon: <Tag size={13} className="text-indigo-400" /> },
  { key: 'changeType', label: 'Change Type', sublabel: 'Added, Fixed, Changed', shortLabel: 'Type', icon: <Sparkles size={13} className="text-emerald-400" /> },
  { key: 'visibility', label: 'Audience', sublabel: 'Public vs Internal entries', shortLabel: 'Visibility', icon: <Globe size={13} className="text-cyan-400" /> },
];

const SORT_OPTIONS: Array<{
  key: string;
  label: string;
  sublabel: string;
  icon: React.ReactNode;
}> = [
  { key: 'entryDate:desc', label: 'Newest First', sublabel: 'Latest changelog date first', icon: <Calendar size={13} className="text-emerald-400" /> },
  { key: 'entryDate:asc', label: 'Oldest First', sublabel: 'Earliest changelog date first', icon: <Calendar size={13} className="text-zinc-400" /> },
  { key: 'version:desc', label: 'Version (Descending)', sublabel: 'Latest version first', icon: <Tag size={13} className="text-indigo-400" /> },
  { key: 'changeType:asc', label: 'Type (Added/Changed/Fixed)', sublabel: 'Group by change type', icon: <Sparkles size={13} className="text-cyan-400" /> },
  { key: 'updatedAt:desc', label: 'Recently Updated', sublabel: 'Most recent first', icon: <Clock size={13} className="text-amber-400" /> },
];

const TYPE_FILTER_OPTIONS: SelectOption[] = [
  { value: 'ALL', label: 'All Types' },
  { value: 'Added', label: 'Added' },
  { value: 'Fixed', label: 'Fixed' },
  { value: 'Changed', label: 'Changed' },
];

const VISIBILITY_FILTER_OPTIONS: SelectOption[] = [
  { value: 'ALL', label: 'All Audiences' },
  { value: 'Public', label: 'Public' },
  { value: 'Internal', label: 'Internal' },
];

const DEFAULT_META: ReleaseOpsMetaData = {
  members: [],
  devTasks: [],
  releases: [],
  gitRepositories: [],
  environments: [],
};

export const ChangelogView: React.FC<ChangelogViewProps> = ({
  projectId: propProjectId,
  submoduleId: propSubmoduleId,
  title: propTitle,
}) => {
  const { id, submoduleId: routeSubId } = useParams<{ id: string; submoduleId?: string }>();
  const projectId = propProjectId || Number(id);
  const submoduleId = propSubmoduleId || (routeSubId ? Number(routeSubId) : undefined);
  const [searchParams] = useSearchParams();
  const { accentColor, contrastTextColor } = useAccentTheme();
  const { toast } = useToast();
  const { projectModules } = useNavigation();

  const dynamicSubmoduleName = useMemo(() => {
    if (propTitle) return propTitle;
    if (submoduleId) {
      for (const mod of projectModules || []) {
        const sub = mod.submodules?.find((s) => s.id === submoduleId);
        if (sub?.name) return sub.name;
      }
    }
    return 'Changelog';
  }, [propTitle, submoduleId, projectModules]);

  const [entries, setEntries] = useState<ChangelogEntryItem[]>([]);
  const [meta, setMeta] = useState<ReleaseOpsMetaData>(DEFAULT_META);
  const [canManage, setCanManage] = useState(true);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'list' | 'cards'>('list');
  const [groupBy, setGroupBy] = useState<ChangelogGroupBy>('version');
  const [sortValue, setSortValue] = useState('entryDate:desc');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Filters
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [filterType, setFilterType] = useState('ALL');
  const [filterVisibility, setFilterVisibility] = useState('ALL');
  const [filterVersion, setFilterVersion] = useState('ALL');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Popovers
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isSortGroupOpen, setIsSortGroupOpen] = useState(false);
  const [isGroupByHovered, setIsGroupByHovered] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const sortGroupRef = useRef<HTMLDivElement>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ChangelogEntryItem | null>(null);
  const [drawerEntryId, setDrawerEntryId] = useState<number | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) setIsFilterOpen(false);
      if (sortGroupRef.current && !sortGroupRef.current.contains(e.target as Node)) {
        setIsSortGroupOpen(false);
        setIsGroupByHovered(false);
      }
    };
    if (isFilterOpen || isSortGroupOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isFilterOpen, isSortGroupOpen]);

  const loadData = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    const [sortBy, sortDir] = sortValue.split(':');
    const [metaRes, listRes] = await Promise.all([
      releaseOpsService.getMeta(projectId),
      releaseOpsService.listChangelog(projectId, {
        submoduleId,
        search: search || undefined,
        changeType: filterType !== 'ALL' ? filterType : undefined,
        visibility: filterVisibility !== 'ALL' ? filterVisibility : undefined,
        version: filterVersion !== 'ALL' ? filterVersion : undefined,
        includeArchived,
        sortBy,
        sortDir: (sortDir === 'asc' ? 'asc' : 'desc') as 'asc' | 'desc',
      }),
    ]);

    if (metaRes.success && metaRes.data) {
      setMeta(metaRes.data.meta);
      setCanManage(metaRes.data.canManage);
    }
    if (listRes.success && listRes.data) {
      setEntries(listRes.data.items);
      setSelectedIds([]);
    } else {
      toast.error(listRes.error || 'Failed to load changelog');
    }
    setLoading(false);
  }, [projectId, submoduleId, search, filterType, filterVisibility, filterVersion, includeArchived, sortValue, toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Metrics
  const totalCount = entries.length;
  const addedCount = entries.filter((e) => e.changeType === 'Added').length;
  const fixedCount = entries.filter((e) => e.changeType === 'Fixed').length;
  const changedCount = entries.filter((e) => e.changeType === 'Changed').length;
  const publicCount = entries.filter((e) => e.visibility === 'Public').length;
  const internalCount = entries.filter((e) => e.visibility === 'Internal').length;
  const publicPct = totalCount > 0 ? Math.round((publicCount / totalCount) * 100) : 100;
  const addedPct = totalCount > 0 ? Math.round((addedCount / totalCount) * 100) : 0;
  const fixedPct = totalCount > 0 ? Math.round((fixedCount / totalCount) * 100) : 0;
  const changedPct = totalCount > 0 ? Math.round((changedCount / totalCount) * 100) : 0;

  const versionFilterOptions: SelectOption[] = useMemo(() => {
    const versions = Array.from(
      new Set([
        ...entries.map((e) => e.version),
        ...meta.releases.map((r) => r.version),
      ])
    );
    return [{ value: 'ALL', label: 'All Versions' }, ...versions.map((v) => ({ value: v, label: v }))];
  }, [entries, meta.releases]);

  const versionPills = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of entries) map.set(e.version, (map.get(e.version) || 0) + 1);
    return Array.from(map.entries()).map(([version, count]) => ({ version, count }));
  }, [entries]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filterType !== 'ALL') count++;
    if (filterVisibility !== 'ALL') count++;
    if (filterVersion !== 'ALL') count++;
    if (includeArchived) count++;
    return count;
  }, [filterType, filterVisibility, filterVersion, includeArchived]);

  const isSortGroupModified = sortValue !== 'entryDate:desc' || groupBy !== 'version';

  const handleResetFilters = () => {
    setFilterType('ALL');
    setFilterVisibility('ALL');
    setFilterVersion('ALL');
    setIncludeArchived(false);
    setSearch('');
  };

  const activeGroupMeta = useMemo(
    () => GROUP_OPTIONS.find((g) => g.key === groupBy) || GROUP_OPTIONS[0],
    [groupBy]
  );

  const groupedEntries = useMemo(() => {
    if (groupBy === 'none') return null;
    const map = new Map<string, { key: string; label: string; color?: string; items: ChangelogEntryItem[] }>();
    const getOrInit = (key: string, label: string, color?: string) => {
      if (!map.has(key)) map.set(key, { key, label, color, items: [] });
      return map.get(key)!;
    };

    for (const item of entries) {
      if (groupBy === 'version') {
        getOrInit(`ver-${item.version}`, item.version, accentColor).items.push(item);
      } else if (groupBy === 'changeType') {
        const col =
          item.changeType === 'Added'
            ? '#10B981'
            : item.changeType === 'Fixed'
            ? '#F43F5E'
            : '#06B6D4';
        getOrInit(`type-${item.changeType}`, item.changeType, col).items.push(item);
      } else if (groupBy === 'visibility') {
        const col = item.visibility === 'Public' ? '#6366F1' : '#71717A';
        getOrInit(`vis-${item.visibility}`, item.visibility, col).items.push(item);
      }
    }
    return Array.from(map.values());
  }, [entries, groupBy, accentColor]);

  const toggleAll = () => {
    if (selectedIds.length === entries.length) setSelectedIds([]);
    else setSelectedIds(entries.map((e) => e.id));
  };

  const toggleOne = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkAction = async (
    action: 'archive' | 'unarchive' | 'type' | 'visibility',
    extra?: { changeType?: string; visibility?: string }
  ) => {
    if (!selectedIds.length) return;
    const res = await releaseOpsService.bulkChangelog(projectId, {
      ids: selectedIds,
      action,
      ...extra,
    });
    if (res.success) {
      toast.success(`Updated ${res.data?.updatedCount || selectedIds.length} changelog entries`);
      void loadData();
    } else {
      toast.error(res.error || 'Bulk action failed');
    }
  };

  const renderTableRows = (items: ChangelogEntryItem[]) => {
    const allInGrpSelected = items.length > 0 && items.every((e) => selectedIds.includes(e.id));
    const someInGrpSelected = items.some((e) => selectedIds.includes(e.id));

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#0B0D12]/80 text-zinc-400 border-b border-[#27272A]">
            <tr>
              <th className="px-4 py-3 w-10">
                <CustomCheckbox
                  checked={allInGrpSelected}
                  indeterminate={!allInGrpSelected && someInGrpSelected}
                  accentColor={accentColor}
                  size="sm"
                  onChange={(checked) => {
                    if (checked) {
                      const toAdd = items.map((e) => e.id).filter((id) => !selectedIds.includes(id));
                      setSelectedIds((prev) => [...prev, ...toAdd]);
                    } else {
                      setSelectedIds((prev) => prev.filter((id) => !items.some((e) => e.id === id)));
                    }
                  }}
                />
              </th>
              <th className="px-4 py-3">Key &amp; Description</th>
              <th className="px-4 py-3">Version</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Visibility</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#27272A]/70">
            {items.map((item) => (
              <tr
                key={item.id}
                onClick={() => setDrawerEntryId(item.id)}
                className={`hover:bg-white/[0.03] transition-colors cursor-pointer ${
                  item.isArchived ? 'opacity-55' : ''
                }`}
              >
                <td className="px-4 py-3 w-10" onClick={(e) => e.stopPropagation()}>
                  <CustomCheckbox
                    checked={selectedIds.includes(item.id)}
                    onChange={() => toggleOne(item.id)}
                    accentColor={accentColor}
                    size="sm"
                    stopPropagation
                  />
                </td>
                <td className="px-4 py-3 max-w-lg">
                  <div className="flex items-start gap-2">
                    <span className="font-mono text-[11px] font-semibold shrink-0 mt-0.5" style={{ color: accentColor }}>
                      {item.entryKey}
                    </span>
                    <span className="text-white line-clamp-2 leading-relaxed">{item.description}</span>
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-[11px] font-semibold text-zinc-200 whitespace-nowrap">
                  {item.version}
                </td>
                <td className="px-4 py-3">
                  <ChangelogTypeBadge type={item.changeType} />
                </td>
                <td className="px-4 py-3">
                  <ChangelogVisibilityBadge visibility={item.visibility} />
                </td>
                <td className="px-4 py-3 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                  {formatReleaseDate(item.entryDate)}
                </td>
                <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="inline-flex items-center gap-1">
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEntry(item);
                          setModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                        title="Edit Entry"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={async () => {
                          const confirmed = await confirmDeleteSwal({
                            title: item.isArchived ? `Restore ${item.entryKey}?` : `Archive ${item.entryKey}?`,
                            text: item.isArchived ? 'Restores entry.' : 'Archives entry.',
                            confirmText: item.isArchived ? 'Restore' : 'Archive',
                          });
                          if (!confirmed) return;
                          const res = await releaseOpsService.updateChangelog(projectId, item.id, {
                            isArchived: !item.isArchived,
                          });
                          if (res.success) {
                            toast.success(item.isArchived ? 'Restored' : 'Archived');
                            void loadData();
                          }
                        }}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-white/10 cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderCardGrid = (items: ChangelogEntryItem[]) => (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
      {items.map((item) => (
        <div
          key={item.id}
          onClick={() => setDrawerEntryId(item.id)}
          className="rounded-2xl bg-[#111216] border border-[#27272A] hover:border-zinc-500 p-4 space-y-3 cursor-pointer transition-all shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold" style={{ color: accentColor }}>
                {item.entryKey}
              </span>
              <span className="text-xs font-mono font-semibold text-zinc-300">{item.version}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ChangelogTypeBadge type={item.changeType} />
              <ChangelogVisibilityBadge visibility={item.visibility} />
            </div>
          </div>

          <p className="text-xs text-zinc-200 line-clamp-3 leading-relaxed">{item.description}</p>

          <div className="flex items-center justify-between pt-2 border-t border-[#27272A]/70 text-[11px] text-zinc-400">
            <div className="flex items-center gap-1.5">
              {item.createdBy && (
                <>
                  <UserAvatar user={item.createdBy} size="xs" />
                  <span className="text-zinc-300 truncate max-w-[100px]">{item.createdBy.name}</span>
                </>
              )}
            </div>
            <span className="font-mono text-[10.5px] text-zinc-500">{formatReleaseDate(item.entryDate)}</span>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="p-4 sm:p-6 max-w-[1680px] mx-auto space-y-5">
      <TestingPageHeader
        projectId={projectId}
        activeKey="changelog"
        title={dynamicSubmoduleName}
        description="Maintain a public or internal list of changes across versions tagged as Added, Fixed, or Changed."
        hideIcon
        hideCategory
        hideBadge
        showTabs={false}
        actions={
          canManage ? (
            <button
              type="button"
              onClick={() => {
                setEditingEntry(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-md hover:brightness-110 transition-all cursor-pointer"
              style={{ backgroundColor: accentColor, color: contrastTextColor }}
            >
              <Plus className="w-4 h-4" />
              <span>Add Entry</span>
            </button>
          ) : null
        }
      />

      {/* Top 5 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
          >
            <History className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Total Changes</div>
            <div className="text-xl font-bold text-white mt-0.5">{totalCount}</div>
            <div className="text-[10px] text-zinc-500 truncate">{versionPills.length} versions</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
            <Plus className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Added</div>
            <div className="text-xl font-bold text-emerald-400 mt-0.5">{addedCount}</div>
            <div className="text-[10px] text-zinc-500 truncate">{addedPct}% of changes</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
            <Wrench className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Fixed</div>
            <div className="text-xl font-bold text-rose-400 mt-0.5">{fixedCount}</div>
            <div className="text-[10px] text-zinc-500 truncate">{fixedPct}% of changes</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center shrink-0">
            <RefreshCw className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Changed</div>
            <div className="text-xl font-bold text-cyan-400 mt-0.5">{changedCount}</div>
            <div className="text-[10px] text-zinc-500 truncate">{changedPct}% of changes</div>
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Public Share</div>
            <div className="text-xl font-bold text-indigo-400 mt-0.5">{publicPct}%</div>
            <div className="text-[10px] text-zinc-500 truncate">
              {publicCount} public · {internalCount} internal
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-9 space-y-3.5">
          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-2.5 sm:p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex-1 min-w-[200px] sm:min-w-[280px] relative">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search CHG-001, version, description..."
                  className="w-full h-9 bg-[#0B0D12] border border-[#27272A] rounded-xl pl-9 pr-8 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Filter Button */}
                <div ref={filterRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setIsFilterOpen((prev) => !prev);
                      setIsSortGroupOpen(false);
                      setIsGroupByHovered(false);
                    }}
                    className={`relative w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                      activeFilterCount > 0
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-white shadow-sm'
                        : isFilterOpen
                        ? 'bg-[#181A22] border-zinc-500 text-white'
                        : 'bg-[#111216] border-[#27272A] text-zinc-400 hover:text-white hover:border-zinc-600'
                    }`}
                  >
                    <ListFilter size={15} style={activeFilterCount > 0 ? { color: accentColor } : undefined} />
                    {activeFilterCount > 0 && (
                      <span
                        className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full text-[9.5px] font-mono font-bold flex items-center justify-center border border-[#111216]"
                        style={{ backgroundColor: accentColor, color: contrastTextColor }}
                      >
                        {activeFilterCount}
                      </span>
                    )}
                  </button>

                  <AnimatePresence>
                    {isFilterOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.97 }}
                        transition={{ duration: 0.16 }}
                        className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 w-[340px] sm:w-[370px] rounded-2xl bg-[#12141C] border border-[#27272A] shadow-2xl z-50 overflow-visible text-xs"
                      >
                        <div className="flex items-center justify-between px-4 py-3 border-b border-[#27272A] bg-[#161824] rounded-t-2xl">
                          <div className="flex items-center gap-2">
                            <ListFilter className="w-4 h-4" style={{ color: accentColor }} />
                            <span className="font-semibold text-white">Filter Changelog</span>
                          </div>
                          {activeFilterCount > 0 && (
                            <button
                              type="button"
                              onClick={handleResetFilters}
                              className="text-[11px] font-mono text-zinc-400 hover:text-white underline cursor-pointer"
                            >
                              Reset all
                            </button>
                          )}
                        </div>

                        <div className="p-4 space-y-3 overflow-visible">
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-medium text-zinc-400 mb-1">Type</label>
                              <AnimatedSelect
                                options={TYPE_FILTER_OPTIONS}
                                value={filterType}
                                onChange={setFilterType}
                                dropdownMinWidth="w-full"
                                accentColor={accentColor}
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-zinc-400 mb-1">Visibility</label>
                              <AnimatedSelect
                                options={VISIBILITY_FILTER_OPTIONS}
                                value={filterVisibility}
                                onChange={setFilterVisibility}
                                dropdownMinWidth="w-full"
                                dropdownAlign="right"
                                accentColor={accentColor}
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-zinc-400 mb-1">Version</label>
                            <AnimatedSelect
                              options={versionFilterOptions}
                              value={filterVersion}
                              onChange={setFilterVersion}
                              dropdownMinWidth="w-full"
                              dropdownPosition="top"
                              accentColor={accentColor}
                            />
                          </div>
                        </div>

                        <div className="px-4 py-2.5 border-t border-[#27272A] bg-[#161824] rounded-b-2xl flex items-center justify-between">
                          <CustomCheckbox
                            checked={includeArchived}
                            onChange={setIncludeArchived}
                            label="Include Archived"
                            accentColor={accentColor}
                            size="sm"
                          />
                          <button
                            type="button"
                            onClick={() => setIsFilterOpen(false)}
                            className="px-4 py-1.5 rounded-xl text-xs font-semibold shadow-md hover:brightness-110 cursor-pointer"
                            style={{ backgroundColor: accentColor, color: contrastTextColor }}
                          >
                            Apply
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Sort & Group Button */}
                <div ref={sortGroupRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSortGroupOpen((prev) => !prev);
                      setIsFilterOpen(false);
                      setIsGroupByHovered(false);
                    }}
                    className={`relative w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                      isSortGroupModified
                        ? 'bg-purple-500/15 border-purple-500/40 text-white shadow-sm'
                        : isSortGroupOpen
                        ? 'bg-[#181A22] border-zinc-500 text-white'
                        : 'bg-[#111216] border-[#27272A] text-zinc-400 hover:text-white hover:border-zinc-600'
                    }`}
                  >
                    <ArrowUpDown size={15} style={isSortGroupModified ? { color: accentColor } : undefined} />
                    {isSortGroupModified && (
                      <span
                        className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-[#111216]"
                        style={{ backgroundColor: accentColor }}
                      />
                    )}
                  </button>

                  <AnimatePresence>
                    {isSortGroupOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.97 }}
                        transition={{ duration: 0.16 }}
                        className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-[#12141C] border border-[#27272A] shadow-2xl z-50 text-xs overflow-visible"
                      >
                        <div className="px-3.5 py-2.5 border-b border-[#27272A] bg-[#161824] rounded-t-2xl flex items-center justify-between">
                          <span className="font-semibold text-white">Sort &amp; Group</span>
                          <span className="text-[10px] font-mono text-zinc-400">{activeGroupMeta.shortLabel}</span>
                        </div>
                        <div className="p-2 space-y-1">
                          <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                            Sort Order
                          </div>
                          {SORT_OPTIONS.map((opt) => {
                            const active = sortValue === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => setSortValue(opt.key)}
                                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                                  active ? 'bg-white/[0.08] text-white' : 'text-zinc-300 hover:bg-white/[0.04]'
                                }`}
                              >
                                <div className="flex items-center gap-2.5">
                                  {opt.icon}
                                  <div>
                                    <div className="font-medium leading-tight">{opt.label}</div>
                                    <div className="text-[10px] text-zinc-500">{opt.sublabel}</div>
                                  </div>
                                </div>
                                {active && <Check size={13} style={{ color: accentColor }} />}
                              </button>
                            );
                          })}
                        </div>

                        <div className="border-t border-[#27272A] p-2 relative">
                          <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                            Group By
                          </div>
                          <div
                            onMouseEnter={() => setIsGroupByHovered(true)}
                            onMouseLeave={() => setIsGroupByHovered(false)}
                            className="relative"
                          >
                            <button
                              type="button"
                              onClick={() => setIsGroupByHovered((p) => !p)}
                              className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl bg-[#181A24] hover:bg-white/[0.06] text-white cursor-pointer"
                            >
                              <div className="flex items-center gap-2">
                                {activeGroupMeta.icon}
                                <span className="font-medium">{activeGroupMeta.label}</span>
                              </div>
                              <ChevronRight size={13} className="text-zinc-400" />
                            </button>

                            <AnimatePresence>
                              {isGroupByHovered && (
                                <motion.div
                                  initial={{ opacity: 0, x: 6 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: 6 }}
                                  transition={{ duration: 0.14 }}
                                  className="sm:absolute sm:left-full sm:top-0 sm:ml-2 mt-1 sm:mt-0 w-full sm:w-64 rounded-2xl bg-[#12141C] border border-[#27272A] shadow-2xl p-2 space-y-1 z-50"
                                >
                                  {GROUP_OPTIONS.map((grp) => {
                                    const active = groupBy === grp.key;
                                    return (
                                      <button
                                        key={grp.key}
                                        type="button"
                                        onClick={() => {
                                          setGroupBy(grp.key);
                                          setIsGroupByHovered(false);
                                        }}
                                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                                          active ? 'bg-white/[0.08] text-white' : 'text-zinc-300 hover:bg-white/[0.04]'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2.5">
                                          {grp.icon}
                                          <div>
                                            <div className="font-medium leading-tight">{grp.label}</div>
                                            <div className="text-[10px] text-zinc-500">{grp.sublabel}</div>
                                          </div>
                                        </div>
                                        {active && <Check size={13} style={{ color: accentColor }} />}
                                      </button>
                                    );
                                  })}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>

                        <div className="border-t border-[#27272A] p-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSortValue('entryDate:desc');
                              setGroupBy('version');
                              setIsSortGroupOpen(false);
                            }}
                            className="w-full py-1.5 rounded-xl text-center text-zinc-400 hover:text-white hover:bg-white/[0.05] cursor-pointer"
                          >
                            Reset to Default
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* View Mode */}
                <div className="flex items-center rounded-xl bg-[#0B0D12] border border-[#27272A] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      viewMode === 'list' ? 'bg-white/10 text-white' : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    <List className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      viewMode === 'cards' ? 'bg-white/10 text-white' : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="w-9 h-9 rounded-xl bg-[#111216] border border-[#27272A] text-zinc-400 hover:text-white hover:border-zinc-600 flex items-center justify-center cursor-pointer"
                  title="Refresh"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {selectedIds.length > 0 && canManage && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#27272A] text-xs">
                <span className="text-zinc-300 font-medium">{selectedIds.length} selected</span>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => void handleBulkAction('visibility', { visibility: 'Public' })}
                    className="px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 cursor-pointer"
                  >
                    Make Public
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBulkAction('visibility', { visibility: 'Internal' })}
                    className="px-2.5 py-1 rounded-lg bg-zinc-700/40 text-zinc-300 border border-zinc-600 cursor-pointer"
                  >
                    Make Internal
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBulkAction('archive')}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 cursor-pointer"
                  >
                    Archive
                  </button>
                </div>
              </div>
            )}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-2xl bg-[#111216] border border-[#27272A] animate-pulse" />
              ))}
            </div>
          ) : entries.length === 0 ? (
            <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-12 text-center space-y-3">
              <History className="w-10 h-10 mx-auto text-zinc-600" />
              <h3 className="text-sm font-semibold text-white">No changelog entries yet</h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Publish your first Added, Fixed, or Changed item so stakeholders can track what shipped in each version.
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingEntry(null);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-md cursor-pointer"
                  style={{ backgroundColor: accentColor, color: contrastTextColor }}
                >
                  <Plus className="w-4 h-4" />
                  Add First Entry
                </button>
              )}
            </div>
          ) : groupedEntries ? (
            <div className="space-y-3.5">
              {groupedEntries.map((grp) => {
                const isCollapsed = Boolean(collapsedGroups[grp.key]);
                return (
                  <div key={grp.key} className="rounded-2xl bg-[#111216] border border-[#27272A] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setCollapsedGroups((prev) => ({ ...prev, [grp.key]: !prev[grp.key] }))}
                      className="w-full px-4 py-3 bg-[#151720] border-b border-[#27272A] flex items-center justify-between text-xs cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        {isCollapsed ? <ChevronRight className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: grp.color || accentColor }} />
                        <span className="font-semibold font-mono text-white">{grp.label}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/5 text-zinc-400">
                          {grp.items.length}
                        </span>
                      </div>
                    </button>
                    {!isCollapsed && (
                      <div className={viewMode === 'cards' ? 'p-4' : ''}>
                        {viewMode === 'list' ? renderTableRows(grp.items) : renderCardGrid(grp.items)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : viewMode === 'list' ? (
            <div className="rounded-2xl bg-[#111216] border border-[#27272A] overflow-hidden shadow-sm">
              {renderTableRows(entries)}
            </div>
          ) : (
            renderCardGrid(entries)
          )}
        </div>

        {/* Right 3-col Telemetry Sidebar */}
        <aside className="xl:col-span-3 space-y-4">
          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" style={{ color: accentColor }} />
                <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Change Mix</h3>
              </div>
              <span
                className="text-xs font-mono font-bold px-2 py-0.5 rounded-md"
                style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
              >
                {totalCount}
              </span>
            </div>

            <div className="space-y-3">
              {[
                { label: 'Added', pct: addedPct, count: addedCount, color: 'bg-emerald-400' },
                { label: 'Fixed', pct: fixedPct, count: fixedCount, color: 'bg-rose-400' },
                { label: 'Changed', pct: changedPct, count: changedCount, color: 'bg-cyan-400' },
              ].map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-300">{row.label}</span>
                    <span className="font-mono text-zinc-200 font-semibold">
                      {row.count} ({row.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#1C1E26] overflow-hidden">
                    <div className={`h-full rounded-full ${row.color}`} style={{ width: `${row.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-4 sm:p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-2">
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingEntry(null);
                    setModalOpen(true);
                  }}
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-xl bg-[#161820] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" style={{ color: accentColor }} />
                  <span className="text-[10px] font-medium">Add Entry</span>
                </button>
              )}
              <button
                type="button"
                onClick={toggleAll}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-xl bg-[#161820] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400" />
                <span className="text-[10px] font-medium">
                  {selectedIds.length === entries.length && entries.length > 0 ? 'Clear All' : 'Select All'}
                </span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-4 sm:p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Versions Covered</h3>
            <div className="flex flex-wrap gap-1.5">
              {versionPills.length === 0 ? (
                <p className="text-[11px] text-zinc-500">No versions yet.</p>
              ) : (
                versionPills.map((v) => (
                  <button
                    key={v.version}
                    type="button"
                    onClick={() =>
                      setFilterVersion(filterVersion === v.version ? 'ALL' : v.version)
                    }
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#161820] border border-[#27272A] text-[11px] cursor-pointer hover:border-zinc-500"
                  >
                    <span className="font-mono text-zinc-200">{v.version}</span>
                    <span className="font-mono text-zinc-500 font-semibold">{v.count}</span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-4 sm:p-5 shadow-sm space-y-2.5">
            <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Audience Split</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFilterVisibility(filterVisibility === 'Public' ? 'ALL' : 'Public')}
                className="p-2.5 rounded-xl bg-[#161820] border border-[#27272A] hover:border-indigo-500/40 text-left cursor-pointer"
              >
                <div className="flex items-center gap-1.5 text-[11px] text-indigo-300 font-medium">
                  <Globe className="w-3.5 h-3.5" /> Public
                </div>
                <div className="text-base font-bold text-white mt-0.5">{publicCount}</div>
              </button>
              <button
                type="button"
                onClick={() => setFilterVisibility(filterVisibility === 'Internal' ? 'ALL' : 'Internal')}
                className="p-2.5 rounded-xl bg-[#161820] border border-[#27272A] hover:border-zinc-500 text-left cursor-pointer"
              >
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-300 font-medium">
                  <Lock className="w-3.5 h-3.5" /> Internal
                </div>
                <div className="text-base font-bold text-white mt-0.5">{internalCount}</div>
              </button>
            </div>
          </div>
        </aside>
      </div>

      <ChangelogModal
        projectId={projectId}
        projectSubmoduleId={submoduleId}
        isOpen={modalOpen}
        editingEntry={editingEntry}
        meta={meta}
        onClose={() => {
          setModalOpen(false);
          setEditingEntry(null);
        }}
        onSaved={() => void loadData()}
      />

      <ChangelogDrawer
        projectId={projectId}
        entryId={drawerEntryId}
        canManage={canManage}
        onClose={() => setDrawerEntryId(null)}
        onEdit={(detail) => {
          setDrawerEntryId(null);
          setEditingEntry(detail);
          setModalOpen(true);
        }}
        onChanged={() => void loadData()}
      />
    </div>
  );
};
