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
  ExternalLink,
  Globe,
  LayoutGrid,
  Link2,
  List,
  ListFilter,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  ShieldCheck,
  Tag,
  UploadCloud,
  User,
  X,
  XCircle,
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
  DeploymentStatusBadge,
  EnvironmentBadge,
  formatReleaseDateTime,
} from './ReleaseOpsBadges';
import { DeploymentModal } from './DeploymentModal';
import { DeploymentDrawer } from './DeploymentDrawer';
import type { DeploymentLogItem, ReleaseOpsMetaData } from '../../../types/releaseOps';

interface DeploymentLogsViewProps {
  projectId?: number;
  submoduleId?: number;
  title?: string;
}

type DeploymentGroupBy = 'none' | 'environment' | 'status' | 'version' | 'deployedBy';

const GROUP_OPTIONS: Array<{
  key: DeploymentGroupBy;
  label: string;
  sublabel: string;
  shortLabel: string;
  icon: React.ReactNode;
}> = [
  { key: 'none', label: 'No Grouping', sublabel: 'Flat list or card view', shortLabel: 'None', icon: <List size={13} className="text-zinc-400" /> },
  { key: 'environment', label: 'Environment', sublabel: 'Production, Staging, QA, UAT', shortLabel: 'Environment', icon: <Server size={13} className="text-cyan-400" /> },
  { key: 'status', label: 'Deployment Status', sublabel: 'Success, Failed, Rolled Back', shortLabel: 'Status', icon: <Clock size={13} className="text-purple-400" /> },
  { key: 'version', label: 'Version', sublabel: 'Group by deployed version', shortLabel: 'Version', icon: <Tag size={13} className="text-indigo-400" /> },
  { key: 'deployedBy', label: 'Deployed By', sublabel: 'Group by operator', shortLabel: 'Operator', icon: <User size={13} className="text-teal-400" /> },
];

const SORT_OPTIONS: Array<{
  key: string;
  label: string;
  sublabel: string;
  icon: React.ReactNode;
}> = [
  { key: 'deployedAt:desc', label: 'Newest Deployed', sublabel: 'Latest deployments first', icon: <Calendar size={13} className="text-emerald-400" /> },
  { key: 'deployedAt:asc', label: 'Oldest Deployed', sublabel: 'Earliest deployments first', icon: <Calendar size={13} className="text-zinc-400" /> },
  { key: 'environment:asc', label: 'Environment (A → Z)', sublabel: 'Alphabetical by env', icon: <Server size={13} className="text-cyan-400" /> },
  { key: 'version:desc', label: 'Version (Descending)', sublabel: 'Highest version first', icon: <Tag size={13} className="text-indigo-400" /> },
  { key: 'updatedAt:desc', label: 'Recently Updated', sublabel: 'Most recent first', icon: <Clock size={13} className="text-amber-400" /> },
];

const DEPLOY_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'Pending', label: 'Pending' },
  { value: 'In Progress', label: 'In Progress' },
  { value: 'Success', label: 'Success' },
  { value: 'Failed', label: 'Failed' },
  { value: 'Rolled Back', label: 'Rolled Back' },
];

const DEFAULT_META: ReleaseOpsMetaData = {
  members: [],
  devTasks: [],
  releases: [],
  gitRepositories: [],
  environments: [],
};

export const DeploymentLogsView: React.FC<DeploymentLogsViewProps> = ({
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
    return 'Deployment Log';
  }, [propTitle, submoduleId, projectModules]);

  const [deployments, setDeployments] = useState<DeploymentLogItem[]>([]);
  const [meta, setMeta] = useState<ReleaseOpsMetaData>(DEFAULT_META);
  const [canManage, setCanManage] = useState(true);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'list' | 'cards'>('list');
  const [groupBy, setGroupBy] = useState<DeploymentGroupBy>('none');
  const [sortValue, setSortValue] = useState('deployedAt:desc');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Filters
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [filterEnvironment, setFilterEnvironment] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterDeployedById, setFilterDeployedById] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Popovers
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isSortGroupOpen, setIsSortGroupOpen] = useState(false);
  const [isGroupByHovered, setIsGroupByHovered] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const sortGroupRef = useRef<HTMLDivElement>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDeployment, setEditingDeployment] = useState<DeploymentLogItem | null>(null);
  const [drawerDeploymentId, setDrawerDeploymentId] = useState<number | null>(null);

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
      releaseOpsService.listDeployments(projectId, {
        submoduleId,
        search: search || undefined,
        environment: filterEnvironment !== 'ALL' ? filterEnvironment : undefined,
        status: filterStatus !== 'ALL' ? filterStatus : undefined,
        deployedById: filterDeployedById || undefined,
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
      setDeployments(listRes.data.items);
      setSelectedIds([]);
    } else {
      toast.error(listRes.error || 'Failed to load deployment logs');
    }
    setLoading(false);
  }, [projectId, submoduleId, search, filterEnvironment, filterStatus, filterDeployedById, includeArchived, sortValue, toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Stats
  const totalCount = deployments.length;
  const prodCount = deployments.filter((d) => d.environment.toLowerCase().includes('prod')).length;
  const successCount = deployments.filter((d) => d.status === 'Success').length;
  const failedOrRolledBack = deployments.filter((d) =>
    ['Failed', 'Rolled Back'].includes(d.status)
  ).length;
  const uniqueEnvCount = new Set(deployments.map((d) => d.environment)).size;
  const successRate = totalCount > 0 ? Math.round((successCount / totalCount) * 100) : 100;
  const prodShare = totalCount > 0 ? Math.round((prodCount / totalCount) * 100) : 0;
  const rollbackReadyCount = deployments.filter((d) => Boolean(d.rollbackLink)).length;
  const rollbackCoverage = totalCount > 0 ? Math.round((rollbackReadyCount / totalCount) * 100) : 0;

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filterEnvironment !== 'ALL') count++;
    if (filterStatus !== 'ALL') count++;
    if (filterDeployedById) count++;
    if (includeArchived) count++;
    return count;
  }, [filterEnvironment, filterStatus, filterDeployedById, includeArchived]);

  const isSortGroupModified = sortValue !== 'deployedAt:desc' || groupBy !== 'none';

  const handleResetFilters = () => {
    setFilterEnvironment('ALL');
    setFilterStatus('ALL');
    setFilterDeployedById('');
    setIncludeArchived(false);
    setSearch('');
  };

  const envFilterOptions: SelectOption[] = useMemo(() => {
    const names = Array.from(
      new Set([
        'Production',
        'Staging',
        'QA',
        'UAT',
        'Dev',
        'Local',
        ...meta.environments.map((e) => e.name),
        ...deployments.map((d) => d.environment),
      ])
    );
    return [{ value: 'ALL', label: 'All Environments' }, ...names.map((n) => ({ value: n, label: n }))];
  }, [meta.environments, deployments]);

  const memberOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: 'All Operators' },
      ...meta.members.map((m) => ({
        value: String(m.id),
        label: m.name || m.email || `User #${m.id}`,
        icon: <UserAvatar user={m} size="xs" />,
      })),
    ],
    [meta.members]
  );

  const envStats = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of deployments) {
      map.set(d.environment, (map.get(d.environment) || 0) + 1);
    }
    return Array.from(map.entries()).map(([name, count]) => ({
      name,
      count,
      color: name.toLowerCase().includes('prod')
        ? '#10B981'
        : name.toLowerCase().includes('stag')
        ? '#A855F7'
        : name.toLowerCase().includes('qa')
        ? '#06B6D4'
        : '#F59E0B',
    }));
  }, [deployments]);

  const activeGroupMeta = useMemo(
    () => GROUP_OPTIONS.find((g) => g.key === groupBy) || GROUP_OPTIONS[0],
    [groupBy]
  );

  const groupedDeployments = useMemo(() => {
    if (groupBy === 'none') return null;
    const map = new Map<string, { key: string; label: string; color?: string; items: DeploymentLogItem[] }>();
    const getOrInit = (key: string, label: string, color?: string) => {
      if (!map.has(key)) map.set(key, { key, label, color, items: [] });
      return map.get(key)!;
    };

    for (const d of deployments) {
      if (groupBy === 'environment') {
        const col = d.environment.toLowerCase().includes('prod') ? '#10B981' : '#38BDF8';
        getOrInit(`env-${d.environment}`, d.environment, col).items.push(d);
      } else if (groupBy === 'status') {
        const col =
          d.status === 'Success' ? '#10B981' : d.status === 'Failed' ? '#F43F5E' : '#F59E0B';
        getOrInit(`status-${d.status}`, d.status, col).items.push(d);
      } else if (groupBy === 'version') {
        getOrInit(`ver-${d.version}`, d.version, accentColor).items.push(d);
      } else if (groupBy === 'deployedBy') {
        if (!d.deployedBy) getOrInit('op-auto', 'Automated / Unassigned', '#71717A').items.push(d);
        else
          getOrInit(`op-${d.deployedBy.id}`, d.deployedBy.name, d.deployedBy.avatarColor || accentColor).items.push(d);
      }
    }
    return Array.from(map.values());
  }, [deployments, groupBy, accentColor]);

  const toggleAll = () => {
    if (selectedIds.length === deployments.length) setSelectedIds([]);
    else setSelectedIds(deployments.map((d) => d.id));
  };

  const toggleOne = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkAction = async (action: 'archive' | 'unarchive' | 'status', status?: string) => {
    if (!selectedIds.length) return;
    const res = await releaseOpsService.bulkDeployments(projectId, { ids: selectedIds, action, status });
    if (res.success) {
      toast.success(`Updated ${res.data?.updatedCount || selectedIds.length} deployment logs`);
      void loadData();
    } else {
      toast.error(res.error || 'Bulk update failed');
    }
  };

  const renderTableRows = (items: DeploymentLogItem[]) => {
    const allInGrpSelected = items.length > 0 && items.every((d) => selectedIds.includes(d.id));
    const someInGrpSelected = items.some((d) => selectedIds.includes(d.id));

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
                      const toAdd = items.map((d) => d.id).filter((id) => !selectedIds.includes(id));
                      setSelectedIds((prev) => [...prev, ...toAdd]);
                    } else {
                      setSelectedIds((prev) => prev.filter((id) => !items.some((d) => d.id === id)));
                    }
                  }}
                />
              </th>
              <th className="px-4 py-3">Key &amp; Version</th>
              <th className="px-4 py-3">Environment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Deployed By</th>
              <th className="px-4 py-3">Rollback</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#27272A]/70">
            {items.map((dep) => (
              <tr
                key={dep.id}
                onClick={() => setDrawerDeploymentId(dep.id)}
                className={`hover:bg-white/[0.03] transition-colors cursor-pointer ${
                  dep.isArchived ? 'opacity-55' : ''
                }`}
              >
                <td className="px-4 py-3 w-10" onClick={(e) => e.stopPropagation()}>
                  <CustomCheckbox
                    checked={selectedIds.includes(dep.id)}
                    onChange={() => toggleOne(dep.id)}
                    accentColor={accentColor}
                    size="sm"
                    stopPropagation
                  />
                </td>
                <td className="px-4 py-3 max-w-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold shrink-0" style={{ color: accentColor }}>
                      {dep.deployKey}
                    </span>
                    <span className="font-mono font-semibold text-white">{dep.version}</span>
                  </div>
                  {dep.notes && (
                    <p className="text-[11px] text-zinc-500 truncate max-w-xs mt-0.5">{dep.notes}</p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <EnvironmentBadge environment={dep.environment} />
                </td>
                <td className="px-4 py-3">
                  <DeploymentStatusBadge status={dep.status} />
                </td>
                <td className="px-4 py-3 font-mono text-[11px] text-zinc-300 whitespace-nowrap">
                  {formatReleaseDateTime(dep.deployedAt)}
                </td>
                <td className="px-4 py-3">
                  {dep.deployedBy ? (
                    <div className="flex items-center gap-1.5">
                      <UserAvatar user={dep.deployedBy} size="xs" />
                      <span className="text-zinc-300 truncate max-w-[110px]">{dep.deployedBy.name}</span>
                    </div>
                  ) : (
                    <span className="text-zinc-500 italic">Automated</span>
                  )}
                </td>
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  {dep.rollbackLink ? (
                    dep.rollbackLink.startsWith('http') ? (
                      <a
                        href={dep.rollbackLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-amber-300 hover:underline font-mono"
                      >
                        <Link2 className="w-3 h-3" />
                        <span>Link</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ) : (
                      <span className="font-mono text-[11px] text-amber-300 truncate max-w-[90px] inline-block">
                        {dep.rollbackLink}
                      </span>
                    )
                  ) : (
                    <span className="text-zinc-600">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="inline-flex items-center gap-1">
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDeployment(dep);
                          setModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                        title="Edit Deployment Log"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={async () => {
                          const confirmed = await confirmDeleteSwal({
                            title: dep.isArchived ? `Restore ${dep.deployKey}?` : `Archive ${dep.deployKey}?`,
                            text: dep.isArchived ? 'Restores deployment log.' : 'Archives deployment log.',
                            confirmText: dep.isArchived ? 'Restore' : 'Archive',
                          });
                          if (!confirmed) return;
                          const res = await releaseOpsService.updateDeployment(projectId, dep.id, {
                            isArchived: !dep.isArchived,
                          });
                          if (res.success) {
                            toast.success(dep.isArchived ? 'Restored' : 'Archived');
                            void loadData();
                          }
                        }}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-white/10 cursor-pointer"
                        title={dep.isArchived ? 'Restore' : 'Archive'}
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

  const renderCardGrid = (items: DeploymentLogItem[]) => (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
      {items.map((dep) => (
        <div
          key={dep.id}
          onClick={() => setDrawerDeploymentId(dep.id)}
          className="rounded-2xl bg-[#111216] border border-[#27272A] hover:border-zinc-500 p-4 space-y-3 cursor-pointer transition-all shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-mono font-bold" style={{ color: accentColor }}>
              {dep.deployKey}
            </span>
            <div className="flex items-center gap-1.5">
              <EnvironmentBadge environment={dep.environment} />
              <DeploymentStatusBadge status={dep.status} />
            </div>
          </div>

          <div>
            <h3 className="text-sm font-mono font-bold text-white">{dep.version}</h3>
            {dep.notes && <p className="text-xs text-zinc-400 line-clamp-2 mt-1">{dep.notes}</p>}
          </div>

          {dep.rollbackLink && (
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-amber-300 truncate">
              <Link2 className="w-3 h-3 shrink-0" />
              <span className="truncate">{dep.rollbackLink}</span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[#27272A]/70 text-[11px] text-zinc-400">
            <div className="flex items-center gap-1.5">
              {dep.deployedBy ? (
                <>
                  <UserAvatar user={dep.deployedBy} size="xs" />
                  <span className="text-zinc-300 truncate max-w-[110px]">{dep.deployedBy.name}</span>
                </>
              ) : (
                <span className="text-zinc-500 italic">Automated</span>
              )}
            </div>
            <span className="font-mono text-[10.5px] text-zinc-500">{formatReleaseDateTime(dep.deployedAt)}</span>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="p-4 sm:p-6 max-w-[1680px] mx-auto space-y-5">
      <TestingPageHeader
        projectId={projectId}
        activeKey="deployment-log"
        title={dynamicSubmoduleName}
        description="Record what was deployed and where across environments with operator tracking, status updates, notes, and rollback links."
        hideIcon
        hideCategory
        hideBadge
        showTabs={false}
        actions={
          canManage ? (
            <button
              type="button"
              onClick={() => {
                setEditingDeployment(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-md hover:brightness-110 transition-all cursor-pointer"
              style={{ backgroundColor: accentColor, color: contrastTextColor }}
            >
              <Plus className="w-4 h-4" />
              <span>Log Deployment</span>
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
            <UploadCloud className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Total Deploys</div>
            <div className="text-xl font-bold text-white mt-0.5">{totalCount}</div>
            <div className="text-[10px] text-zinc-500 truncate">{uniqueEnvCount} environments</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Production</div>
            <div className="text-xl font-bold text-emerald-400 mt-0.5">{prodCount}</div>
            <div className="text-[10px] text-zinc-500 truncate">{prodShare}% of deployments</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Success Rate</div>
            <div className="text-xl font-bold text-cyan-400 mt-0.5">{successRate}%</div>
            <div className="text-[10px] text-zinc-500 truncate">{successCount} succeeded</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
            <XCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Failed / Rollback</div>
            <div className="text-xl font-bold text-rose-400 mt-0.5">{failedOrRolledBack}</div>
            <div className="text-[10px] text-zinc-500 truncate">Incidents logged</div>
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 p-4 rounded-2xl bg-[#111216] border border-[#27272A] shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Rollback Safety</div>
            <div className="text-xl font-bold text-amber-400 mt-0.5">{rollbackCoverage}%</div>
            <div className="text-[10px] text-zinc-500 truncate">{rollbackReadyCount} with links</div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-9 space-y-3.5">
          {/* Toolbar */}
          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-2.5 sm:p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex-1 min-w-[200px] sm:min-w-[280px] relative">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search DEP-001, environment, version, notes..."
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
                            <span className="font-semibold text-white">Filter Deployments</span>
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
                              <label className="block text-[11px] font-medium text-zinc-400 mb-1">Environment</label>
                              <AnimatedSelect
                                options={envFilterOptions}
                                value={filterEnvironment}
                                onChange={setFilterEnvironment}
                                dropdownMinWidth="w-full"
                                accentColor={accentColor}
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-zinc-400 mb-1">Status</label>
                              <AnimatedSelect
                                options={DEPLOY_STATUS_FILTER_OPTIONS}
                                value={filterStatus}
                                onChange={setFilterStatus}
                                dropdownMinWidth="w-full"
                                dropdownAlign="right"
                                accentColor={accentColor}
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-zinc-400 mb-1">Deployed By</label>
                            <AnimatedSelect
                              options={memberOptions}
                              value={filterDeployedById}
                              onChange={setFilterDeployedById}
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
                              setSortValue('deployedAt:desc');
                              setGroupBy('none');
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
                    onClick={() => void handleBulkAction('status', 'Success')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 cursor-pointer"
                  >
                    Mark Success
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
          ) : deployments.length === 0 ? (
            <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-12 text-center space-y-3">
              <UploadCloud className="w-10 h-10 mx-auto text-zinc-600" />
              <h3 className="text-sm font-semibold text-white">No deployments logged yet</h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Log what version was deployed and where, track status &amp; operator history, and attach rollback references.
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDeployment(null);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-md cursor-pointer"
                  style={{ backgroundColor: accentColor, color: contrastTextColor }}
                >
                  <Plus className="w-4 h-4" />
                  Log First Deployment
                </button>
              )}
            </div>
          ) : groupedDeployments ? (
            <div className="space-y-3.5">
              {groupedDeployments.map((grp) => {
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
              {renderTableRows(deployments)}
            </div>
          ) : (
            renderCardGrid(deployments)
          )}
        </div>

        {/* Right 3-col Telemetry Sidebar */}
        <aside className="xl:col-span-3 space-y-4">
          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" style={{ color: accentColor }} />
                <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Deploy Stability</h3>
              </div>
              <span
                className="text-xs font-mono font-bold px-2 py-0.5 rounded-md"
                style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
              >
                {successRate}%
              </span>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300">Success Rate</span>
                  <span className="font-mono text-zinc-200 font-semibold">{successRate}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#1C1E26] overflow-hidden">
                  <div className="h-full rounded-full bg-emerald-400" style={{ width: `${successRate}%` }} />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300">Production Share</span>
                  <span className="font-mono text-zinc-200 font-semibold">{prodShare}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#1C1E26] overflow-hidden">
                  <div className="h-full rounded-full bg-cyan-400" style={{ width: `${prodShare}%` }} />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300">Rollback Coverage</span>
                  <span className="font-mono text-zinc-200 font-semibold">{rollbackCoverage}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#1C1E26] overflow-hidden">
                  <div className="h-full rounded-full bg-amber-400" style={{ width: `${rollbackCoverage}%` }} />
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
                    setEditingDeployment(null);
                    setModalOpen(true);
                  }}
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-xl bg-[#161820] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" style={{ color: accentColor }} />
                  <span className="text-[10px] font-medium">Log Deploy</span>
                </button>
              )}
              <button
                type="button"
                onClick={toggleAll}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-xl bg-[#161820] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400" />
                <span className="text-[10px] font-medium">
                  {selectedIds.length === deployments.length && deployments.length > 0 ? 'Clear All' : 'Select All'}
                </span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[#111216] border border-[#27272A] p-4 sm:p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Environments</h3>
            <div className="flex flex-wrap gap-1.5">
              {envStats.length === 0 ? (
                <p className="text-[11px] text-zinc-500">No deployments yet.</p>
              ) : (
                envStats.map((env) => (
                  <button
                    key={env.name}
                    type="button"
                    onClick={() =>
                      setFilterEnvironment(filterEnvironment === env.name ? 'ALL' : env.name)
                    }
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#161820] border border-[#27272A] text-[11px] cursor-pointer hover:border-zinc-500"
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: env.color }} />
                    <span className="text-zinc-300">{env.name}</span>
                    <span className="font-mono text-zinc-400 font-semibold">{env.count}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>

      <DeploymentModal
        projectId={projectId}
        projectSubmoduleId={submoduleId}
        isOpen={modalOpen}
        editingDeployment={editingDeployment}
        meta={meta}
        onClose={() => {
          setModalOpen(false);
          setEditingDeployment(null);
        }}
        onSaved={() => void loadData()}
      />

      <DeploymentDrawer
        projectId={projectId}
        deploymentId={drawerDeploymentId}
        canManage={canManage}
        onClose={() => setDrawerDeploymentId(null)}
        onEdit={(detail) => {
          setDrawerDeploymentId(null);
          setEditingDeployment(detail);
          setModalOpen(true);
        }}
        onChanged={() => void loadData()}
      />
    </div>
  );
};
