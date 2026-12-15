import { prisma } from '../../lib/prisma.js';
import { decryptSecret } from '../../lib/crypto.js';
import { getGitProviderAdapter } from '../git/gitProviderFactory.js';
import {
  CustomStaticOption,
  OptionSourceKind,
  ResolvedReferenceMeta,
  parseJsonSafe,
} from './customModuleTypes.js';

export interface ResolvedOptionItem {
  value: string;
  label: string;
  sublabel?: string;
  color?: string;
  icon?: string;
  status?: 'active' | 'archived' | 'deleted';
  targetPath?: string | null;
}

export interface OptionSourceResult {
  items: ResolvedOptionItem[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
  sourceKind: OptionSourceKind;
  error?: string;
}

export interface ProjectUserLite {
  id: number;
  name: string;
  email: string;
  avatarUrl?: string | null;
  avatarColor?: string | null;
  roleLabel: string;
}

interface MasterChoiceItem {
  name: string;
  icon: string;
  color: string;
  isEnd?: boolean;
}

const DEFAULT_PRIORITY_ITEMS: MasterChoiceItem[] = [
  { name: 'Critical', icon: 'Flame', color: '#EF4444' },
  { name: 'High', icon: 'ArrowUp', color: '#F97316' },
  { name: 'Medium', icon: 'Minus', color: '#F59E0B' },
  { name: 'Low', icon: 'ArrowDown', color: '#3B82F6' },
];

const DEFAULT_STATUS_ITEMS: MasterChoiceItem[] = [
  { name: 'Not Started', icon: 'Circle', color: '#71717A', isEnd: false },
  { name: 'In Progress', icon: 'Zap', color: '#3B82F6', isEnd: false },
  { name: 'In Review', icon: 'Eye', color: '#8B5CF6', isEnd: false },
  { name: 'Blocked', icon: 'AlertTriangle', color: '#EF4444', isEnd: false },
  { name: 'Completed', icon: 'CheckCircle2', color: '#10B981', isEnd: true },
];

function paginateAndFilter(
  items: ResolvedOptionItem[],
  q?: string,
  page = 1,
  limit = 25
): { items: ResolvedOptionItem[]; total: number; page: number; limit: number; hasMore: boolean } {
  const query = (q || '').trim().toLowerCase();
  const filtered = query
    ? items.filter(
        (item) =>
          item.label.toLowerCase().includes(query) ||
          (item.sublabel && item.sublabel.toLowerCase().includes(query)) ||
          item.value.toLowerCase().includes(query)
      )
    : items;

  const safeLimit = Math.min(Math.max(1, Number(limit) || 25), 100);
  const safePage = Math.max(1, Number(page) || 1);
  const start = (safePage - 1) * safeLimit;
  const sliced = filtered.slice(start, start + safeLimit);
  return {
    items: sliced,
    total: filtered.length,
    page: safePage,
    limit: safeLimit,
    hasMore: start + sliced.length < filtered.length,
  };
}

function normalizeChoiceList(
  rawMeta: unknown,
  rawNames: string[],
  defaults: MasterChoiceItem[],
  fallbackColor: string
): MasterChoiceItem[] {
  const defaultByName = new Map(defaults.map((d) => [d.name.toLowerCase(), d]));
  const metaList = Array.isArray(rawMeta) ? rawMeta : [];
  const metaByName = new Map<string, Partial<MasterChoiceItem>>();
  for (const item of metaList) {
    if (item && typeof item === 'object' && typeof (item as any).name === 'string') {
      metaByName.set((item as any).name.toLowerCase(), item as Partial<MasterChoiceItem>);
    }
  }

  return rawNames.map((name) => {
    const lower = name.toLowerCase();
    const meta = metaByName.get(lower);
    const def = defaultByName.get(lower);
    return {
      name,
      icon: meta?.icon || def?.icon || 'Circle',
      color: meta?.color || def?.color || fallbackColor,
      isEnd: meta?.isEnd ?? def?.isEnd,
    };
  });
}

async function resolveProjectChoices(
  projectId: number,
  kind: 'project_status' | 'project_priority'
): Promise<ResolvedOptionItem[]> {
  const row = await (prisma as any).developmentProjectConfig.findUnique({
    where: { projectId },
  });

  const parsedMeta = parseJsonSafe<{ statuses?: unknown; priorities?: unknown }>(
    row?.customMasterMetaJson,
    {}
  );

  if (kind === 'project_status') {
    const names = parseJsonSafe<string[]>(row?.customStatusesJson, []);
    const list = names.length > 0 ? names : DEFAULT_STATUS_ITEMS.map((s) => s.name);
    const items = normalizeChoiceList(parsedMeta.statuses, list, DEFAULT_STATUS_ITEMS, '#71717A');
    return items.map((s) => ({
      value: s.name,
      label: s.name,
      color: s.color,
      icon: s.icon,
      status: 'active',
    }));
  }

  const names = parseJsonSafe<string[]>(row?.customPrioritiesJson, []);
  const list = names.length > 0 ? names : DEFAULT_PRIORITY_ITEMS.map((p) => p.name);
  const items = normalizeChoiceList(parsedMeta.priorities, list, DEFAULT_PRIORITY_ITEMS, '#F59E0B');
  return items.map((p) => ({
    value: p.name,
    label: p.name,
    color: p.color,
    icon: p.icon,
    status: 'active',
  }));
}

async function resolveGitOptions(
  projectId: number,
  kind: 'git_merge' | 'git_commit' | 'git_branch',
  targetRepoId?: number | null,
  q?: string
): Promise<{ items: ResolvedOptionItem[]; error?: string }> {
  const repos = await (prisma as any).gitRepositoryConnection.findMany({
    where: {
      projectId,
      ...(targetRepoId ? { id: targetRepoId } : {}),
    },
    include: { providerConnection: true },
    orderBy: { createdAt: 'asc' },
  });

  if (!repos || repos.length === 0) {
    return { items: [] };
  }

  const collected: ResolvedOptionItem[] = [];
  const errors: string[] = [];

  for (const repo of repos) {
    if (!repo.providerConnection?.tokenEncrypted) continue;
    try {
      const token = decryptSecret(
        repo.providerConnection.tokenEncrypted,
        repo.providerConnection.tokenIv,
        repo.providerConnection.tokenTag
      );
      const adapter = getGitProviderAdapter(repo.providerConnection.provider);

      if (kind === 'git_merge') {
        const mrs = await adapter.listMergeRequests(token, repo.owner, repo.name, {
          state: 'all',
          search: q?.trim() || undefined,
          perPage: 50,
        });
        for (const mr of mrs || []) {
          const stateColor =
            mr.state === 'merged'
              ? '#8B5CF6'
              : mr.state === 'open'
              ? '#10B981'
              : mr.state === 'draft'
              ? '#71717A'
              : '#EF4444';
          collected.push({
            value: String(mr.id || `${repo.id}:mr:${mr.number}`),
            label: `#${mr.number} ${mr.title}`,
            sublabel: `${repo.fullName || repo.name} • ${mr.state}`,
            color: stateColor,
            status: 'active',
          });
        }
      } else if (kind === 'git_commit') {
        const commits = await adapter.listCommits(
          token,
          repo.owner,
          repo.name,
          repo.defaultBranch || undefined,
          50
        );
        for (const c of commits || []) {
          const shortSha = (c.sha || '').slice(0, 7);
          const firstLine = String(c.message || '').split('\n')[0].trim();
          collected.push({
            value: `${repo.id}:${c.sha}`,
            label: `${shortSha} ${firstLine}`,
            sublabel: `${c.authorName || 'Commit'} • ${repo.name}`,
            color: '#3B82F6',
            status: 'active',
          });
        }
      } else if (kind === 'git_branch') {
        const branches = await adapter.listBranches(token, repo.owner, repo.name);
        for (const b of branches || []) {
          collected.push({
            value: `${repo.id}:${b.name}`,
            label: b.name,
            sublabel: `${repo.fullName || repo.name}${b.isDefault ? ' • default' : ''}`,
            color: b.isDefault ? '#10B981' : '#6366F1',
            status: 'active',
          });
        }
      }
    } catch (err: any) {
      errors.push(`${repo.name || repo.fullName}: ${err?.message || 'Failed to query Git provider'}`);
    }
  }

  return {
    items: collected,
    error: collected.length === 0 && errors.length > 0 ? errors.join('; ') : undefined,
  };
}

function buildSubmoduleTargetPath(
  projectId: number,
  submodule: { id: number; moduleId: number; builtInKey?: string | null },
  recordId: number | string
): string {
  const base = `/projects/${projectId}/module/${submodule.moduleId}/sub/${submodule.id}`;
  switch (submodule.builtInKey) {
    case 'defects':
      return `${base}?defect=${recordId}`;
    case 'test-cases':
      return `${base}?case=${recordId}`;
    case 'development':
    case 'tasks':
      return `${base}?task=${recordId}`;
    case 'documents':
    case 'documentation':
      return `${base}?doc=${recordId}`;
    default:
      return `${base}?entry=${recordId}`;
  }
}

async function resolveSubmoduleOptions(
  projectId: number,
  targetSubmoduleId: number,
  options?: { includeArchived?: boolean; onlyIds?: string[] }
): Promise<ResolvedOptionItem[]> {
  const submodule = await (prisma as any).projectSubmodule.findFirst({
    where: { id: targetSubmoduleId, projectId },
    select: { id: true, moduleId: true, name: true, type: true, builtInKey: true },
  });
  if (!submodule) return [];

  const includeArchived = Boolean(options?.includeArchived);
  const numericIds = (options?.onlyIds || [])
    .map((v) => Number(v))
    .filter((n) => Number.isFinite(n) && n > 0);
  const idFilter = numericIds.length > 0 ? { id: { in: numericIds } } : {};

  if (!submodule.builtInKey && submodule.type === 'custom') {
    const entries = await (prisma as any).customModuleEntry.findMany({
      where: {
        projectId,
        submoduleId: submodule.id,
        ...(includeArchived ? {} : { isArchived: false }),
        ...idFilter,
      },
      orderBy: { createdAt: 'desc' },
      take: numericIds.length > 0 ? numericIds.length : 200,
    });
    return entries.map((e: any) => ({
      value: String(e.id),
      label: `${e.entryKey} ${e.title || 'Untitled'}`,
      sublabel: submodule.name,
      color: '#8B5CF6',
      status: e.isArchived ? 'archived' : 'active',
      targetPath: buildSubmoduleTargetPath(projectId, submodule, e.id),
    }));
  }

  switch (submodule.builtInKey) {
    case 'defects': {
      const rows = await (prisma as any).qaDefect.findMany({
        where: {
          projectId,
          ...(includeArchived ? {} : { isArchived: false }),
          ...idFilter,
          ...(numericIds.length === 0
            ? { OR: [{ projectSubmoduleId: submodule.id }, { projectSubmoduleId: null }] }
            : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: numericIds.length > 0 ? numericIds.length : 200,
        select: { id: true, defectKey: true, title: true, status: true, severity: true, isArchived: true },
      });
      return rows.map((r: any) => ({
        value: String(r.id),
        label: `${r.defectKey} ${r.title}`,
        sublabel: `${r.status} • ${r.severity}`,
        color: r.status === 'Closed' || r.status === 'Verified' ? '#10B981' : '#EF4444',
        status: r.isArchived ? 'archived' : 'active',
        targetPath: buildSubmoduleTargetPath(projectId, submodule, r.id),
      }));
    }

    case 'test-cases': {
      const rows = await (prisma as any).testCase.findMany({
        where: {
          projectId,
          ...(includeArchived ? {} : { isArchived: false }),
          ...idFilter,
          ...(numericIds.length === 0
            ? { OR: [{ projectSubmoduleId: submodule.id }, { projectSubmoduleId: null }] }
            : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: numericIds.length > 0 ? numericIds.length : 200,
        select: { id: true, caseKey: true, title: true, status: true, priority: true, isArchived: true },
      });
      return rows.map((r: any) => ({
        value: String(r.id),
        label: `${r.caseKey} ${r.title}`,
        sublabel: `${r.status} • ${r.priority}`,
        color: '#3B82F6',
        status: r.isArchived ? 'archived' : 'active',
        targetPath: buildSubmoduleTargetPath(projectId, submodule, r.id),
      }));
    }

    case 'test-suites': {
      const rows = await (prisma as any).testSuite.findMany({
        where: {
          projectId,
          ...(includeArchived ? {} : { isArchived: false }),
          ...idFilter,
        },
        orderBy: { createdAt: 'desc' },
        take: numericIds.length > 0 ? numericIds.length : 200,
        select: { id: true, suiteKey: true, name: true, status: true, isArchived: true },
      });
      return rows.map((r: any) => ({
        value: String(r.id),
        label: `${r.suiteKey} ${r.name}`,
        sublabel: r.status,
        color: '#8B5CF6',
        status: r.isArchived ? 'archived' : 'active',
        targetPath: buildSubmoduleTargetPath(projectId, submodule, r.id),
      }));
    }

    case 'test-plans': {
      const rows = await (prisma as any).testPlan.findMany({
        where: {
          projectId,
          ...(includeArchived ? {} : { isArchived: false }),
          ...idFilter,
        },
        orderBy: { createdAt: 'desc' },
        take: numericIds.length > 0 ? numericIds.length : 200,
        select: { id: true, planKey: true, title: true, status: true, isArchived: true },
      });
      return rows.map((r: any) => ({
        value: String(r.id),
        label: `${r.planKey} ${r.title}`,
        sublabel: r.status,
        color: '#6366F1',
        status: r.isArchived ? 'archived' : 'active',
        targetPath: buildSubmoduleTargetPath(projectId, submodule, r.id),
      }));
    }

    case 'test-runs': {
      const rows = await (prisma as any).testRun.findMany({
        where: {
          projectId,
          ...(includeArchived ? {} : { isArchived: false }),
          ...idFilter,
        },
        orderBy: { createdAt: 'desc' },
        take: numericIds.length > 0 ? numericIds.length : 200,
        select: { id: true, runKey: true, name: true, status: true, isArchived: true },
      });
      return rows.map((r: any) => ({
        value: String(r.id),
        label: `${r.runKey} ${r.name}`,
        sublabel: r.status,
        color: '#10B981',
        status: r.isArchived ? 'archived' : 'active',
        targetPath: buildSubmoduleTargetPath(projectId, submodule, r.id),
      }));
    }

    case 'development':
    case 'tasks':
    case 'backlog':
    case 'board':
    case 'sprint': {
      const rows = await (prisma as any).developmentTask.findMany({
        where: {
          projectId,
          ...idFilter,
        },
        orderBy: { createdAt: 'desc' },
        take: numericIds.length > 0 ? numericIds.length : 200,
        select: { id: true, taskKey: true, title: true, status: true, priority: true },
      });
      return rows.map((r: any) => ({
        value: String(r.id),
        label: `${r.taskKey} ${r.title}`,
        sublabel: `${r.status} • ${r.priority}`,
        color: '#3B82F6',
        status: 'active',
        targetPath: buildSubmoduleTargetPath(projectId, submodule, r.id),
      }));
    }

    case 'documents':
    case 'documentation': {
      const rows = await (prisma as any).projectDocument.findMany({
        where: {
          projectId,
          ...(includeArchived ? {} : { deletedAt: null }),
          ...idFilter,
          ...(numericIds.length === 0
            ? { OR: [{ submoduleId: submodule.id }, { submoduleId: null }] }
            : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: numericIds.length > 0 ? numericIds.length : 200,
        select: { id: true, displayName: true, extension: true, deletedAt: true },
      });
      return rows.map((r: any) => ({
        value: String(r.id),
        label: r.displayName,
        sublabel: (r.extension || 'file').toUpperCase(),
        color: '#0EA5E9',
        status: r.deletedAt ? 'archived' : 'active',
        targetPath: buildSubmoduleTargetPath(projectId, submodule, r.id),
      }));
    }

    case 'releases':
    case 'release': {
      const rows = await (prisma as any).projectRelease.findMany({
        where: {
          projectId,
          ...(includeArchived ? {} : { isArchived: false }),
          ...idFilter,
        },
        orderBy: { createdAt: 'desc' },
        take: numericIds.length > 0 ? numericIds.length : 200,
        select: { id: true, releaseKey: true, version: true, status: true, isArchived: true },
      });
      return rows.map((r: any) => ({
        value: String(r.id),
        label: `${r.releaseKey} ${r.version}`,
        sublabel: r.status,
        color: '#10B981',
        status: r.isArchived ? 'archived' : 'active',
        targetPath: buildSubmoduleTargetPath(projectId, submodule, r.id),
      }));
    }

    case 'deployment-log': {
      const rows = await (prisma as any).deploymentLog.findMany({
        where: {
          projectId,
          ...(includeArchived ? {} : { isArchived: false }),
          ...idFilter,
        },
        orderBy: { deployedAt: 'desc' },
        take: numericIds.length > 0 ? numericIds.length : 200,
        select: { id: true, deployKey: true, environment: true, version: true, status: true, isArchived: true },
      });
      return rows.map((r: any) => ({
        value: String(r.id),
        label: `${r.deployKey} ${r.environment} (${r.version})`,
        sublabel: r.status,
        color: '#F59E0B',
        status: r.isArchived ? 'archived' : 'active',
        targetPath: buildSubmoduleTargetPath(projectId, submodule, r.id),
      }));
    }

    case 'changelog': {
      const rows = await (prisma as any).changelogEntry.findMany({
        where: {
          projectId,
          ...(includeArchived ? {} : { isArchived: false }),
          ...idFilter,
        },
        orderBy: { entryDate: 'desc' },
        take: numericIds.length > 0 ? numericIds.length : 200,
        select: { id: true, entryKey: true, version: true, changeType: true, isArchived: true },
      });
      return rows.map((r: any) => ({
        value: String(r.id),
        label: `${r.entryKey} ${r.version} (${r.changeType})`,
        sublabel: r.changeType,
        color: '#6366F1',
        status: r.isArchived ? 'archived' : 'active',
        targetPath: buildSubmoduleTargetPath(projectId, submodule, r.id),
      }));
    }

    case 'requirements': {
      const rows = await (prisma as any).requirement.findMany({
        where: {
          projectId,
          ...idFilter,
        },
        orderBy: { createdAt: 'desc' },
        take: numericIds.length > 0 ? numericIds.length : 200,
        select: { id: true, code: true, title: true, workflowStatus: true, priority: true },
      });
      return rows.map((r: any) => ({
        value: String(r.id),
        label: `${r.code} ${r.title}`,
        sublabel: `${r.workflowStatus} • ${r.priority}`,
        color: '#8B5CF6',
        status: 'active',
        targetPath: buildSubmoduleTargetPath(projectId, submodule, r.id),
      }));
    }

    default:
      return [];
  }
}

export async function resolveOptionSource(params: {
  projectId: number;
  kind: OptionSourceKind;
  targetSubmoduleId?: number | null;
  targetRepoId?: number | null;
  customOptions?: CustomStaticOption[];
  q?: string;
  page?: number;
  limit?: number;
}): Promise<OptionSourceResult> {
  const { projectId, kind, targetSubmoduleId, targetRepoId, customOptions, q, page = 1, limit = 25 } = params;

  if (kind === 'custom') {
    const items: ResolvedOptionItem[] = (customOptions || [])
      .slice()
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((o) => ({
        value: o.id,
        label: o.label,
        color: o.color,
        status: 'active',
      }));
    return { ...paginateAndFilter(items, q, page, limit), sourceKind: kind };
  }

  if (kind === 'project_status' || kind === 'project_priority') {
    const items = await resolveProjectChoices(projectId, kind);
    return { ...paginateAndFilter(items, q, page, limit), sourceKind: kind };
  }

  if (kind === 'git_merge' || kind === 'git_commit' || kind === 'git_branch') {
    const res = await resolveGitOptions(projectId, kind, targetRepoId, q);
    return {
      ...paginateAndFilter(res.items, q, page, limit),
      sourceKind: kind,
      error: res.error,
    };
  }

  if (kind === 'submodule_items') {
    if (!targetSubmoduleId) {
      return {
        items: [],
        total: 0,
        page: 1,
        limit,
        hasMore: false,
        sourceKind: kind,
      };
    }
    const items = await resolveSubmoduleOptions(projectId, targetSubmoduleId, { includeArchived: false });
    return { ...paginateAndFilter(items, q, page, limit), sourceKind: kind };
  }

  return {
    items: [],
    total: 0,
    page: 1,
    limit,
    hasMore: false,
    sourceKind: kind,
  };
}

export async function batchResolveReferences(
  projectId: number,
  requests: Array<{
    fieldKey: string;
    kind: OptionSourceKind;
    targetSubmoduleId?: number | null;
    targetRepoId?: number | null;
    customOptions?: CustomStaticOption[];
    values: string[];
  }>
): Promise<Record<string, Record<string, ResolvedReferenceMeta>>> {
  const result: Record<string, Record<string, ResolvedReferenceMeta>> = {};

  for (const req of requests) {
    const uniqueValues = Array.from(new Set((req.values || []).map(String).filter(Boolean)));
    const mapForField: Record<string, ResolvedReferenceMeta> = {};

    if (uniqueValues.length === 0) {
      result[req.fieldKey] = mapForField;
      continue;
    }

    if (req.kind === 'custom') {
      const byId = new Map((req.customOptions || []).map((o) => [String(o.id), o]));
      for (const val of uniqueValues) {
        const opt = byId.get(val);
        mapForField[val] = opt
          ? { value: val, label: opt.label, color: opt.color, status: 'active' }
          : { value: val, label: val, status: 'deleted' };
      }
      result[req.fieldKey] = mapForField;
      continue;
    }

    if (req.kind === 'project_status' || req.kind === 'project_priority') {
      const items = await resolveProjectChoices(projectId, req.kind);
      const byVal = new Map(items.map((i) => [i.value, i]));
      for (const val of uniqueValues) {
        const match = byVal.get(val);
        mapForField[val] = match
          ? {
              value: val,
              label: match.label,
              color: match.color,
              icon: match.icon,
              status: 'active',
            }
          : { value: val, label: val, status: 'active' };
      }
      result[req.fieldKey] = mapForField;
      continue;
    }

    if (req.kind === 'submodule_items') {
      if (req.targetSubmoduleId) {
        const items = await resolveSubmoduleOptions(projectId, req.targetSubmoduleId, {
          includeArchived: true,
          onlyIds: uniqueValues,
        });
        const byVal = new Map(items.map((i) => [i.value, i]));
        for (const val of uniqueValues) {
          const match = byVal.get(val);
          mapForField[val] = match
            ? {
                value: val,
                label: match.label,
                sublabel: match.sublabel,
                color: match.color,
                targetPath: match.targetPath,
                status: match.status || 'active',
              }
            : {
                value: val,
                label: `Unavailable (#${val} removed)`,
                status: 'deleted',
              };
        }
      } else {
        for (const val of uniqueValues) {
          mapForField[val] = { value: val, label: `Unavailable (#${val})`, status: 'deleted' };
        }
      }
      result[req.fieldKey] = mapForField;
      continue;
    }

    if (req.kind === 'git_merge' || req.kind === 'git_commit' || req.kind === 'git_branch') {
      const res = await resolveGitOptions(projectId, req.kind, req.targetRepoId);
      const byVal = new Map(res.items.map((i) => [i.value, i]));
      for (const val of uniqueValues) {
        const match = byVal.get(val);
        if (match) {
          mapForField[val] = {
            value: val,
            label: match.label,
            sublabel: match.sublabel,
            color: match.color,
            status: 'active',
          };
        } else {
          // Graceful fallback formatting for historical commits/branches
          const parts = val.includes(':') ? val.split(':') : [val];
          const tail = parts[parts.length - 1];
          const display =
            req.kind === 'git_commit' && tail.length >= 7 ? tail.slice(0, 7) : tail;
          mapForField[val] = {
            value: val,
            label: display,
            sublabel: res.error ? 'Git lookup offline' : undefined,
            status: 'active',
          };
        }
      }
      result[req.fieldKey] = mapForField;
    }
  }

  return result;
}

export async function getProjectUsersLite(projectId: number): Promise<ProjectUserLite[]> {
  const project = await (prisma as any).project.findUnique({
    where: { id: projectId },
    include: {
      owner: {
        select: { id: true, name: true, email: true, avatarUrl: true, avatarColor: true },
      },
      lead: {
        select: { id: true, name: true, email: true, avatarUrl: true, avatarColor: true },
      },
      members: {
        include: {
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true, avatarColor: true },
          },
        },
      },
      team: {
        include: {
          members: {
            include: {
              user: {
                select: { id: true, name: true, email: true, avatarUrl: true, avatarColor: true },
              },
            },
          },
        },
      },
      organization: {
        include: {
          members: {
            include: {
              user: {
                select: { id: true, name: true, email: true, avatarUrl: true, avatarColor: true },
              },
            },
          },
        },
      },
    },
  });

  if (!project) return [];

  const map = new Map<number, ProjectUserLite>();
  const add = (u: any, roleLabel: string) => {
    if (!u || !u.id || map.has(u.id)) return;
    map.set(u.id, {
      id: u.id,
      name: u.name || u.email || `User #${u.id}`,
      email: u.email || '',
      avatarUrl: u.avatarUrl || null,
      avatarColor: u.avatarColor || '#8B5CF6',
      roleLabel,
    });
  };

  add(project.owner, 'Project Owner');
  add(project.lead, 'Project Lead');
  for (const m of project.members || []) add(m.user, m.role || 'Member');
  for (const tm of project.team?.members || []) add(tm.user, tm.role || 'Team Member');
  for (const om of project.organization?.members || []) add(om.user, om.role || 'Org Member');

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}
