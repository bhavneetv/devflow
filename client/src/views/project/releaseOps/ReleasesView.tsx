import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Archive,
  ArrowDownAZ,
  ArrowUpDown,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit3,
  GitBranch,
  GitPullRequest,
  Layers,
  LayoutGrid,
  List,
  ListFilter,
  Plus,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  User,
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
import { ReleaseStatusBadge, formatReleaseDate } from './ReleaseOpsBadges';
import { ReleaseModal } from './ReleaseModal';
import { ReleaseDrawer } from './ReleaseDrawer';
import type {
  ProjectReleaseDetail,
  ProjectReleaseItem,
  ReleaseOpsMetaData,
} from '../../../types/releaseOps';

interface ReleasesViewProps {
  projectId?: number;
  submoduleId?: number;
  title?: string;
}

type ReleaseGroupBy = 'none' | 'status' | 'manager' | 'month';

const GROUP_OPTIONS: Array<{
  key: ReleaseGroupBy;
  label: string;
  sublabel: string;
  shortLabel: string;
  icon: React.ReactNode;
}> = [
  { key: 'none', label: 'No Grouping', sublabel: 'Flat list or card view', shortLabel: 'None', icon: <List size={13} className="text-zinc-400" /> },
  { key: 'status', label: 'Release Status', sublabel: 'Planned, In Progress, Released', shortLabel: 'Status', icon: <Clock size={13} className="text-purple-400" /> },
  { key: 'manager', label: 'Release Manager', sublabel: 'Group by release owner', shortLabel: 'Manager', icon: <User size={13} className="text-teal-400" /> },
  { key: 'month', label: 'Release Month', sublabel: 'Group by scheduled month', shortLabel: 'Month', icon: <Calendar size={13} className="text-cyan-400" /> },
];

const SORT_OPTIONS: Array<{
  key: string;
  label: string;
  sublabel: string;
  icon: React.ReactNode;
}> = [
  { key: 'releaseDate:desc', label: 'Release Date (Newest)', sublabel: 'Latest releases first', icon: <Calendar size={13} className="text-emerald-400" /> },
  { key: 'releaseDate:asc', label: 'Release Date (Oldest)', sublabel: 'Earliest releases first', icon: <Calendar size={13} className="text-zinc-400" /> },
  { key: 'updatedAt:desc', label: 'Recently Updated', sublabel: 'Most recent first', icon: <Clock size={13} className="text-cyan-400" /> },
  { key: 'version:desc', label: 'Version (Descending)', sublabel: 'Highest semver first', icon: <ArrowDownAZ size={13} className="text-indigo-400" /> },
  { key: 'createdAt:desc', label: 'Newest Created', sublabel: 'Latest created', icon: <Sparkles size={13} className="text-amber-400" /> },
];

const RELEASE_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'Planned', label: 'Planned' },
  { value: 'In Progress', label: 'In Progress' },
  { value: 'Ready for Release', label: 'Ready for Release' },
  { value: 'Released', label: 'Released' },
  { value: 'Rolled Back', label: 'Rolled Back' },
  { value: 'Cancelled', label: 'Cancelled' },
];

const DEFAULT_META: ReleaseOpsMetaData = {
  members: [],
  devTasks: [],
  releases: [],
  gitRepositories: [],
  environments: [],
};

export const ReleasesView: React.FC<ReleasesViewProps> = ({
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
    return 'Release';
  }, [propTitle, submoduleId, projectModules]);

  const [releases, setReleases] = useState<ProjectReleaseItem[]>([]);
  const [meta, setMeta] = useState<ReleaseOpsMetaData>(DEFAULT_META);
  const [canManage, setCanManage] = useState(true);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'list' | 'cards'>('list');
  const [groupBy, setGroupBy] = useState<ReleaseGroupBy>('none');
  const [sortValue, setSortValue] = useState('releaseDate:desc');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Filters
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterManagerId, setFilterManagerId] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Popovers
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isSortGroupOpen, setIsSortGroupOpen] = useState(false);
  const [isGroupByHovered, setIsGroupByHovered] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const sortGroupRef = useRef<HTMLDivElement>(null);

  // Modals / Drawers
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRelease, setEditingRelease] = useState<ProjectReleaseDetail | ProjectReleaseItem | null>(null);
  const [drawerReleaseId, setDrawerReleaseId] = useState<number | null>(null);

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
      releaseOpsService.listReleases(projectId, {
        submoduleId,
        search: search || undefined,
        status: filterStatus !== 'ALL' ? filterStatus : undefined,
        releaseManagerId: filterManagerId || undefined,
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
      setReleases(listRes.data.items);
      setSelectedIds([]);
    } else {
      toast.error(listRes.error || 'Failed to load releases');
    }
    setLoading(false);
  }, [projectId, submoduleId, search, filterStatus, filterManagerId, includeArchived, sortValue, toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Keyboard shortcut Shift+R for New Release
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (!modalOpen && !drawerReleaseId && canManage) {
          e.preventDefault();
          setEditingRelease(null);
          setModalOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [modalOpen, drawerReleaseId, canManage]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filterStatus !== 'ALL') count++;
    if (filterManagerId) count++;
    if (includeArchived) count++;
    return count;
  }, [filterStatus, filterManagerId, includeArchived]);

  const isSortGroupModified = sortValue !== 'releaseDate:desc' || groupBy !== 'none';

  const handleResetFilters = () => {
    setFilterStatus('ALL');
    setFilterManagerId('');
    setIncludeArchived(false);
    setSearch('');
  };

  // Telemetry & summary stats
  const totalCount = releases.length;
  const shippedCount = releases.filter((r) => r.status === 'Released').length;
  const activePlannedCount = releases.filter((r) =>
    ['Planned', 'In Progress', 'Ready for Release'].includes(r.status)
  ).length;
  const rolledBackCount = releases.filter((r) => r.status === 'Rolled Back').length;
  const totalTasksIncluded = releases.reduce((sum, r) => sum + (r.includedTasks?.length || 0), 0);
  const totalPrsIncluded = releases.reduce((sum, r) => sum + (r.includedPrs?.length || 0), 0);
  const shippedRate = totalCount > 0 ? Math.round((shippedCount / totalCount) * 100) : 0;
  const taskCoverageRate =
    totalCount > 0
      ? Math.round((releases.filter((r) => r.includedTasks.length > 0).length / totalCount) * 100)
      : 0;
  const prCoverageRate =
    totalCount > 0
      ? Math.round((releases.filter((r) => r.includedPrs.length > 0).length / totalCount) * 100)
      : 0;
  const healthScore =
    totalCount === 0
      ? 100
      : Math.round(shippedRate * 0.45 + taskCoverageRate * 0.3 + prCoverageRate * 0.25);

  const statusStats = useMemo(() => {
    const statuses = [
      { name: 'Planned', color: '#71717A' },
      { name: 'In Progress', color: '#3B82F6' },
      { name: 'Ready for Release', color: '#F59E0B' },
      { name: 'Released', color: '#10B981' },
      { name: 'Rolled Back', color: '#F43F5E' },
    ];
    return statuses.map((s) => ({
      ...s,
      count: releases.filter((r) => r.status === s.name).length,
    }));
  }, [releases]);

  const managerOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: 'All Release Managers' },
      ...meta.members.map((m) => ({
        value: String(m.id),
        label: m.name || m.email || `User #${m.id}`,
        icon: <UserAvatar user={m} size="xs" />,
      })),
    ],
    [meta.members]
  );

  // Grouping
  const activeGroupMeta = useMemo(
    () => GROUP_OPTIONS.find((g) => g.key === groupBy) || GROUP_OPTIONS[0],
    [groupBy]
  );

  const groupedReleases = useMemo(() => {
    if (groupBy === 'none') return null;
    const map = new Map<string, { key: string; label: string; color?: string; items: ProjectReleaseItem[] }>();
    const getOrInit = (key: string, label: string, color?: string) => {
      if (!map.has(key)) map.set(key, { key, label, color, items: [] });
      return map.get(key)!;
    };

    for (const rel of releases) {
      if (groupBy === 'status') {
        const col =
          rel.status === 'Released'
            ? '#10B981'
            : rel.status === 'Ready for Release'
            ? '#F59E0B'
            : rel.status === 'Rolled Back'
            ? '#F43F5E'
            : '#3B82F6';
        getOrInit(`status-${rel.status}`, rel.status, col).items.push(rel);
      } else if (groupBy === 'manager') {
        if (!rel.releaseManager) {
          getOrInit('mgr-unassigned', 'Unassigned', '#71717A').items.push(rel);
        } else {
          getOrInit(
            `mgr-${rel.releaseManager.id}`,
            rel.releaseManager.name,
            rel.releaseManager.avatarColor || accentColor
          ).items.push(rel);
        }
      } else if (groupBy === 'month') {
        if (!rel.releaseDate) {
          getOrInit('month-none', 'Unscheduled', '#71717A').items.push(rel);
        } else {
          const d = new Date(rel.releaseDate);
          const label = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
          getOrInit(`month-${label}`, label, '#38BDF8').items.push(rel);
        }
      }
    }
    return Array.from(map.values());
  }, [releases, groupBy, accentColor]);

  const toggleAll = () => {
    if (selectedIds.length === releases.length) setSelectedIds([]);
    else setSelectedIds(releases.map((r) => r.id));
  };

  const toggleOne = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkAction = async (action: 'archive' | 'unarchive' | 'status', status?: string) => {
    if (!selectedIds.length) return;
    const res = await releaseOpsService.bulkReleases(projectId, { ids: selectedIds, action, status });
    if (res.success) {
      toast.success(`Updated ${res.data?.updatedCount || selectedIds.length} releases`);
      void loadData();
    } else {
      toast.error(res.error || 'Bulk update failed');
    }
  };

  const renderTableRows = (items: ProjectReleaseItem[]) => {
    const allInGrpSelected = items.length > 0 && items.every((r) => selectedIds.includes(r.id));
    const someInGrpSelected = items.some((r) => selectedIds.includes(r.id));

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
                      const toAdd = items.map((r) => r.id).filter((id) => !selectedIds.includes(id));
                      setSelectedIds((prev) => [...prev, ...toAdd]);
                    } else {
                      setSelectedIds((prev) => prev.filter((id) => !items.some((r) => r.id === id)));
                    }
                  }}
                />
              </th>
              <th className="px-4 py-3">Key &amp; Version</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Release Date</th>
              <th className="px-4 py-3">Included Scope</th>
              <th className="px-4 py-3">Release Manager</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#27272A]/70">
            {items.map((rel) => (
              <tr
                key={rel.id}
                onClick={() => setDrawerReleaseId(rel.id)}
                className={`hover:bg-white/[0.03] transition-colors cursor-pointer ${
                  rel.isArchived ? 'opacity-55' : ''
                }`}
              >
                <td className="px-4 py-3 w-10" onClick={(e) => e.stopPropagation()}>
                  <CustomCheckbox
                    checked={selectedIds.includes(rel.id)}
                    onChange={() => toggleOne(rel.id)}
                    accentColor={accentColor}
                    size="sm"
                    stopPropagation
                  />
                </td>
                <td className="px-4 py-3 max-w-md">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold shrink-0" style={{ color: accentColor }}>
                      {rel.releaseKey}
                    </span>
                    <span className="font-mono font-semibold text-white">{rel.version}</span>
                  </div>
                  {rel.releaseNotes && (
                    <p className="text-[11px] text-zinc-500 truncate max-w-sm mt-0.5">{rel.releaseNotes}</p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <ReleaseStatusBadge status={rel.status} />
                </td>
                <td className="px-4 py-3 font-mono text-[11px] text-zinc-300 whitespace-nowrap">
                  {formatReleaseDate(rel.releaseDate)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2 text-[11px] text-zinc-300">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 font-mono">
                      <CheckSquare className="w-3 h-3" />
                      {rel.includedTasks.length} tasks
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-mono">
                      <GitPullRequest className="w-3 h-3" />
                      {rel.includedPrs.length} PRs
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  {rel.releaseManager ? (
                    <div className="flex items-center gap-1.5">
                      <UserAvatar user={rel.releaseManager} size="xs" />
                      <span className="text-zinc-300 truncate max-w-[120px]">{rel.releaseManager.name}</span>
                    </div>
                  ) : (
                    <span className="text-zinc-500 italic">Unassigned</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="inline-flex items-center gap-1">
                    {canManage && (
                      <button
                        type="button"
                        onClick={async () => {
                          const detailRes = await releaseOpsService.getReleaseDetail(projectId, rel.id);
                          if (detailRes.success && detailRes.data) {
                            setEditingRelease(detailRes.data);
                            setModalOpen(true);
                          }
                        }}
                        title="Edit Release"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={async () => {
                          const confirmed = await confirmDeleteSwal({
                            title: rel.isArchived ? `Restore ${rel.releaseKey}?` : `Archive ${rel.releaseKey}?`,
                            text: rel.isArchived ? 'Restores release to active view.' : 'Hides release from default view.',
                            confirmText: rel.isArchived ? 'Restore' : 'Archive',
                          });
                          if (!confirmed) return;
                          const res = await releaseOpsService.updateRelease(projectId, rel.id, {
                            isArchived: !rel.isArchived,
                          });
                          if (res.success) {
                            toast.success(rel.isArchived ? 'Release restored' : 'Release archived');
                            void loadData();
                          }
                        }}
                        title={rel.isArchived ? 'Restore' : 'Archive'}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-white/10 transition-colors cursor-pointer"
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

  const renderCardGrid = (items: ProjectReleaseItem[]) => (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
      {items.map((rel) => (
        <div
          key={rel.id}
          onClick={() => setDrawerReleaseId(rel.id)}
          className="rounded-2xl bg-[#111216] border border-[#27272A] hover:border-zinc-500 p-4 space-y-3 cursor-pointer transition-all shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-mono font-bold" style={{ color: accentColor }}>
              {rel.releaseKey}
            </span>
            <ReleaseStatusBadge status={rel.status} />
          </div>

          <div>
            <h3 className="text-sm font-mono font-bold text-white">{rel.version}</h3>
            {rel.releaseNotes && (
              <p className="text-xs text-zinc-400 line-clamp-2 mt-1">{rel.releaseNotes}</p>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap text-[11px]">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 font-mono">
              <CheckSquare className="w-3 h-3" />
              {rel.includedTasks.length} tasks
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-mono">
              <GitPullRequest className="w-3 h-3" />
              {rel.includedPrs.length} PRs
            </span>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#27272A]/70 text-[11px] text-zinc-400">
            <div className="flex items-center gap-1.5">
              {rel.releaseManager ? (
                <>
                  <UserAvatar user={rel.releaseManager} size="xs" />
                  <span className="text-zinc-300 truncate max-w-[110px]">{rel.releaseManager.name}</span>
                </>
              ) : (
                <span className="text-zinc-500 italic">Unassigned</span>
              )}
            </div>
            <span className="font-mono text-[10.5px] text-zinc-500">{formatReleaseDate(rel.releaseDate)}</span>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="p-4 sm:p-6 max-w-[1680px] mx-auto space-y-5">
      <TestingPageHeader
        projectId={projectId}
        activeKey="releases"
        title={dynamicSubmoduleName}
        description="Track versions shipped with target dates, release notes, included development tasks, pull requests, and release managers."
        hideIcon
        hideCategory
        hideBadge
        showTabs={false}
        actions={
          canManage ? (
            <button
              type="button"
              onClick={() => {
                setEditingRelease(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-md hover:brightness-110 transition-all cursor-pointer"
              style={{ backgroundColor: accentColor, color: contrastTextColor }}
            >
              <Plus className="w-4 h-4" />
              <span>New Release</span>
              <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-mono bg-black/40 text-white border border-white/20">
                ⇧R
              </kbd>
            </button>
          ) : null
        }
      />

      {/* Top 5 Summary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
          >
            <Rocket className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Total Releases</div>
            <div className="text-xl font-bold text-white mt-0.5">{totalCount}</div>
            <div className="text-[10px] text-zinc-500 truncate">{shippedCount} shipped</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Shipped</div>
            <div className="text-xl font-bold text-emerald-400 mt-0.5">{shippedCount}</div>
            <div className="text-[10px] text-zinc-500 truncate">{shippedRate}% ship rate</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Upcoming / Active</div>
            <div className="text-xl font-bold text-blue-400 mt-0.5">{activePlannedCount}</div>
            <div className="text-[10px] text-zinc-500 truncate">In release pipeline</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Rolled Back</div>
            <div className="text-xl font-bold text-rose-400 mt-0.5">{rolledBackCount}</div>
            <div className="text-[10px] text-zinc-500 truncate">Requires review</div>
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0">
            <GitPullRequest className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Scope Included</div>
            <div className="text-xl font-bold text-indigo-400 mt-0.5">
              {totalTasksIncluded + totalPrsIncluded}
            </div>
            <div className="text-[10px] text-zinc-500 truncate">
              {totalTasksIncluded} tasks · {totalPrsIncluded} PRs
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid (9 cols + 3 cols telemetry) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 9 cols */}
        <div className="xl:col-span-9 space-y-3.5">
          {/* Streamlined Toolbar */}
          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-2.5 sm:p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex-1 min-w-[200px] sm:min-w-[280px] relative">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search REL-001, version (v1.4.0), release notes..."
                  className="w-full h-9 bg-[#0B0D12] border border-[#27272A] rounded-xl pl-9 pr-8 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500 transition-colors"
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
                {/* 1. Icon-only Filter */}
                <div ref={filterRef} className="relative">
                  <button
                    type="button"
                    title={activeFilterCount > 0 ? `Filter (${activeFilterCount})` : 'Filter options'}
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
                        className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 w-[330px] sm:w-[360px] rounded-2xl bg-[#12141C] border border-[#27272A] shadow-2xl z-50 overflow-visible text-xs"
                      >
                        <div className="flex items-center justify-between px-4 py-3 border-b border-[#27272A] bg-[#161824] rounded-t-2xl">
                          <div className="flex items-center gap-2">
                            <ListFilter className="w-4 h-4" style={{ color: accentColor }} />
                            <span className="font-semibold text-white">Filter Releases</span>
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
                          <div>
                            <label className="block text-[11px] font-medium text-zinc-400 mb-1">Status</label>
                            <AnimatedSelect
                              options={RELEASE_STATUS_FILTER_OPTIONS}
                              value={filterStatus}
                              onChange={setFilterStatus}
                              dropdownMinWidth="w-full"
                              accentColor={accentColor}
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-zinc-400 mb-1">Release Manager</label>
                            <AnimatedSelect
                              options={managerOptions}
                              value={filterManagerId}
                              onChange={setFilterManagerId}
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

                {/* 2. Icon-only Sort & Group */}
                <div ref={sortGroupRef} className="relative">
                  <button
                    type="button"
                    title="Sort & Group options"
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

                        {/* Group By Flyout */}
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
                              setSortValue('releaseDate:desc');
                              setGroupBy('none');
                              setIsSortGroupOpen(false);
                            }}
                            className="w-full py-1.5 rounded-xl text-center text-zinc-400 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
                          >
                            Reset to Default
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* View Mode Switcher */}
                <div className="flex items-center rounded-xl bg-[#0B0D12] border border-[#27272A] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      viewMode === 'list' ? 'bg-white/10 text-white' : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    <List className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      viewMode === 'cards' ? 'bg-white/10 text-white' : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="w-9 h-9 rounded-xl bg-[#111216] border border-[#27272A] text-zinc-400 hover:text-white hover:border-zinc-600 flex items-center justify-center transition-colors cursor-pointer"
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
                    onClick={() => void handleBulkAction('status', 'Released')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 cursor-pointer"
                  >
                    Mark Released
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBulkAction('archive')}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 cursor-pointer"
                  >
                    Archive
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Content List */}
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-2xl bg-[#111216] border border-[#27272A] animate-pulse" />
              ))}
            </div>
          ) : releases.length === 0 ? (
            <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-12 text-center space-y-3">
              <Rocket className="w-10 h-10 mx-auto text-zinc-600" />
              <h3 className="text-sm font-semibold text-white">No releases recorded yet</h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Create your first release to track shipped versions, release notes, included development tasks, PRs, and release manager ownership.
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRelease(null);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-md cursor-pointer"
                  style={{ backgroundColor: accentColor, color: contrastTextColor }}
                >
                  <Plus className="w-4 h-4" />
                  Create First Release
                </button>
              )}
            </div>
          ) : groupedReleases ? (
            <div className="space-y-3.5">
              {groupedReleases.map((grp) => {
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
                        <span className="font-semibold text-white">{grp.label}</span>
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
              {renderTableRows(releases)}
            </div>
          ) : (
            renderCardGrid(releases)
          )}
        </div>

        {/* Right 3-col Telemetry Sidebar */}
        <aside className="xl:col-span-3 space-y-4">
          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" style={{ color: accentColor }} />
                <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Release Health</h3>
              </div>
              <span
                className="text-xs font-mono font-bold px-2 py-0.5 rounded-md"
                style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
              >
                {healthScore}/100
              </span>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300">Shipped Rate</span>
                  <span className="font-mono text-zinc-200 font-semibold">{shippedRate}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#1C1E26] overflow-hidden">
                  <div className="h-full rounded-full bg-emerald-400" style={{ width: `${shippedRate}%` }} />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300">Task Linkage</span>
                  <span className="font-mono text-zinc-200 font-semibold">{taskCoverageRate}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#1C1E26] overflow-hidden">
                  <div className="h-full rounded-full bg-cyan-400" style={{ width: `${taskCoverageRate}%` }} />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300">PR Coverage</span>
                  <span className="font-mono text-zinc-200 font-semibold">{prCoverageRate}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#1C1E26] overflow-hidden">
                  <div className="h-full rounded-full bg-indigo-400" style={{ width: `${prCoverageRate}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-4 sm:p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-2">
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRelease(null);
                    setModalOpen(true);
                  }}
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-xl bg-[#161820] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" style={{ color: accentColor }} />
                  <span className="text-[10px] font-medium">New Release</span>
                  <span className="text-[9px] font-mono text-zinc-500">⇧R</span>
                </button>
              )}
              <button
                type="button"
                onClick={toggleAll}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-xl bg-[#161820] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400" />
                <span className="text-[10px] font-medium">
                  {selectedIds.length === releases.length && releases.length > 0 ? 'Clear All' : 'Select All'}
                </span>
                <span className="text-[9px] font-mono text-zinc-500">{releases.length} total</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-4 sm:p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Status Breakdown</h3>
            <div className="space-y-2">
              {statusStats.map((item) => {
                const pct = totalCount > 0 ? Math.round((item.count / totalCount) * 100) : 0;
                return (
                  <div
                    key={item.name}
                    onClick={() => setFilterStatus(filterStatus === item.name ? 'ALL' : item.name)}
                    className="space-y-1 cursor-pointer group"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-zinc-300 group-hover:text-white">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                        {item.name}
                      </span>
                      <span className="font-mono text-zinc-400 text-[11px]">
                        {item.count} <span className="text-zinc-600">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-1 rounded-full bg-[#1C1E26] overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: item.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-4 sm:p-5 shadow-sm space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-indigo-400">
                <GitBranch size={15} />
                <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Git Repositories</h3>
              </div>
              <span className="text-[10px] font-mono text-zinc-500">{meta.gitRepositories.length} repo(s)</span>
            </div>
            {meta.gitRepositories.length === 0 ? (
              <p className="text-[11px] text-zinc-500">Connect Git repositories to import PRs automatically.</p>
            ) : (
              <div className="space-y-1.5">
                {meta.gitRepositories.map((repo) => (
                  <div
                    key={repo.id}
                    className="p-2 rounded-lg bg-[#161820] border border-[#27272A] flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Layers className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span className="text-zinc-200 truncate">{repo.fullName || repo.name}</span>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-500">{repo.defaultBranch}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      <ReleaseModal
        projectId={projectId}
        projectSubmoduleId={submoduleId}
        isOpen={modalOpen}
        editingRelease={editingRelease}
        meta={meta}
        onClose={() => {
          setModalOpen(false);
          setEditingRelease(null);
        }}
        onSaved={() => void loadData()}
      />

      <ReleaseDrawer
        projectId={projectId}
        releaseId={drawerReleaseId}
        canManage={canManage}
        onClose={() => setDrawerReleaseId(null)}
        onEdit={(detail) => {
          setDrawerReleaseId(null);
          setEditingRelease(detail);
          setModalOpen(true);
        }}
        onChanged={() => void loadData()}
      />
    </div>
  );
};
