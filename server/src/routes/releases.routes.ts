import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { getUserIdFromToken } from '../lib/auth.js';
import {
  userSelectLite,
  DEFAULT_ENVIRONMENTS,
  parseJsonSafe,
} from '../services/testing/testingHelpers.js';

export const releasesRouter = Router({ mergeParams: true });

function parseId(param: string | string[] | undefined): number {
  const str = Array.isArray(param) ? param[0] : param;
  return str ? parseInt(str, 10) : NaN;
}

function parsePositiveInt(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isInteger(val) && val > 0) return val;
  if (typeof val === 'string' && /^\d+$/.test(val.trim())) {
    const n = parseInt(val.trim(), 10);
    return n > 0 ? n : undefined;
  }
  return undefined;
}

const RELEASE_STATUSES = ['Planned', 'In Progress', 'Ready for Release', 'Released', 'Rolled Back', 'Cancelled'] as const;
const DEPLOYMENT_STATUSES = ['Pending', 'In Progress', 'Success', 'Failed', 'Rolled Back'] as const;
const CHANGELOG_TYPES = ['Added', 'Fixed', 'Changed'] as const;
const CHANGELOG_VISIBILITIES = ['Public', 'Internal'] as const;

async function checkReleaseOpsAccess(projectId: number, userId: number | null) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      members: true,
      team: { include: { members: true } },
      organization: { include: { members: true } },
      testingConfig: true,
    },
  });

  if (!project) {
    return { allowed: false, notFound: true, project: null, eligibleMemberIds: new Set<number>(), canManage: false };
  }

  const eligibleMemberIds = new Set<number>();
  eligibleMemberIds.add(project.ownerId);
  if (project.leadId) eligibleMemberIds.add(project.leadId);
  project.members.forEach((m) => eligibleMemberIds.add(m.userId));
  project.team?.members.forEach((m) => eligibleMemberIds.add(m.userId));
  project.organization?.members.forEach((m) => eligibleMemberIds.add(m.userId));

  if (!userId) {
    return { allowed: true, notFound: false, project, eligibleMemberIds, canManage: true };
  }

  const member = project.members.find((m) => m.userId === userId);
  const orgMember = project.organization?.members.find((m) => m.userId === userId);
  const isOwner = project.ownerId === userId || project.leadId === userId;
  const roleUpper = (member?.role || orgMember?.role || '').toUpperCase();
  const isViewer = roleUpper === 'VIEWER';

  return {
    allowed: true,
    notFound: false,
    project,
    eligibleMemberIds,
    canManage: isOwner || !isViewer,
  };
}

function serializeRelease(r: any) {
  const includedPrs = parseJsonSafe<any[]>(r.includedPrsJson, []);
  return {
    id: r.id,
    projectId: r.projectId,
    projectSubmoduleId: r.projectSubmoduleId ?? null,
    releaseKey: r.releaseKey,
    sequenceNumber: r.sequenceNumber,
    version: r.version,
    releaseDate: r.releaseDate?.toISOString?.() || r.releaseDate || null,
    status: r.status,
    releaseNotes: r.releaseNotes ?? null,
    includedPrs: Array.isArray(includedPrs) ? includedPrs : [],
    includedTasks: (r.tasks || []).map((rt: any) => ({
      id: rt.task.id,
      taskKey: rt.task.taskKey,
      title: rt.task.title,
      status: rt.task.status,
      priority: rt.task.priority,
    })),
    releaseManagerId: r.releaseManagerId ?? null,
    releaseManager: r.releaseManager || null,
    createdById: r.createdById ?? null,
    createdBy: r.createdBy || null,
    deploymentsCount: r._count?.deployments ?? (r.deployments?.length ?? 0),
    changelogCount: r._count?.changelogEntries ?? (r.changelogEntries?.length ?? 0),
    isArchived: Boolean(r.isArchived),
    archivedAt: r.archivedAt?.toISOString?.() || r.archivedAt || null,
    createdAt: r.createdAt?.toISOString?.() || r.createdAt,
    updatedAt: r.updatedAt?.toISOString?.() || r.updatedAt,
  };
}

function serializeDeployment(d: any) {
  return {
    id: d.id,
    projectId: d.projectId,
    projectSubmoduleId: d.projectSubmoduleId ?? null,
    deployKey: d.deployKey,
    sequenceNumber: d.sequenceNumber,
    environment: d.environment,
    version: d.version,
    releaseId: d.releaseId ?? null,
    release: d.release
      ? {
          id: d.release.id,
          releaseKey: d.release.releaseKey,
          version: d.release.version,
          status: d.release.status,
        }
      : null,
    deployedAt: d.deployedAt?.toISOString?.() || d.deployedAt,
    deployedById: d.deployedById ?? null,
    deployedBy: d.deployedBy || null,
    status: d.status,
    notes: d.notes ?? null,
    rollbackLink: d.rollbackLink ?? null,
    createdById: d.createdById ?? null,
    createdBy: d.createdBy || null,
    isArchived: Boolean(d.isArchived),
    archivedAt: d.archivedAt?.toISOString?.() || d.archivedAt || null,
    createdAt: d.createdAt?.toISOString?.() || d.createdAt,
    updatedAt: d.updatedAt?.toISOString?.() || d.updatedAt,
  };
}

function serializeChangelogEntry(c: any) {
  return {
    id: c.id,
    projectId: c.projectId,
    projectSubmoduleId: c.projectSubmoduleId ?? null,
    entryKey: c.entryKey,
    sequenceNumber: c.sequenceNumber,
    version: c.version,
    releaseId: c.releaseId ?? null,
    release: c.release
      ? {
          id: c.release.id,
          releaseKey: c.release.releaseKey,
          version: c.release.version,
          status: c.release.status,
        }
      : null,
    entryDate: c.entryDate?.toISOString?.() || c.entryDate,
    changeType: c.changeType,
    visibility: c.visibility,
    description: c.description,
    createdById: c.createdById ?? null,
    createdBy: c.createdBy || null,
    isArchived: Boolean(c.isArchived),
    archivedAt: c.archivedAt?.toISOString?.() || c.archivedAt || null,
    createdAt: c.createdAt?.toISOString?.() || c.createdAt,
    updatedAt: c.updatedAt?.toISOString?.() || c.updatedAt,
  };
}

// ─── META ─────────────────────────────────────────────────────────────────────

releasesRouter.get('/meta', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    if (Number.isNaN(projectId)) {
      return res.status(400).json({ success: false, error: 'Invalid project ID' });
    }
    const access = await checkReleaseOpsAccess(projectId, getUserIdFromToken(req));
    if (access.notFound || !access.project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }

    const eligibleIds = Array.from(access.eligibleMemberIds);
    const [members, devTasks, releases, gitRepositories] = await Promise.all([
      eligibleIds.length
        ? prisma.user.findMany({
            where: { id: { in: eligibleIds } },
            select: userSelectLite,
            orderBy: { name: 'asc' },
          })
        : Promise.resolve([]),
      prisma.developmentTask.findMany({
        where: { projectId },
        select: { id: true, taskKey: true, title: true, status: true, priority: true },
        orderBy: { createdAt: 'desc' },
        take: 150,
      }),
      prisma.projectRelease.findMany({
        where: { projectId, isArchived: false },
        select: { id: true, releaseKey: true, version: true, status: true, releaseDate: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.gitRepositoryConnection.findMany({
        where: { projectId },
        select: { id: true, name: true, fullName: true, webUrl: true, defaultBranch: true },
      }),
    ]);

    const rawEnvs = parseJsonSafe<any[]>(access.project.testingConfig?.environmentsJson, DEFAULT_ENVIRONMENTS);
    const environments = (Array.isArray(rawEnvs) && rawEnvs.length ? rawEnvs : DEFAULT_ENVIRONMENTS)
      .filter((e) => !e.isArchived)
      .map((e) => ({ name: e.name, color: e.color || '#38BDF8' }));

    return res.json({
      success: true,
      data: {
        canManage: access.canManage,
        meta: {
          members,
          devTasks,
          releases: releases.map((r) => ({
            ...r,
            releaseDate: r.releaseDate?.toISOString() || null,
          })),
          gitRepositories,
          environments,
        },
      },
    });
  } catch (err: any) {
    console.error('[ReleaseOps] /meta error:', err);
    return res.status(500).json({ success: false, error: 'Failed to load Release Ops metadata' });
  }
});

// ─── RELEASES ─────────────────────────────────────────────────────────────────

const includedPrSchema = z.object({
  id: z.union([z.string(), z.number()]),
  number: z.number().optional().nullable(),
  title: z.string().trim().min(1),
  url: z.string().trim().optional().nullable(),
  repositoryName: z.string().trim().optional().nullable(),
  state: z.string().trim().optional().nullable(),
  provider: z.string().trim().optional().nullable(),
});

const releaseSchema = z.object({
  version: z.string().trim().min(1, 'Version is required').max(80),
  releaseDate: z.string().optional().nullable(),
  status: z.enum(RELEASE_STATUSES).optional().default('Planned'),
  releaseNotes: z.string().optional().nullable(),
  includedTaskIds: z.array(z.number().int().positive()).optional().default([]),
  includedPrs: z.array(includedPrSchema).optional().default([]),
  releaseManagerId: z.number().int().positive().optional().nullable(),
  projectSubmoduleId: z.number().int().positive().optional().nullable(),
});

releasesRouter.get('/releases', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    if (Number.isNaN(projectId)) return res.status(400).json({ success: false, error: 'Invalid project ID' });
    const access = await checkReleaseOpsAccess(projectId, getUserIdFromToken(req));
    if (access.notFound) return res.status(404).json({ success: false, error: 'Project not found' });

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const releaseManagerId = parsePositiveInt(req.query.releaseManagerId);
    const includeArchived = req.query.includeArchived === 'true';
    const projectSubmoduleId = parsePositiveInt(req.query.submoduleId || req.query.projectSubmoduleId);
    const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'updatedAt';
    const sortDir = req.query.sortDir === 'asc' ? 'asc' : 'desc';

    const where: any = { projectId };
    if (projectSubmoduleId) where.projectSubmoduleId = projectSubmoduleId;
    if (!includeArchived) where.isArchived = false;
    if (status && status !== 'ALL' && status !== 'all') where.status = status;
    if (releaseManagerId) where.releaseManagerId = releaseManagerId;
    if (search) {
      where.OR = [
        { releaseKey: { contains: search } },
        { version: { contains: search } },
        { releaseNotes: { contains: search } },
      ];
    }

    const orderBy: any =
      sortBy === 'version'
        ? { version: sortDir }
        : sortBy === 'releaseDate'
        ? { releaseDate: sortDir }
        : sortBy === 'createdAt'
        ? { createdAt: sortDir }
        : { updatedAt: sortDir };

    const rows = await prisma.projectRelease.findMany({
      where,
      include: {
        releaseManager: { select: userSelectLite },
        createdBy: { select: userSelectLite },
        tasks: {
          include: {
            task: { select: { id: true, taskKey: true, title: true, status: true, priority: true } },
          },
        },
        _count: { select: { deployments: true, changelogEntries: true } },
      },
      orderBy,
    });

    return res.json({
      success: true,
      data: {
        canManage: access.canManage,
        items: rows.map(serializeRelease),
      },
    });
  } catch (err: any) {
    console.error('[ReleaseOps] GET /releases error:', err);
    return res.status(500).json({ success: false, error: 'Failed to list releases' });
  }
});

releasesRouter.get('/releases/:releaseId', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const releaseId = parseId(req.params.releaseId);
    if (Number.isNaN(projectId) || Number.isNaN(releaseId)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const access = await checkReleaseOpsAccess(projectId, getUserIdFromToken(req));
    if (access.notFound) return res.status(404).json({ success: false, error: 'Project not found' });

    const row = await prisma.projectRelease.findFirst({
      where: { id: releaseId, projectId },
      include: {
        releaseManager: { select: userSelectLite },
        createdBy: { select: userSelectLite },
        tasks: {
          include: {
            task: { select: { id: true, taskKey: true, title: true, status: true, priority: true } },
          },
        },
        deployments: {
          where: { isArchived: false },
          orderBy: { deployedAt: 'desc' },
          include: { deployedBy: { select: userSelectLite } },
        },
        changelogEntries: {
          where: { isArchived: false },
          orderBy: { entryDate: 'desc' },
          include: { createdBy: { select: userSelectLite } },
        },
        _count: { select: { deployments: true, changelogEntries: true } },
      },
    });

    if (!row) return res.status(404).json({ success: false, error: 'Release not found' });

    return res.json({
      success: true,
      data: {
        ...serializeRelease(row),
        deployments: row.deployments.map(serializeDeployment),
        changelogEntries: row.changelogEntries.map(serializeChangelogEntry),
      },
    });
  } catch (err: any) {
    console.error('[ReleaseOps] GET /releases/:releaseId error:', err);
    return res.status(500).json({ success: false, error: 'Failed to fetch release detail' });
  }
});

releasesRouter.post('/releases', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const userId = getUserIdFromToken(req);
    if (Number.isNaN(projectId)) return res.status(400).json({ success: false, error: 'Invalid project ID' });
    const access = await checkReleaseOpsAccess(projectId, userId);
    if (access.notFound) return res.status(404).json({ success: false, error: 'Project not found' });
    if (!access.canManage) return res.status(403).json({ success: false, error: 'Read-only access' });

    const parsed = releaseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid release payload' });
    }
    const d = parsed.data;

    const maxSeq = await prisma.projectRelease.findFirst({
      where: { projectId },
      orderBy: { sequenceNumber: 'desc' },
      select: { sequenceNumber: true },
    });
    const seq = (maxSeq?.sequenceNumber || 0) + 1;
    const releaseKey = `REL-${String(seq).padStart(3, '0')}`;

    const created = await prisma.projectRelease.create({
      data: {
        projectId,
        projectSubmoduleId: d.projectSubmoduleId ?? null,
        releaseKey,
        sequenceNumber: seq,
        version: d.version,
        releaseDate: d.releaseDate ? new Date(d.releaseDate) : null,
        status: d.status,
        releaseNotes: d.releaseNotes ?? null,
        includedPrsJson: JSON.stringify(d.includedPrs || []),
        releaseManagerId: d.releaseManagerId ?? null,
        createdById: userId ?? null,
        tasks: d.includedTaskIds.length
          ? {
              create: d.includedTaskIds.map((taskId) => ({ taskId })),
            }
          : undefined,
      },
      include: {
        releaseManager: { select: userSelectLite },
        createdBy: { select: userSelectLite },
        tasks: {
          include: {
            task: { select: { id: true, taskKey: true, title: true, status: true, priority: true } },
          },
        },
        _count: { select: { deployments: true, changelogEntries: true } },
      },
    });

    return res.status(201).json({ success: true, data: serializeRelease(created) });
  } catch (err: any) {
    console.error('[ReleaseOps] POST /releases error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Failed to create release' });
  }
});

releasesRouter.patch('/releases/:releaseId', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const releaseId = parseId(req.params.releaseId);
    const userId = getUserIdFromToken(req);
    if (Number.isNaN(projectId) || Number.isNaN(releaseId)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const access = await checkReleaseOpsAccess(projectId, userId);
    if (access.notFound) return res.status(404).json({ success: false, error: 'Project not found' });
    if (!access.canManage) return res.status(403).json({ success: false, error: 'Read-only access' });

    const existing = await prisma.projectRelease.findFirst({ where: { id: releaseId, projectId } });
    if (!existing) return res.status(404).json({ success: false, error: 'Release not found' });

    const updateSchema = releaseSchema.partial().extend({
      isArchived: z.boolean().optional(),
    });
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid payload' });
    }
    const d = parsed.data;

    const updateData: any = {};
    if (d.version !== undefined) updateData.version = d.version;
    if (d.releaseDate !== undefined) updateData.releaseDate = d.releaseDate ? new Date(d.releaseDate) : null;
    if (d.status !== undefined) updateData.status = d.status;
    if (d.releaseNotes !== undefined) updateData.releaseNotes = d.releaseNotes ?? null;
    if (d.includedPrs !== undefined) updateData.includedPrsJson = JSON.stringify(d.includedPrs);
    if (d.releaseManagerId !== undefined) updateData.releaseManagerId = d.releaseManagerId ?? null;
    if (d.isArchived !== undefined) {
      updateData.isArchived = d.isArchived;
      updateData.archivedAt = d.isArchived ? new Date() : null;
    }

    if (d.includedTaskIds !== undefined) {
      await prisma.projectReleaseTask.deleteMany({ where: { releaseId } });
      if (d.includedTaskIds.length > 0) {
        await prisma.projectReleaseTask.createMany({
          data: d.includedTaskIds.map((taskId) => ({ releaseId, taskId })),
          skipDuplicates: true,
        });
      }
    }

    const updated = await prisma.projectRelease.update({
      where: { id: releaseId },
      data: updateData,
      include: {
        releaseManager: { select: userSelectLite },
        createdBy: { select: userSelectLite },
        tasks: {
          include: {
            task: { select: { id: true, taskKey: true, title: true, status: true, priority: true } },
          },
        },
        _count: { select: { deployments: true, changelogEntries: true } },
      },
    });

    return res.json({ success: true, data: serializeRelease(updated) });
  } catch (err: any) {
    console.error('[ReleaseOps] PATCH /releases/:releaseId error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Failed to update release' });
  }
});

releasesRouter.post('/releases/bulk', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const userId = getUserIdFromToken(req);
    if (Number.isNaN(projectId)) return res.status(400).json({ success: false, error: 'Invalid project ID' });
    const access = await checkReleaseOpsAccess(projectId, userId);
    if (!access.canManage) return res.status(403).json({ success: false, error: 'Read-only access' });

    const { ids, action, status } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, error: 'No items selected' });
    }
    const cleanIds = ids.map((x: any) => Number(x)).filter((n: number) => Number.isInteger(n) && n > 0);
    if (action === 'archive') {
      await prisma.projectRelease.updateMany({
        where: { projectId, id: { in: cleanIds } },
        data: { isArchived: true, archivedAt: new Date() },
      });
    } else if (action === 'unarchive') {
      await prisma.projectRelease.updateMany({
        where: { projectId, id: { in: cleanIds } },
        data: { isArchived: false, archivedAt: null },
      });
    } else if (action === 'status' && RELEASE_STATUSES.includes(status)) {
      await prisma.projectRelease.updateMany({
        where: { projectId, id: { in: cleanIds } },
        data: { status },
      });
    }
    return res.json({ success: true, data: { updatedCount: cleanIds.length } });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Bulk action failed' });
  }
});

// ─── DEPLOYMENT LOGS ──────────────────────────────────────────────────────────

const deploymentSchema = z.object({
  environment: z.string().trim().min(1, 'Environment is required').max(60),
  version: z.string().trim().min(1, 'Version is required').max(80),
  releaseId: z.number().int().positive().optional().nullable(),
  deployedAt: z.string().optional().nullable(),
  deployedById: z.number().int().positive().optional().nullable(),
  status: z.enum(DEPLOYMENT_STATUSES).optional().default('Success'),
  notes: z.string().optional().nullable(),
  rollbackLink: z.string().trim().max(1000).optional().nullable(),
  projectSubmoduleId: z.number().int().positive().optional().nullable(),
});

releasesRouter.get('/deployments', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    if (Number.isNaN(projectId)) return res.status(400).json({ success: false, error: 'Invalid project ID' });
    const access = await checkReleaseOpsAccess(projectId, getUserIdFromToken(req));
    if (access.notFound) return res.status(404).json({ success: false, error: 'Project not found' });

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const environment = typeof req.query.environment === 'string' ? req.query.environment.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const version = typeof req.query.version === 'string' ? req.query.version.trim() : '';
    const deployedById = parsePositiveInt(req.query.deployedById);
    const includeArchived = req.query.includeArchived === 'true';
    const projectSubmoduleId = parsePositiveInt(req.query.submoduleId || req.query.projectSubmoduleId);
    const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'deployedAt';
    const sortDir = req.query.sortDir === 'asc' ? 'asc' : 'desc';

    const where: any = { projectId };
    if (projectSubmoduleId) where.projectSubmoduleId = projectSubmoduleId;
    if (!includeArchived) where.isArchived = false;
    if (environment && environment !== 'ALL' && environment !== 'all') where.environment = environment;
    if (status && status !== 'ALL' && status !== 'all') where.status = status;
    if (version && version !== 'ALL' && version !== 'all') where.version = version;
    if (deployedById) where.deployedById = deployedById;
    if (search) {
      where.OR = [
        { deployKey: { contains: search } },
        { version: { contains: search } },
        { environment: { contains: search } },
        { notes: { contains: search } },
      ];
    }

    const orderBy: any =
      sortBy === 'version'
        ? { version: sortDir }
        : sortBy === 'environment'
        ? { environment: sortDir }
        : sortBy === 'updatedAt'
        ? { updatedAt: sortDir }
        : { deployedAt: sortDir };

    const rows = await prisma.deploymentLog.findMany({
      where,
      include: {
        deployedBy: { select: userSelectLite },
        createdBy: { select: userSelectLite },
        release: { select: { id: true, releaseKey: true, version: true, status: true } },
      },
      orderBy,
    });

    return res.json({
      success: true,
      data: {
        canManage: access.canManage,
        items: rows.map(serializeDeployment),
      },
    });
  } catch (err: any) {
    console.error('[ReleaseOps] GET /deployments error:', err);
    return res.status(500).json({ success: false, error: 'Failed to list deployment logs' });
  }
});

releasesRouter.get('/deployments/:deploymentId', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const deploymentId = parseId(req.params.deploymentId);
    if (Number.isNaN(projectId) || Number.isNaN(deploymentId)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const row = await prisma.deploymentLog.findFirst({
      where: { id: deploymentId, projectId },
      include: {
        deployedBy: { select: userSelectLite },
        createdBy: { select: userSelectLite },
        release: { select: { id: true, releaseKey: true, version: true, status: true } },
      },
    });
    if (!row) return res.status(404).json({ success: false, error: 'Deployment log not found' });
    return res.json({ success: true, data: serializeDeployment(row) });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: 'Failed to fetch deployment detail' });
  }
});

releasesRouter.post('/deployments', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const userId = getUserIdFromToken(req);
    if (Number.isNaN(projectId)) return res.status(400).json({ success: false, error: 'Invalid project ID' });
    const access = await checkReleaseOpsAccess(projectId, userId);
    if (access.notFound) return res.status(404).json({ success: false, error: 'Project not found' });
    if (!access.canManage) return res.status(403).json({ success: false, error: 'Read-only access' });

    const parsed = deploymentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid deployment payload' });
    }
    const d = parsed.data;

    const maxSeq = await prisma.deploymentLog.findFirst({
      where: { projectId },
      orderBy: { sequenceNumber: 'desc' },
      select: { sequenceNumber: true },
    });
    const seq = (maxSeq?.sequenceNumber || 0) + 1;
    const deployKey = `DEP-${String(seq).padStart(3, '0')}`;

    const created = await prisma.deploymentLog.create({
      data: {
        projectId,
        projectSubmoduleId: d.projectSubmoduleId ?? null,
        deployKey,
        sequenceNumber: seq,
        environment: d.environment,
        version: d.version,
        releaseId: d.releaseId ?? null,
        deployedAt: d.deployedAt ? new Date(d.deployedAt) : new Date(),
        deployedById: d.deployedById ?? userId ?? null,
        status: d.status,
        notes: d.notes ?? null,
        rollbackLink: d.rollbackLink ?? null,
        createdById: userId ?? null,
      },
      include: {
        deployedBy: { select: userSelectLite },
        createdBy: { select: userSelectLite },
        release: { select: { id: true, releaseKey: true, version: true, status: true } },
      },
    });

    return res.status(201).json({ success: true, data: serializeDeployment(created) });
  } catch (err: any) {
    console.error('[ReleaseOps] POST /deployments error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Failed to log deployment' });
  }
});

releasesRouter.patch('/deployments/:deploymentId', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const deploymentId = parseId(req.params.deploymentId);
    const userId = getUserIdFromToken(req);
    if (Number.isNaN(projectId) || Number.isNaN(deploymentId)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const access = await checkReleaseOpsAccess(projectId, userId);
    if (!access.canManage) return res.status(403).json({ success: false, error: 'Read-only access' });

    const existing = await prisma.deploymentLog.findFirst({ where: { id: deploymentId, projectId } });
    if (!existing) return res.status(404).json({ success: false, error: 'Deployment log not found' });

    const parsed = deploymentSchema.partial().extend({ isArchived: z.boolean().optional() }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid payload' });
    }
    const d = parsed.data;

    const updateData: any = {};
    if (d.environment !== undefined) updateData.environment = d.environment;
    if (d.version !== undefined) updateData.version = d.version;
    if (d.releaseId !== undefined) updateData.releaseId = d.releaseId ?? null;
    if (d.deployedAt !== undefined) updateData.deployedAt = d.deployedAt ? new Date(d.deployedAt) : new Date();
    if (d.deployedById !== undefined) updateData.deployedById = d.deployedById ?? null;
    if (d.status !== undefined) updateData.status = d.status;
    if (d.notes !== undefined) updateData.notes = d.notes ?? null;
    if (d.rollbackLink !== undefined) updateData.rollbackLink = d.rollbackLink ?? null;
    if (d.isArchived !== undefined) {
      updateData.isArchived = d.isArchived;
      updateData.archivedAt = d.isArchived ? new Date() : null;
    }

    const updated = await prisma.deploymentLog.update({
      where: { id: deploymentId },
      data: updateData,
      include: {
        deployedBy: { select: userSelectLite },
        createdBy: { select: userSelectLite },
        release: { select: { id: true, releaseKey: true, version: true, status: true } },
      },
    });

    return res.json({ success: true, data: serializeDeployment(updated) });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to update deployment log' });
  }
});

releasesRouter.post('/deployments/bulk', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const userId = getUserIdFromToken(req);
    if (Number.isNaN(projectId)) return res.status(400).json({ success: false, error: 'Invalid project ID' });
    const access = await checkReleaseOpsAccess(projectId, userId);
    if (!access.canManage) return res.status(403).json({ success: false, error: 'Read-only access' });

    const { ids, action, status } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, error: 'No items selected' });
    }
    const cleanIds = ids.map((x: any) => Number(x)).filter((n: number) => Number.isInteger(n) && n > 0);
    if (action === 'archive') {
      await prisma.deploymentLog.updateMany({
        where: { projectId, id: { in: cleanIds } },
        data: { isArchived: true, archivedAt: new Date() },
      });
    } else if (action === 'unarchive') {
      await prisma.deploymentLog.updateMany({
        where: { projectId, id: { in: cleanIds } },
        data: { isArchived: false, archivedAt: null },
      });
    } else if (action === 'status' && DEPLOYMENT_STATUSES.includes(status)) {
      await prisma.deploymentLog.updateMany({
        where: { projectId, id: { in: cleanIds } },
        data: { status },
      });
    }
    return res.json({ success: true, data: { updatedCount: cleanIds.length } });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Bulk action failed' });
  }
});

// ─── CHANGELOG ENTRIES ────────────────────────────────────────────────────────

const changelogSchema = z.object({
  version: z.string().trim().min(1, 'Version is required').max(80),
  releaseId: z.number().int().positive().optional().nullable(),
  entryDate: z.string().optional().nullable(),
  changeType: z.enum(CHANGELOG_TYPES).optional().default('Added'),
  visibility: z.enum(CHANGELOG_VISIBILITIES).optional().default('Public'),
  description: z.string().trim().min(1, 'Description is required'),
  projectSubmoduleId: z.number().int().positive().optional().nullable(),
});

releasesRouter.get('/changelog', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    if (Number.isNaN(projectId)) return res.status(400).json({ success: false, error: 'Invalid project ID' });
    const access = await checkReleaseOpsAccess(projectId, getUserIdFromToken(req));
    if (access.notFound) return res.status(404).json({ success: false, error: 'Project not found' });

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const changeType = typeof req.query.changeType === 'string' ? req.query.changeType.trim() : '';
    const visibility = typeof req.query.visibility === 'string' ? req.query.visibility.trim() : '';
    const version = typeof req.query.version === 'string' ? req.query.version.trim() : '';
    const includeArchived = req.query.includeArchived === 'true';
    const projectSubmoduleId = parsePositiveInt(req.query.submoduleId || req.query.projectSubmoduleId);
    const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'entryDate';
    const sortDir = req.query.sortDir === 'asc' ? 'asc' : 'desc';

    const where: any = { projectId };
    if (projectSubmoduleId) where.projectSubmoduleId = projectSubmoduleId;
    if (!includeArchived) where.isArchived = false;
    if (changeType && changeType !== 'ALL' && changeType !== 'all') where.changeType = changeType;
    if (visibility && visibility !== 'ALL' && visibility !== 'all') where.visibility = visibility;
    if (version && version !== 'ALL' && version !== 'all') where.version = version;
    if (search) {
      where.OR = [
        { entryKey: { contains: search } },
        { version: { contains: search } },
        { description: { contains: search } },
      ];
    }

    const orderBy: any =
      sortBy === 'version'
        ? { version: sortDir }
        : sortBy === 'changeType'
        ? { changeType: sortDir }
        : sortBy === 'updatedAt'
        ? { updatedAt: sortDir }
        : { entryDate: sortDir };

    const rows = await prisma.changelogEntry.findMany({
      where,
      include: {
        createdBy: { select: userSelectLite },
        release: { select: { id: true, releaseKey: true, version: true, status: true } },
      },
      orderBy,
    });

    return res.json({
      success: true,
      data: {
        canManage: access.canManage,
        items: rows.map(serializeChangelogEntry),
      },
    });
  } catch (err: any) {
    console.error('[ReleaseOps] GET /changelog error:', err);
    return res.status(500).json({ success: false, error: 'Failed to list changelog entries' });
  }
});

releasesRouter.get('/changelog/:entryId', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const entryId = parseId(req.params.entryId);
    if (Number.isNaN(projectId) || Number.isNaN(entryId)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const row = await prisma.changelogEntry.findFirst({
      where: { id: entryId, projectId },
      include: {
        createdBy: { select: userSelectLite },
        release: { select: { id: true, releaseKey: true, version: true, status: true } },
      },
    });
    if (!row) return res.status(404).json({ success: false, error: 'Changelog entry not found' });
    return res.json({ success: true, data: serializeChangelogEntry(row) });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: 'Failed to fetch changelog entry' });
  }
});

releasesRouter.post('/changelog', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const userId = getUserIdFromToken(req);
    if (Number.isNaN(projectId)) return res.status(400).json({ success: false, error: 'Invalid project ID' });
    const access = await checkReleaseOpsAccess(projectId, userId);
    if (access.notFound) return res.status(404).json({ success: false, error: 'Project not found' });
    if (!access.canManage) return res.status(403).json({ success: false, error: 'Read-only access' });

    const parsed = changelogSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid changelog payload' });
    }
    const d = parsed.data;

    const maxSeq = await prisma.changelogEntry.findFirst({
      where: { projectId },
      orderBy: { sequenceNumber: 'desc' },
      select: { sequenceNumber: true },
    });
    const seq = (maxSeq?.sequenceNumber || 0) + 1;
    const entryKey = `CHG-${String(seq).padStart(3, '0')}`;

    const created = await prisma.changelogEntry.create({
      data: {
        projectId,
        projectSubmoduleId: d.projectSubmoduleId ?? null,
        entryKey,
        sequenceNumber: seq,
        version: d.version,
        releaseId: d.releaseId ?? null,
        entryDate: d.entryDate ? new Date(d.entryDate) : new Date(),
        changeType: d.changeType,
        visibility: d.visibility,
        description: d.description,
        createdById: userId ?? null,
      },
      include: {
        createdBy: { select: userSelectLite },
        release: { select: { id: true, releaseKey: true, version: true, status: true } },
      },
    });

    return res.status(201).json({ success: true, data: serializeChangelogEntry(created) });
  } catch (err: any) {
    console.error('[ReleaseOps] POST /changelog error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Failed to create changelog entry' });
  }
});

releasesRouter.patch('/changelog/:entryId', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const entryId = parseId(req.params.entryId);
    const userId = getUserIdFromToken(req);
    if (Number.isNaN(projectId) || Number.isNaN(entryId)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const access = await checkReleaseOpsAccess(projectId, userId);
    if (!access.canManage) return res.status(403).json({ success: false, error: 'Read-only access' });

    const existing = await prisma.changelogEntry.findFirst({ where: { id: entryId, projectId } });
    if (!existing) return res.status(404).json({ success: false, error: 'Changelog entry not found' });

    const parsed = changelogSchema.partial().extend({ isArchived: z.boolean().optional() }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid payload' });
    }
    const d = parsed.data;

    const updateData: any = {};
    if (d.version !== undefined) updateData.version = d.version;
    if (d.releaseId !== undefined) updateData.releaseId = d.releaseId ?? null;
    if (d.entryDate !== undefined) updateData.entryDate = d.entryDate ? new Date(d.entryDate) : new Date();
    if (d.changeType !== undefined) updateData.changeType = d.changeType;
    if (d.visibility !== undefined) updateData.visibility = d.visibility;
    if (d.description !== undefined) updateData.description = d.description;
    if (d.isArchived !== undefined) {
      updateData.isArchived = d.isArchived;
      updateData.archivedAt = d.isArchived ? new Date() : null;
    }

    const updated = await prisma.changelogEntry.update({
      where: { id: entryId },
      data: updateData,
      include: {
        createdBy: { select: userSelectLite },
        release: { select: { id: true, releaseKey: true, version: true, status: true } },
      },
    });

    return res.json({ success: true, data: serializeChangelogEntry(updated) });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to update changelog entry' });
  }
});

releasesRouter.post('/changelog/bulk', async (req: Request, res: Response) => {
  try {
    const projectId = parseId(req.params.projectId);
    const userId = getUserIdFromToken(req);
    if (Number.isNaN(projectId)) return res.status(400).json({ success: false, error: 'Invalid project ID' });
    const access = await checkReleaseOpsAccess(projectId, userId);
    if (!access.canManage) return res.status(403).json({ success: false, error: 'Read-only access' });

    const { ids, action, changeType, visibility } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, error: 'No items selected' });
    }
    const cleanIds = ids.map((x: any) => Number(x)).filter((n: number) => Number.isInteger(n) && n > 0);
    if (action === 'archive') {
      await prisma.changelogEntry.updateMany({
        where: { projectId, id: { in: cleanIds } },
        data: { isArchived: true, archivedAt: new Date() },
      });
    } else if (action === 'unarchive') {
      await prisma.changelogEntry.updateMany({
        where: { projectId, id: { in: cleanIds } },
        data: { isArchived: false, archivedAt: null },
      });
    } else if (action === 'type' && CHANGELOG_TYPES.includes(changeType)) {
      await prisma.changelogEntry.updateMany({
        where: { projectId, id: { in: cleanIds } },
        data: { changeType },
      });
    } else if (action === 'visibility' && CHANGELOG_VISIBILITIES.includes(visibility)) {
      await prisma.changelogEntry.updateMany({
        where: { projectId, id: { in: cleanIds } },
        data: { visibility },
      });
    }
    return res.json({ success: true, data: { updatedCount: cleanIds.length } });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Bulk action failed' });
  }
});
