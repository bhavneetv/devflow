import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { prisma } from '../lib/prisma.js';
import { getUserIdFromToken } from '../lib/auth.js';
import {
  CustomFieldSchema,
  CustomModuleViewConfig,
  CustomSummaryCard,
  OPTION_CHOICE_FIELD_TYPES,
  OptionSourceKind,
  SummaryCardFilterRule,
  parseJsonSafe,
} from '../services/customModules/customModuleTypes.js';
import {
  extractEntryTitle,
  sanitizeFieldSchemas,
  sanitizeSummaryCards,
  sanitizeViewConfig,
  validateAndMergeEntryData,
} from '../services/customModules/customModuleValidator.js';
import {
  batchResolveReferences,
  getProjectUsersLite,
  resolveOptionSource,
} from '../services/customModules/optionSourceResolver.js';
import { evaluateSummaryCards } from '../services/customModules/customModuleSummary.js';

export const customModulesRouter = Router({ mergeParams: true });

function parseId(param: string | string[] | undefined): number {
  const str = Array.isArray(param) ? param[0] : param;
  return str ? parseInt(str, 10) : NaN;
}

function deriveEntryPrefix(name: string): string {
  const words = String(name || 'CM')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return words
      .slice(0, 4)
      .map((w) => w[0].toUpperCase())
      .join('');
  }
  const clean = (words[0] || 'CM').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return (clean.slice(0, 3) || 'CM');
}

function buildStarterFields(): CustomFieldSchema[] {
  return [
    {
      id: 'fld_auto_id',
      key: 'entry_id',
      label: 'Entry ID',
      type: 'auto_id',
      position: 0,
      width: 'half',
      isHidden: false,
      config: {},
    },
    {
      id: 'fld_title',
      key: 'title',
      label: 'Title',
      type: 'short_text',
      position: 1,
      width: 'half',
      isHidden: false,
      isTitleField: true,
      config: {
        required: true,
        placeholder: 'Enter a descriptive title...',
      },
    },
  ];
}

function buildStarterSummaryCards(): CustomSummaryCard[] {
  return [
    {
      id: 'card_total',
      title: 'Total Entries',
      icon: 'layers',
      color: '#8B5CF6',
      position: 0,
      calculation: 'total_count',
      targetFieldKey: null,
      clickFilter: null,
    },
  ];
}

async function ensureProjectAndSubmodule(
  projectId: number,
  submoduleId: number
): Promise<
  | { ok: false; errorStatus: number; error: string }
  | { ok: true; project: any; submodule: any }
> {
  if (!Number.isFinite(projectId) || !Number.isFinite(submoduleId)) {
    return { ok: false, errorStatus: 400, error: 'Invalid projectId or submoduleId' };
  }
  const project = await (prisma as any).project.findUnique({
    where: { id: projectId },
    select: { id: true, title: true },
  });
  if (!project) {
    return { ok: false, errorStatus: 404, error: 'Project not found' };
  }
  const submodule = await (prisma as any).projectSubmodule.findFirst({
    where: { id: submoduleId, projectId },
    include: {
      module: { select: { id: true, name: true, icon: true } },
    },
  });
  if (!submodule) {
    return { ok: false, errorStatus: 404, error: 'Submodule not found' };
  }
  return { ok: true, project, submodule };
}

async function getOrCreateDefinition(projectId: number, submodule: any, userId: number | null) {
  let def = await (prisma as any).customModuleDefinition.findUnique({
    where: { submoduleId: submodule.id },
  });
  if (!def) {
    def = await (prisma as any).customModuleDefinition.create({
      data: {
        projectId,
        submoduleId: submodule.id,
        entryPrefix: deriveEntryPrefix(submodule.name),
        nextSequence: 1,
        fieldsJson: JSON.stringify(buildStarterFields()),
        summaryCardsJson: JSON.stringify(buildStarterSummaryCards()),
        viewConfigJson: JSON.stringify({
          pageSize: 20,
          sortBy: 'createdAt',
          sortDir: 'desc',
        }),
        version: 1,
        updatedById: userId,
      },
    });
  }
  return def;
}

function serializeDefinition(def: any) {
  return {
    id: def.id,
    projectId: def.projectId,
    submoduleId: def.submoduleId,
    entryPrefix: def.entryPrefix,
    nextSequence: def.nextSequence,
    fields: parseJsonSafe<CustomFieldSchema[]>(def.fieldsJson, []),
    summaryCards: parseJsonSafe<CustomSummaryCard[]>(def.summaryCardsJson, []),
    viewConfig: parseJsonSafe<CustomModuleViewConfig>(def.viewConfigJson, {
      pageSize: 20,
      sortBy: 'createdAt',
      sortDir: 'desc',
    }),
    version: def.version,
    createdAt: def.createdAt,
    updatedAt: def.updatedAt,
  };
}

function extractFilterComparable(raw: unknown): unknown {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    if ('amount' in raw) return (raw as any).amount;
    if ('end' in raw) return (raw as any).end || (raw as any).start;
    if ('value' in raw) return (raw as any).value;
    if ('id' in raw) return (raw as any).id;
  }
  return raw;
}

function matchesFilterRule(
  entry: any,
  data: Record<string, unknown>,
  rule: SummaryCardFilterRule
): boolean {
  const { fieldKey, operator, value } = rule;
  const raw =
    fieldKey === '__createdAt'
      ? entry.createdAt
      : fieldKey === '__updatedAt'
      ? entry.updatedAt
      : data[fieldKey];

  if (operator === 'not_empty') {
    if (raw === null || raw === undefined || raw === '') return false;
    if (Array.isArray(raw)) return raw.length > 0;
    return true;
  }

  if (operator === 'overdue') {
    const dateVal =
      raw && typeof raw === 'object' ? (raw as any).end || (raw as any).start : raw;
    if (!dateVal) return false;
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const ts = new Date(String(dateVal)).getTime();
    return Number.isFinite(ts) && ts < todayMidnight;
  }

  if (operator === 'last_days') {
    if (!raw) return false;
    const days = Number(value) === 30 ? 30 : 7;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const ts = new Date(String(raw)).getTime();
    return Number.isFinite(ts) && ts >= cutoff;
  }

  if (operator === 'in') {
    const allowed = Array.isArray(value) ? value.map((v) => String(v).toLowerCase()) : [];
    if (allowed.length === 0) return true;
    if (Array.isArray(raw)) {
      return raw.some((item) => allowed.includes(String(extractFilterComparable(item)).toLowerCase()));
    }
    return allowed.includes(String(extractFilterComparable(raw) ?? '').toLowerCase());
  }

  if (operator === 'contains') {
    const needle = String(value ?? '').trim().toLowerCase();
    if (!needle) return true;
    if (raw === null || raw === undefined) return false;
    return JSON.stringify(raw).toLowerCase().includes(needle);
  }

  if (operator === 'gt' || operator === 'lt') {
    const numVal = Number(extractFilterComparable(raw));
    const numTarget = Number(value);
    if (!Number.isFinite(numVal) || !Number.isFinite(numTarget)) return false;
    return operator === 'gt' ? numVal > numTarget : numVal < numTarget;
  }

  // eq / neq
  const target = String(value ?? '').trim().toLowerCase();
  const isEqual = (() => {
    if (raw === null || raw === undefined) return false;
    if (Array.isArray(raw)) {
      return raw.some((item) => {
        if (item && typeof item === 'object') {
          const candidate = (item as any).id ?? (item as any).value ?? (item as any).label;
          return String(candidate ?? '').trim().toLowerCase() === target;
        }
        return String(item).trim().toLowerCase() === target;
      });
    }
    return String(extractFilterComparable(raw) ?? '').trim().toLowerCase() === target;
  })();

  return operator === 'neq' ? !isEqual : isEqual;
}

async function resolveEntryRefsForList(
  projectId: number,
  fields: CustomFieldSchema[],
  entries: Array<{ data: Record<string, unknown> }>
) {
  const requests: Array<{
    fieldKey: string;
    kind: OptionSourceKind;
    targetSubmoduleId?: number | null;
    targetRepoId?: number | null;
    customOptions?: any[];
    values: string[];
  }> = [];

  for (const field of fields) {
    const isLink = field.type === 'module_link';
    const isDynamicOption =
      OPTION_CHOICE_FIELD_TYPES.has(field.type) &&
      field.config?.optionSource &&
      field.config.optionSource.kind !== 'custom';

    if (!isLink && !isDynamicOption) continue;

    const valuesSet = new Set<string>();
    for (const entry of entries) {
      const val = entry.data[field.key];
      if (val === null || val === undefined || val === '') continue;
      if (Array.isArray(val)) {
        for (const item of val) {
          if (item !== null && item !== undefined && String(item).trim() !== '') {
            valuesSet.add(String(typeof item === 'object' ? (item as any).id ?? (item as any).value ?? '' : item));
          }
        }
      } else {
        valuesSet.add(String(val));
      }
    }

    if (valuesSet.size === 0) continue;

    if (isLink) {
      requests.push({
        fieldKey: field.key,
        kind: 'submodule_items',
        targetSubmoduleId: field.config?.moduleLink?.targetSubmoduleId ?? null,
        values: Array.from(valuesSet),
      });
    } else if (field.config?.optionSource) {
      requests.push({
        fieldKey: field.key,
        kind: field.config.optionSource.kind,
        targetSubmoduleId: field.config.optionSource.targetSubmoduleId ?? null,
        targetRepoId: field.config.optionSource.targetRepoId ?? null,
        customOptions: field.config.optionSource.customOptions,
        values: Array.from(valuesSet),
      });
    }
  }

  if (requests.length === 0) return {};
  return batchResolveReferences(projectId, requests);
}

// GET /api/projects/:projectId/custom-modules/meta
customModulesRouter.get('/meta', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    if (!Number.isFinite(projectId)) {
      return res.status(400).json({ success: false, error: 'Invalid projectId' });
    }
    const project = await (prisma as any).project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }

    const [projectSubmodules, projectRepos, projectUsers] = await Promise.all([
      (prisma as any).projectSubmodule.findMany({
        where: { projectId },
        include: { module: { select: { id: true, name: true, icon: true } } },
        orderBy: [{ moduleId: 'asc' }, { position: 'asc' }],
      }),
      (prisma as any).gitRepositoryConnection.findMany({
        where: { projectId },
        select: { id: true, name: true, fullName: true, defaultBranch: true },
        orderBy: { createdAt: 'asc' },
      }),
      getProjectUsersLite(projectId),
    ]);

    res.json({
      success: true,
      data: {
        projectSubmodules: projectSubmodules.map((s: any) => ({
          id: s.id,
          name: s.name,
          moduleId: s.moduleId,
          moduleName: s.module?.name || 'Module',
          type: s.type,
          builtInKey: s.builtInKey,
          icon: s.icon,
        })),
        projectRepos,
        projectUsers,
      },
    });
  } catch (err: any) {
    console.error('Error loading custom module project meta:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to load meta' });
  }
});

interface LinkedDependencyInfo {
  fieldKey: string;
  fieldLabel: string;
  targetSubmoduleId: number;
  targetSubmoduleName: string;
  targetSubmoduleType: string;
  targetBuiltInKey?: string | null;
}

function extractFieldSubmoduleLinks(fields: CustomFieldSchema[]): Array<{
  fieldKey: string;
  fieldLabel: string;
  targetSubmoduleId: number;
}> {
  const deps: Array<{ fieldKey: string; fieldLabel: string; targetSubmoduleId: number }> = [];
  for (const f of fields) {
    if (f.type === 'module_link' && f.config?.moduleLink?.targetSubmoduleId) {
      deps.push({
        fieldKey: f.key,
        fieldLabel: f.label,
        targetSubmoduleId: Number(f.config.moduleLink.targetSubmoduleId),
      });
    } else if (
      f.config?.optionSource?.kind === 'submodule_items' &&
      f.config.optionSource.targetSubmoduleId
    ) {
      deps.push({
        fieldKey: f.key,
        fieldLabel: f.label,
        targetSubmoduleId: Number(f.config.optionSource.targetSubmoduleId),
      });
    }
  }
  return deps;
}

async function evaluateTemplateCompatibility(params: {
  sourceProjectId: number;
  sourceProjectTitle: string;
  sourceSubmoduleName: string;
  targetProjectId: number;
  fields: CustomFieldSchema[];
}): Promise<{
  compatible: boolean;
  incompatibleReason: string | null;
  linkedDependencies: LinkedDependencyInfo[];
  remappedFields: CustomFieldSchema[];
}> {
  const rawLinks = extractFieldSubmoduleLinks(params.fields);
  if (rawLinks.length === 0) {
    return {
      compatible: true,
      incompatibleReason: null,
      linkedDependencies: [],
      remappedFields: params.fields,
    };
  }

  const targetIds = Array.from(new Set(rawLinks.map((d) => d.targetSubmoduleId)));
  const referencedSubs = await (prisma as any).projectSubmodule.findMany({
    where: { id: { in: targetIds } },
    select: { id: true, name: true, type: true, builtInKey: true, projectId: true },
  });
  const refById = new Map<number, any>(referencedSubs.map((s: any) => [s.id, s]));

  const currentProjectSubs = await (prisma as any).projectSubmodule.findMany({
    where: { projectId: params.targetProjectId },
    select: { id: true, name: true, type: true, builtInKey: true },
  });
  const currentById = new Map<number, any>(currentProjectSubs.map((s: any) => [s.id, s]));

  const linkedDependencies: LinkedDependencyInfo[] = [];
  const remapTargetId = new Map<number, number>();
  const problems: string[] = [];

  for (const dep of rawLinks) {
    const srcTarget = refById.get(dep.targetSubmoduleId);
    const depInfo: LinkedDependencyInfo = {
      fieldKey: dep.fieldKey,
      fieldLabel: dep.fieldLabel,
      targetSubmoduleId: dep.targetSubmoduleId,
      targetSubmoduleName: srcTarget?.name || `#${dep.targetSubmoduleId}`,
      targetSubmoduleType: srcTarget?.type || 'custom',
      targetBuiltInKey: srcTarget?.builtInKey || null,
    };
    linkedDependencies.push(depInfo);

    if (params.sourceProjectId === params.targetProjectId) {
      if (!currentById.has(dep.targetSubmoduleId)) {
        problems.push(
          `Field "${dep.fieldLabel}" links to "${depInfo.targetSubmoduleName}", which no longer exists in this project.`
        );
      }
      continue;
    }

    // Cross-project reuse check:
    // Custom module links across projects cannot link to Project A's independent submodule.
    // Built-in links only work if the target project also has that built-in submodule.
    if (!srcTarget || !srcTarget.builtInKey) {
      problems.push(
        `Cannot link "${depInfo.targetSubmoduleName}" (field "${dep.fieldLabel}") from "${params.sourceProjectTitle}" because this project does not have that linked custom module.`
      );
      continue;
    }

    const matchingBuiltIn = currentProjectSubs.find(
      (cs: any) => cs.builtInKey === srcTarget.builtInKey
    );
    if (!matchingBuiltIn) {
      problems.push(
        `Cannot link "${depInfo.targetSubmoduleName}" (field "${dep.fieldLabel}") because this project does not contain that module.`
      );
      continue;
    }

    remapTargetId.set(dep.targetSubmoduleId, matchingBuiltIn.id);
  }

  const compatible = problems.length === 0;
  const remappedFields: CustomFieldSchema[] = compatible
    ? params.fields.map((f) => {
        if (f.type === 'module_link' && f.config?.moduleLink?.targetSubmoduleId) {
          const mapped = remapTargetId.get(Number(f.config.moduleLink.targetSubmoduleId));
          if (mapped) {
            return {
              ...f,
              config: {
                ...f.config,
                moduleLink: { ...f.config.moduleLink, targetSubmoduleId: mapped },
              },
            };
          }
        }
        if (
          f.config?.optionSource?.kind === 'submodule_items' &&
          f.config.optionSource.targetSubmoduleId
        ) {
          const mapped = remapTargetId.get(Number(f.config.optionSource.targetSubmoduleId));
          if (mapped) {
            return {
              ...f,
              config: {
                ...f.config,
                optionSource: { ...f.config.optionSource, targetSubmoduleId: mapped },
              },
            };
          }
        }
        return f;
      })
    : params.fields;

  return {
    compatible,
    incompatibleReason: problems.length > 0 ? problems[0] : null,
    linkedDependencies,
    remappedFields,
  };
}

// GET /api/projects/:projectId/custom-modules/library
customModulesRouter.get('/library', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const userId = getUserIdFromToken(req);

    if (!Number.isFinite(projectId)) {
      return res.status(400).json({ success: false, error: 'Invalid projectId' });
    }

    const currentProject = await (prisma as any).project.findUnique({
      where: { id: projectId },
      select: { id: true, title: true, organizationId: true },
    });
    if (!currentProject) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }

    const projectOrClauses: any[] = [{ id: projectId }];
    if (currentProject.organizationId) {
      projectOrClauses.push({ organizationId: currentProject.organizationId });
    }
    if (userId) {
      projectOrClauses.push(
        { ownerId: userId },
        { leadId: userId },
        { members: { some: { userId } } },
        { team: { members: { some: { userId } } } }
      );
    }

    const definitions = await (prisma as any).customModuleDefinition.findMany({
      where: {
        project: { OR: projectOrClauses },
      },
      include: {
        project: { select: { id: true, title: true, organizationId: true } },
        submodule: {
          include: {
            module: { select: { id: true, name: true, icon: true } },
          },
        },
        _count: { select: { entries: true } },
      },
      orderBy: [{ updatedAt: 'desc' }],
    });

    const items = [];
    for (const def of definitions) {
      if (!def.submodule) continue;
      const fields = parseJsonSafe<CustomFieldSchema[]>(def.fieldsJson, []);
      const summaryCards = parseJsonSafe<CustomSummaryCard[]>(def.summaryCardsJson, []);
      const compat = await evaluateTemplateCompatibility({
        sourceProjectId: def.projectId,
        sourceProjectTitle: def.project?.title || `Project #${def.projectId}`,
        sourceSubmoduleName: def.submodule.name,
        targetProjectId: projectId,
        fields,
      });

      const scope =
        def.projectId === projectId
          ? 'current_project'
          : currentProject.organizationId &&
            def.project?.organizationId === currentProject.organizationId
          ? 'organization'
          : 'other_project';

      items.push({
        definitionId: def.id,
        submoduleId: def.submodule.id,
        submoduleName: def.submodule.name,
        submoduleIcon: def.submodule.icon,
        moduleId: def.submodule.moduleId,
        moduleName: def.submodule.module?.name || 'Module',
        projectId: def.projectId,
        projectTitle: def.project?.title || `Project #${def.projectId}`,
        scope,
        entryPrefix: def.entryPrefix,
        fields,
        summaryCards,
        entryCount: def._count?.entries || 0,
        compatible: compat.compatible,
        incompatibleReason: compat.incompatibleReason,
        linkedDependencies: compat.linkedDependencies,
      });
    }

    res.json({ success: true, data: items });
  } catch (err: any) {
    console.error('Error loading custom module library:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to load custom module library' });
  }
});

// POST /api/projects/:projectId/custom-modules/:submoduleId/import-template
customModulesRouter.post('/:submoduleId/import-template', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);
    const sourceSubmoduleId = Number(req.body?.sourceSubmoduleId);
    const userId = getUserIdFromToken(req);

    const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
    if (!ctx.ok) {
      return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
    }

    if (!Number.isFinite(sourceSubmoduleId) || sourceSubmoduleId <= 0) {
      return res.status(400).json({ success: false, error: 'Valid sourceSubmoduleId is required' });
    }

    const sourceDef = await (prisma as any).customModuleDefinition.findUnique({
      where: { submoduleId: sourceSubmoduleId },
      include: {
        project: { select: { id: true, title: true } },
        submodule: { select: { id: true, name: true } },
      },
    });
    if (!sourceDef) {
      return res.status(404).json({ success: false, error: 'Selected custom module template not found' });
    }

    const sourceFields = parseJsonSafe<CustomFieldSchema[]>(sourceDef.fieldsJson, []);
    const sourceCards = parseJsonSafe<CustomSummaryCard[]>(sourceDef.summaryCardsJson, []);

    const compat = await evaluateTemplateCompatibility({
      sourceProjectId: sourceDef.projectId,
      sourceProjectTitle: sourceDef.project?.title || `Project #${sourceDef.projectId}`,
      sourceSubmoduleName: sourceDef.submodule?.name || 'Custom Module',
      targetProjectId: projectId,
      fields: sourceFields,
    });

    if (!compat.compatible) {
      return res.status(400).json({
        success: false,
        error: compat.incompatibleReason || 'Selected module has incompatible cross-project links.',
      });
    }

    const targetDef = await getOrCreateDefinition(projectId, ctx.submodule, userId);
    const updated = await (prisma as any).customModuleDefinition.update({
      where: { id: targetDef.id },
      data: {
        entryPrefix: deriveEntryPrefix(ctx.submodule.name),
        fieldsJson: JSON.stringify(compat.remappedFields),
        summaryCardsJson: JSON.stringify(sourceCards),
        viewConfigJson: sourceDef.viewConfigJson,
        version: { increment: 1 },
        updatedById: userId,
      },
    });

    res.json({ success: true, data: serializeDefinition(updated) });
  } catch (err: any) {
    console.error('Error importing custom module template:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to apply custom template' });
  }
});

// GET /api/projects/:projectId/custom-modules/:submoduleId/definition
customModulesRouter.get('/:submoduleId/definition', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);
    const userId = getUserIdFromToken(req);

    const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
    if (!ctx.ok) {
      return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
    }

    const def = await getOrCreateDefinition(projectId, ctx.submodule, userId);

    const [projectSubmodules, projectRepos, projectUsers] = await Promise.all([
      (prisma as any).projectSubmodule.findMany({
        where: { projectId },
        include: { module: { select: { id: true, name: true, icon: true } } },
        orderBy: [{ moduleId: 'asc' }, { position: 'asc' }],
      }),
      (prisma as any).gitRepositoryConnection.findMany({
        where: { projectId },
        select: { id: true, name: true, fullName: true, defaultBranch: true },
        orderBy: { createdAt: 'asc' },
      }),
      getProjectUsersLite(projectId),
    ]);

    res.json({
      success: true,
      data: {
        definition: serializeDefinition(def),
        submodule: {
          id: ctx.submodule.id,
          name: ctx.submodule.name,
          moduleId: ctx.submodule.moduleId,
          moduleName: ctx.submodule.module?.name,
          type: ctx.submodule.type,
        },
        projectSubmodules: projectSubmodules.map((s: any) => ({
          id: s.id,
          name: s.name,
          moduleId: s.moduleId,
          moduleName: s.module?.name || 'Module',
          type: s.type,
          builtInKey: s.builtInKey,
          icon: s.icon,
          color: s.color,
        })),
        projectRepos,
        projectUsers,
      },
    });
  } catch (err: any) {
    console.error('Error loading custom module definition:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to load definition' });
  }
});

// PUT /api/projects/:projectId/custom-modules/:submoduleId/definition
customModulesRouter.put('/:submoduleId/definition', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);
    const userId = getUserIdFromToken(req);

    const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
    if (!ctx.ok) {
      return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
    }

    const existing = await getOrCreateDefinition(projectId, ctx.submodule, userId);

    const updateData: Record<string, unknown> = {
      version: { increment: 1 },
      updatedById: userId,
    };

    if (typeof req.body?.entryPrefix === 'string' && req.body.entryPrefix.trim()) {
      updateData.entryPrefix = req.body.entryPrefix
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .toUpperCase()
        .slice(0, 10) || existing.entryPrefix;
    }

    let nextFields: CustomFieldSchema[] | null = null;
    if (req.body?.fields !== undefined) {
      const sanitized = sanitizeFieldSchemas(req.body.fields);
      if (!sanitized.valid) {
        return res.status(400).json({ success: false, error: sanitized.error });
      }
      nextFields = sanitized.fields;
      updateData.fieldsJson = JSON.stringify(sanitized.fields);
    }

    if (req.body?.summaryCards !== undefined) {
      const sanitizedCards = sanitizeSummaryCards(req.body.summaryCards);
      if (!sanitizedCards.valid) {
        return res.status(400).json({ success: false, error: sanitizedCards.error });
      }
      updateData.summaryCardsJson = JSON.stringify(sanitizedCards.cards);
    }

    if (req.body?.viewConfig !== undefined) {
      const sanitizedView = sanitizeViewConfig(req.body.viewConfig);
      updateData.viewConfigJson = JSON.stringify(sanitizedView);
    }

    const updated = await (prisma as any).customModuleDefinition.update({
      where: { id: existing.id },
      data: updateData,
    });

    // If fields changed, recompute denormalized entry titles cleanly WITHOUT deleting hidden/removed data keys
    if (nextFields) {
      const entries = await (prisma as any).customModuleEntry.findMany({
        where: { definitionId: existing.id },
        select: { id: true, entryKey: true, title: true, dataJson: true },
      });
      for (const e of entries) {
        const data = parseJsonSafe<Record<string, unknown>>(e.dataJson, {});
        const recomputedTitle = extractEntryTitle(nextFields, data, e.entryKey);
        if (recomputedTitle !== e.title) {
          await (prisma as any).customModuleEntry.update({
            where: { id: e.id },
            data: { title: recomputedTitle },
          });
        }
      }
    }

    res.json({ success: true, data: serializeDefinition(updated) });
  } catch (err: any) {
    console.error('Error saving custom module definition:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to save definition' });
  }
});

// PUT /api/projects/:projectId/custom-modules/:submoduleId/summary-cards
customModulesRouter.put('/:submoduleId/summary-cards', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);
    const userId = getUserIdFromToken(req);

    const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
    if (!ctx.ok) {
      return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
    }

    const def = await getOrCreateDefinition(projectId, ctx.submodule, userId);
    const sanitizedCards = sanitizeSummaryCards(req.body?.summaryCards ?? []);
    if (!sanitizedCards.valid) {
      return res.status(400).json({ success: false, error: sanitizedCards.error });
    }

    const updated = await (prisma as any).customModuleDefinition.update({
      where: { id: def.id },
      data: {
        summaryCardsJson: JSON.stringify(sanitizedCards.cards),
        version: { increment: 1 },
        updatedById: userId,
      },
    });

    const entries = await (prisma as any).customModuleEntry.findMany({
      where: { projectId, submoduleId, isArchived: false },
      select: { id: true, entryKey: true, dataJson: true, createdAt: true, updatedAt: true },
    });

    const fields = parseJsonSafe<CustomFieldSchema[]>(updated.fieldsJson, []);
    const computed = await evaluateSummaryCards(sanitizedCards.cards, entries, projectId, fields);

    res.json({
      success: true,
      data: {
        summaryCards: sanitizedCards.cards,
        results: computed,
      },
    });
  } catch (err: any) {
    console.error('Error updating summary cards:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to update summary cards' });
  }
});

// GET /api/projects/:projectId/custom-modules/:submoduleId/summary
customModulesRouter.get('/:submoduleId/summary', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);
    const userId = getUserIdFromToken(req);

    const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
    if (!ctx.ok) {
      return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
    }

    const def = await getOrCreateDefinition(projectId, ctx.submodule, userId);
    const fields = parseJsonSafe<CustomFieldSchema[]>(def.fieldsJson, []);
    const cards = parseJsonSafe<CustomSummaryCard[]>(def.summaryCardsJson, []);

    const entries = await (prisma as any).customModuleEntry.findMany({
      where: { projectId, submoduleId, isArchived: false },
      select: { id: true, entryKey: true, dataJson: true, createdAt: true, updatedAt: true },
    });

    const results = await evaluateSummaryCards(cards, entries, projectId, fields);
    res.json({ success: true, data: { cards, results } });
  } catch (err: any) {
    console.error('Error computing custom module summary:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to compute summary' });
  }
});

// GET /api/projects/:projectId/custom-modules/:submoduleId/entries
customModulesRouter.get('/:submoduleId/entries', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);
    const userId = getUserIdFromToken(req);

    const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
    if (!ctx.ok) {
      return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
    }

    const def = await getOrCreateDefinition(projectId, ctx.submodule, userId);
    const fields = parseJsonSafe<CustomFieldSchema[]>(def.fieldsJson, []);

    const includeArchived = req.query.includeArchived === 'true';
    const search = String(req.query.search || '').trim().toLowerCase();
    const sortBy = String(req.query.sortBy || 'createdAt');
    const sortDir = req.query.sortDir === 'asc' ? 'asc' : 'desc';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20));
    const filterRules = parseJsonSafe<SummaryCardFilterRule[]>(
      typeof req.query.filters === 'string' ? req.query.filters : '[]',
      []
    );

    const rawEntries = await (prisma as any).customModuleEntry.findMany({
      where: {
        projectId,
        submoduleId,
        ...(includeArchived ? {} : { isArchived: false }),
      },
      include: {
        createdBy: { select: { id: true, name: true, email: true, avatarUrl: true, avatarColor: true } },
        updatedBy: { select: { id: true, name: true, email: true, avatarUrl: true, avatarColor: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const hydrated = rawEntries.map((row: any) => ({
      ...row,
      data: parseJsonSafe<Record<string, unknown>>(row.dataJson, {}),
    }));

    const filtered = hydrated.filter((row: any) => {
      if (search) {
        const hay = `${row.entryKey} ${row.title || ''} ${row.dataJson || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      for (const rule of filterRules) {
        if (!rule || !rule.fieldKey) continue;
        if (!matchesFilterRule(row, row.data, rule)) return false;
      }
      return true;
    });

    filtered.sort((a: any, b: any) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'createdAt' || sortBy === '__createdAt') {
        return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * mul;
      }
      if (sortBy === 'updatedAt' || sortBy === '__updatedAt') {
        return (new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()) * mul;
      }
      if (sortBy === 'sequenceNumber' || sortBy === 'entryKey') {
        return (a.sequenceNumber - b.sequenceNumber) * mul;
      }
      if (sortBy === 'title') {
        return String(a.title || '').localeCompare(String(b.title || '')) * mul;
      }
      const fieldKey = sortBy.startsWith('data.') ? sortBy.slice(5) : sortBy;
      const va = extractFilterComparable(a.data[fieldKey]);
      const vb = extractFilterComparable(b.data[fieldKey]);
      if (va === undefined || va === null) return 1;
      if (vb === undefined || vb === null) return -1;
      if (typeof va === 'number' && typeof vb === 'number') {
        return (va - vb) * mul;
      }
      return String(va).localeCompare(String(vb), undefined, { numeric: true }) * mul;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * limit;
    const paged = filtered.slice(start, start + limit);

    const resolvedRefs = await resolveEntryRefsForList(projectId, fields, paged);

    res.json({
      success: true,
      data: {
        items: paged.map((e: any) => ({
          id: e.id,
          projectId: e.projectId,
          submoduleId: e.submoduleId,
          definitionId: e.definitionId,
          entryKey: e.entryKey,
          sequenceNumber: e.sequenceNumber,
          title: e.title,
          data: e.data,
          isArchived: e.isArchived,
          archivedAt: e.archivedAt,
          createdBy: e.createdBy,
          updatedBy: e.updatedBy,
          createdAt: e.createdAt,
          updatedAt: e.updatedAt,
        })),
        total,
        page: safePage,
        limit,
        totalPages,
        resolvedRefs,
      },
    });
  } catch (err: any) {
    console.error('Error listing custom module entries:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to list entries' });
  }
});

// GET /api/projects/:projectId/custom-modules/:submoduleId/entries/:entryId
customModulesRouter.get('/:submoduleId/entries/:entryId', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);
    const entryId = parseId(req.params.entryId);

    const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
    if (!ctx.ok) {
      return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
    }

    const entry = await (prisma as any).customModuleEntry.findFirst({
      where: { id: entryId, projectId, submoduleId },
      include: {
        definition: true,
        createdBy: { select: { id: true, name: true, email: true, avatarUrl: true, avatarColor: true } },
        updatedBy: { select: { id: true, name: true, email: true, avatarUrl: true, avatarColor: true } },
      },
    });

    if (!entry) {
      return res.status(404).json({ success: false, error: 'Entry not found' });
    }

    const fields = parseJsonSafe<CustomFieldSchema[]>(entry.definition?.fieldsJson, []);
    const data = parseJsonSafe<Record<string, unknown>>(entry.dataJson, {});
    const resolvedRefs = await resolveEntryRefsForList(projectId, fields, [{ data }]);

    res.json({
      success: true,
      data: {
        entry: {
          id: entry.id,
          projectId: entry.projectId,
          submoduleId: entry.submoduleId,
          definitionId: entry.definitionId,
          entryKey: entry.entryKey,
          sequenceNumber: entry.sequenceNumber,
          title: entry.title,
          data,
          isArchived: entry.isArchived,
          archivedAt: entry.archivedAt,
          createdBy: entry.createdBy,
          updatedBy: entry.updatedBy,
          createdAt: entry.createdAt,
          updatedAt: entry.updatedAt,
        },
        resolvedRefs,
      },
    });
  } catch (err: any) {
    console.error('Error loading custom module entry:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to load entry' });
  }
});

// POST /api/projects/:projectId/custom-modules/:submoduleId/entries
customModulesRouter.post('/:submoduleId/entries', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);
    const userId = getUserIdFromToken(req);

    const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
    if (!ctx.ok) {
      return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
    }

    const def = await getOrCreateDefinition(projectId, ctx.submodule, userId);
    const fields = parseJsonSafe<CustomFieldSchema[]>(def.fieldsJson, []);
    const incomingData =
      req.body?.data && typeof req.body.data === 'object' ? req.body.data : {};

    const validation = validateAndMergeEntryData(fields, incomingData, {});
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        fieldErrors: validation.fieldErrors,
      });
    }

    const created = await (prisma as any).$transaction(async (tx: any) => {
      const currentDef = await tx.customModuleDefinition.findUnique({
        where: { id: def.id },
      });
      const seq = currentDef.nextSequence || 1;
      const entryKey = `${currentDef.entryPrefix || 'CM'}-${String(seq).padStart(3, '0')}`;
      const title = extractEntryTitle(fields, validation.mergedData, entryKey);

      await tx.customModuleDefinition.update({
        where: { id: def.id },
        data: { nextSequence: seq + 1 },
      });

      return tx.customModuleEntry.create({
        data: {
          projectId,
          submoduleId,
          definitionId: def.id,
          entryKey,
          sequenceNumber: seq,
          title,
          dataJson: JSON.stringify(validation.mergedData),
          createdById: userId,
          updatedById: userId,
        },
        include: {
          createdBy: { select: { id: true, name: true, email: true, avatarUrl: true, avatarColor: true } },
          updatedBy: { select: { id: true, name: true, email: true, avatarUrl: true, avatarColor: true } },
        },
      });
    });

    const data = parseJsonSafe<Record<string, unknown>>(created.dataJson, {});
    const resolvedRefs = await resolveEntryRefsForList(projectId, fields, [{ data }]);

    res.status(201).json({
      success: true,
      data: {
        entry: {
          ...created,
          data,
        },
        resolvedRefs,
      },
    });
  } catch (err: any) {
    console.error('Error creating custom module entry:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to create entry' });
  }
});

// PATCH /api/projects/:projectId/custom-modules/:submoduleId/entries/:entryId
customModulesRouter.patch('/:submoduleId/entries/:entryId', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);
    const entryId = parseId(req.params.entryId);
    const userId = getUserIdFromToken(req);

    const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
    if (!ctx.ok) {
      return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
    }

    const existing = await (prisma as any).customModuleEntry.findFirst({
      where: { id: entryId, projectId, submoduleId },
      include: { definition: true },
    });
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Entry not found' });
    }

    const fields = parseJsonSafe<CustomFieldSchema[]>(existing.definition?.fieldsJson, []);
    const existingData = parseJsonSafe<Record<string, unknown>>(existing.dataJson, {});

    const updatePayload: Record<string, unknown> = {
      updatedById: userId,
    };

    if (typeof req.body?.isArchived === 'boolean') {
      updatePayload.isArchived = req.body.isArchived;
      updatePayload.archivedAt = req.body.isArchived ? new Date() : null;
    }

    if (req.body?.data && typeof req.body.data === 'object') {
      const validation = validateAndMergeEntryData(fields, req.body.data, existingData);
      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          error: 'Validation failed',
          fieldErrors: validation.fieldErrors,
        });
      }
      updatePayload.dataJson = JSON.stringify(validation.mergedData);
      updatePayload.title = extractEntryTitle(fields, validation.mergedData, existing.entryKey);
    }

    const updated = await (prisma as any).customModuleEntry.update({
      where: { id: existing.id },
      data: updatePayload,
      include: {
        createdBy: { select: { id: true, name: true, email: true, avatarUrl: true, avatarColor: true } },
        updatedBy: { select: { id: true, name: true, email: true, avatarUrl: true, avatarColor: true } },
      },
    });

    const data = parseJsonSafe<Record<string, unknown>>(updated.dataJson, {});
    const resolvedRefs = await resolveEntryRefsForList(projectId, fields, [{ data }]);

    res.json({
      success: true,
      data: {
        entry: {
          ...updated,
          data,
        },
        resolvedRefs,
      },
    });
  } catch (err: any) {
    console.error('Error updating custom module entry:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to update entry' });
  }
});

// DELETE /api/projects/:projectId/custom-modules/:submoduleId/entries/:entryId
customModulesRouter.delete('/:submoduleId/entries/:entryId', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);
    const entryId = parseId(req.params.entryId);

    const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
    if (!ctx.ok) {
      return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
    }

    const existing = await (prisma as any).customModuleEntry.findFirst({
      where: { id: entryId, projectId, submoduleId },
      select: { id: true },
    });
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Entry not found' });
    }

    await (prisma as any).customModuleEntry.delete({ where: { id: existing.id } });
    res.json({ success: true });
  } catch (err: any) {
    console.error('Error deleting custom module entry:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to delete entry' });
  }
});

// GET /api/projects/:projectId/custom-modules/:submoduleId/option-sources
customModulesRouter.get('/:submoduleId/option-sources', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);

    if (submoduleId !== 0) {
      const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
      if (!ctx.ok) {
        return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
      }
    } else if (!Number.isFinite(projectId)) {
      return res.status(400).json({ success: false, error: 'Invalid projectId' });
    }

    const kind = String(req.query.kind || 'custom') as OptionSourceKind;
    const targetSubmoduleId = req.query.targetSubmoduleId
      ? parseId(String(req.query.targetSubmoduleId))
      : null;
    const targetRepoId = req.query.targetRepoId ? parseId(String(req.query.targetRepoId)) : null;
    const fieldKey = typeof req.query.fieldKey === 'string' ? req.query.fieldKey : null;
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const page = parseInt(String(req.query.page || '1'), 10) || 1;
    const limit = parseInt(String(req.query.limit || '25'), 10) || 25;

    let customOptions: any[] | undefined;
    if (kind === 'custom' && fieldKey && submoduleId > 0) {
      const def = await (prisma as any).customModuleDefinition.findUnique({
        where: { submoduleId },
        select: { fieldsJson: true },
      });
      if (def) {
        const fields = parseJsonSafe<CustomFieldSchema[]>(def.fieldsJson, []);
        const matchField = fields.find((f) => f.key === fieldKey);
        customOptions = matchField?.config?.optionSource?.customOptions;
      }
    }

    const result = await resolveOptionSource({
      projectId,
      kind,
      targetSubmoduleId: Number.isFinite(targetSubmoduleId as any) ? targetSubmoduleId : null,
      targetRepoId: Number.isFinite(targetRepoId as any) ? targetRepoId : null,
      customOptions,
      q,
      page,
      limit,
    });

    res.json({ success: true, data: result });
  } catch (err: any) {
    console.error('Error resolving option sources:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to resolve options' });
  }
});

// POST /api/projects/:projectId/custom-modules/:submoduleId/resolve-refs
customModulesRouter.post('/:submoduleId/resolve-refs', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);

    const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
    if (!ctx.ok) {
      return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
    }

    const requests = Array.isArray(req.body?.requests) ? req.body.requests : [];
    const resolved = await batchResolveReferences(projectId, requests);
    res.json({ success: true, data: resolved });
  } catch (err: any) {
    console.error('Error resolving references:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to resolve references' });
  }
});

// GET /api/projects/:projectId/custom-modules/:submoduleId/members
customModulesRouter.get('/:submoduleId/members', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);

    const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
    if (!ctx.ok) {
      return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
    }

    const members = await getProjectUsersLite(projectId);
    res.json({ success: true, data: members });
  } catch (err: any) {
    console.error('Error loading project members:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to load members' });
  }
});

// POST /api/projects/:projectId/custom-modules/:submoduleId/upload
customModulesRouter.post('/:submoduleId/upload', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const submoduleId = parseId(req.params.submoduleId);

    const ctx = await ensureProjectAndSubmodule(projectId, submoduleId);
    if (!ctx.ok) {
      return res.status(ctx.errorStatus).json({ success: false, error: ctx.error });
    }

    const rawFiles = Array.isArray(req.body?.files) ? req.body.files : [];
    if (rawFiles.length === 0) {
      return res.status(400).json({ success: false, error: 'No files provided' });
    }

    const MAX_BYTES = 5 * 1024 * 1024;
    const uploaded: Array<{
      id: string;
      name: string;
      mimeType: string;
      sizeBytes: number;
      url: string;
      isImage: boolean;
      uploadedAt: string;
    }> = [];

    for (const file of rawFiles) {
      const name = String(file?.name || 'attachment').slice(0, 180);
      const mimeType = String(file?.mimeType || 'application/octet-stream');
      const rawBase64 = String(file?.base64 || '');
      if (!rawBase64) continue;

      const cleanedBase64 = rawBase64.replace(/^data:[^;]+;base64,/, '');
      const buffer = Buffer.from(cleanedBase64, 'base64');
      if (buffer.length > MAX_BYTES) {
        return res.status(400).json({
          success: false,
          error: `File "${name}" exceeds the 5 MB attachment limit`,
        });
      }

      const dataUri = rawBase64.startsWith('data:')
        ? rawBase64
        : `data:${mimeType};base64,${cleanedBase64}`;

      uploaded.push({
        id: crypto.randomUUID(),
        name,
        mimeType,
        sizeBytes: buffer.length,
        url: dataUri,
        isImage: mimeType.startsWith('image/'),
        uploadedAt: new Date().toISOString(),
      });
    }

    res.json({ success: true, data: uploaded });
  } catch (err: any) {
    console.error('Error uploading custom module attachment:', err);
    res.status(500).json({ success: false, error: err.message || 'Upload failed' });
  }
});
