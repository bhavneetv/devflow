import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import { prisma } from '../lib/prisma.js';
import { releasesRouter } from '../routes/releases.routes.js';
import { projectModulesRouter } from '../routes/projectModules.routes.js';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function main() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use('/api/projects/:projectId/release-ops', releasesRouter);
  app.use('/api/projects', projectModulesRouter);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}/api/projects`;

  const ts = Date.now();
  let ownerId = 0;
  let projectId = 0;

  try {
    const owner = await prisma.user.create({
      data: { email: `rel-owner-${ts}@example.com`, name: 'Release Manager', role: 'MEMBER' },
    });
    ownerId = owner.id;

    const token = `devflow_session_${owner.id}_${ts}`;
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    const project = await prisma.project.create({
      data: {
        title: `Release Ops Project ${ts}`,
        ownerId: owner.id,
      },
    });
    projectId = project.id;

    const devMod = await prisma.developmentModule.create({
      data: { projectId, name: 'Core API', slug: `core-api-${ts}` },
    });
    const devSub = await prisma.developmentSubmodule.create({
      data: { projectId, moduleId: devMod.id, name: 'Auth', slug: `auth-${ts}` },
    });
    const devTask = await prisma.developmentTask.create({
      data: {
        projectId,
        taskKey: 'DEV-101',
        sequenceNumber: 1,
        title: 'Implement release pipeline',
        moduleId: devMod.id,
        submoduleId: devSub.id,
        createdById: owner.id,
      },
    });

    const navMod = await prisma.projectModule.create({
      data: { projectId, name: 'Release Ops', position: 0 },
    });
    const relSubA = await prisma.projectSubmodule.create({
      data: { projectId, moduleId: navMod.id, name: 'Release A', type: 'built_in', builtInKey: 'releases', position: 0 },
    });
    const relSubB = await prisma.projectSubmodule.create({
      data: { projectId, moduleId: navMod.id, name: 'Release B', type: 'built_in', builtInKey: 'releases', position: 1 },
    });
    const depSub = await prisma.projectSubmodule.create({
      data: { projectId, moduleId: navMod.id, name: 'Deployment Log', type: 'built_in', builtInKey: 'deployment-log', position: 2 },
    });
    const chgSub = await prisma.projectSubmodule.create({
      data: { projectId, moduleId: navMod.id, name: 'Changelog', type: 'built_in', builtInKey: 'changelog', position: 3 },
    });

    // 1. Create Release in Submodule A
    const createRelRes = await fetch(`${baseUrl}/${projectId}/release-ops/releases`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        version: 'v1.0.0',
        releaseDate: '2026-12-12T00:00:00.000Z',
        status: 'Ready for Release',
        releaseNotes: 'Initial production cut.',
        includedTaskIds: [devTask.id],
        includedPrs: [{ id: '142', number: 142, title: 'Add release pipeline', url: 'https://github.com/org/repo/pull/142' }],
        releaseManagerId: ownerId,
        projectSubmoduleId: relSubA.id,
      }),
    });
    const createRelJson: any = await createRelRes.json();
    assert(createRelJson.success && createRelJson.data.releaseKey === 'REL-001', 'Release created');
    assert(createRelJson.data.includedTasks.length === 1, 'Release linked task persisted');
    assert(createRelJson.data.includedPrs.length === 1, 'Release linked PR persisted');

    // Verify isolation on Submodule B
    const listBRes = await fetch(`${baseUrl}/${projectId}/release-ops/releases?submoduleId=${relSubB.id}`, { headers });
    const listBJson: any = await listBRes.json();
    assert(listBJson.success && listBJson.data.items.length === 0, 'Submodule B release list is isolated');

    // 2. Create Deployment Log
    const createDepRes = await fetch(`${baseUrl}/${projectId}/release-ops/deployments`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        environment: 'Production',
        version: 'v1.0.0',
        releaseId: createRelJson.data.id,
        deployedById: ownerId,
        status: 'Success',
        notes: 'Blue-green rollout zero downtime',
        rollbackLink: 'https://github.com/org/repo/actions/runs/999',
        projectSubmoduleId: depSub.id,
      }),
    });
    const createDepJson: any = await createDepRes.json();
    assert(createDepJson.success && createDepJson.data.deployKey === 'DEP-001', 'Deployment created');
    assert(createDepJson.data.rollbackLink === 'https://github.com/org/repo/actions/runs/999', 'Rollback link persisted');

    // 3. Create Changelog entries (Added, Fixed, Changed)
    for (const changeType of ['Added', 'Fixed', 'Changed'] as const) {
      const chgRes = await fetch(`${baseUrl}/${projectId}/release-ops/changelog`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          version: 'v1.0.0',
          releaseId: createRelJson.data.id,
          changeType,
          visibility: changeType === 'Changed' ? 'Internal' : 'Public',
          description: `${changeType} release ops capability`,
          projectSubmoduleId: chgSub.id,
        }),
      });
      const chgJson: any = await chgRes.json();
      assert(chgJson.success && chgJson.data.changeType === changeType, `Changelog ${changeType} created`);
    }

    // 4. Verify Release detail aggregates linked deployments & changelog entries
    const relDetailRes = await fetch(`${baseUrl}/${projectId}/release-ops/releases/${createRelJson.data.id}`, { headers });
    const relDetailJson: any = await relDetailRes.json();
    assert(relDetailJson.data.deployments.length === 1, 'Release detail includes deployment');
    assert(relDetailJson.data.changelogEntries.length === 3, 'Release detail includes changelog entries');

    console.log('✅ All Release, Deployment Log & Changelog integration assertions passed!');
  } finally {
    if (projectId) {
      await prisma.developmentTask.deleteMany({ where: { projectId } });
      await prisma.project.deleteMany({ where: { id: projectId } });
    }
    if (ownerId) {
      await prisma.user.deleteMany({ where: { id: ownerId } });
    }
    await prisma.$disconnect();
    server.close();
  }
}

main().catch((err) => {
  console.error('❌ releaseOps.test failed:', err);
  process.exit(1);
});
