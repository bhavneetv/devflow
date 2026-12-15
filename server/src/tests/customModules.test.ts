import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import { prisma } from '../lib/prisma.js';
import { customModulesRouter } from '../routes/customModules.routes.js';
import { projectModulesRouter } from '../routes/projectModules.routes.js';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function main() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));
  app.use('/api/projects/:projectId/custom-modules', customModulesRouter);
  app.use('/api/projects', projectModulesRouter);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}/api/projects`;

  const ts = Date.now();
  let ownerId = 0;
  let projectId = 0;
  let projectBId = 0;

  try {
    const owner = await prisma.user.create({
      data: { email: `cm-owner-${ts}@example.com`, name: 'Custom Builder Owner', role: 'MEMBER' },
    });
    ownerId = owner.id;

    const token = `devflow_session_${owner.id}_${ts}`;
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    const project = await prisma.project.create({
      data: {
        title: `Custom Module Test Project ${ts}`,
        ownerId: owner.id,
      },
    });
    projectId = project.id;

    const navMod = await prisma.projectModule.create({
      data: { projectId, name: 'Operations', position: 0 },
    });
    const defectSub = await prisma.projectSubmodule.create({
      data: {
        projectId,
        moduleId: navMod.id,
        name: 'Defects',
        type: 'built_in',
        builtInKey: 'defects',
        position: 0,
      },
    });
    const defect = await prisma.qaDefect.create({
      data: {
        projectId,
        defectKey: 'DEF-012',
        sequenceNumber: 12,
        title: 'Login button not working',
        status: 'Open',
        severity: 'Critical',
        projectSubmoduleId: defectSub.id,
        reporterId: ownerId,
      },
    });

    const vendorSub = await prisma.projectSubmodule.create({
      data: {
        projectId,
        moduleId: navMod.id,
        name: 'Vendor Tracker',
        type: 'custom',
        builtInKey: null,
        position: 1,
      },
    });

    // 1. Auto-created default definition loads without role locks
    const initDefRes = await fetch(
      `${baseUrl}/${projectId}/custom-modules/${vendorSub.id}/definition`,
      { headers }
    );
    const initDefJson: any = await initDefRes.json();
    assert(initDefRes.status === 200 && initDefJson.success, 'Initial definition loads cleanly');
    assert(
      initDefJson.data.definition.entryPrefix === 'VT',
      `Entry prefix derived as VT (got ${initDefJson.data.definition.entryPrefix})`
    );
    assert(
      initDefJson.data.projectSubmodules.some((s: any) => s.id === defectSub.id),
      'Project submodules list includes Defects submodule'
    );

    // 2. Save custom field schema covering diverse types, option sources, module_link, and summary cards
    const schemaFields = [
      { id: 'f1', key: 'entry_id', label: 'ID', type: 'auto_id', position: 0, width: 'half', config: {} },
      { id: 'f2', key: 'name', label: 'Vendor Name', type: 'short_text', position: 1, width: 'half', isTitleField: true, config: { required: true } },
      { id: 'f3', key: 'contact_email', label: 'Email', type: 'email', position: 2, width: 'half', config: { required: true } },
      { id: 'f4', key: 'budget', label: 'Annual Cost', type: 'currency', position: 3, width: 'half', config: { currencyCode: 'USD', min: 0 } },
      {
        id: 'f5',
        key: 'status',
        label: 'Status',
        type: 'dropdown',
        position: 4,
        width: 'half',
        config: {
          optionSource: { kind: 'project_status' },
        },
      },
      {
        id: 'f6',
        key: 'linked_defect',
        label: 'Related Defect',
        type: 'module_link',
        position: 5,
        width: 'half',
        config: {
          moduleLink: { targetSubmoduleId: defectSub.id, allowMultiple: true },
        },
      },
      {
        id: 'f7',
        key: 'due_date',
        label: 'Renewal Date',
        type: 'date',
        position: 6,
        width: 'half',
        config: {},
      },
      {
        id: 'f8',
        key: 'notes',
        label: 'Internal Notes',
        type: 'long_text',
        position: 7,
        width: 'full',
        config: {},
      },
    ];

    const summaryCards = [
      { id: 'c1', title: 'Total Vendors', icon: 'layers', color: '#8B5CF6', position: 0, calculation: 'total_count' },
      { id: 'c2', title: 'Total Spend', icon: 'dollar-sign', color: '#10B981', position: 1, calculation: 'number_sum', targetFieldKey: 'budget' },
      { id: 'c3', title: 'Overdue Renewals', icon: 'alert-triangle', color: '#EF4444', position: 2, calculation: 'overdue_count', targetFieldKey: 'due_date' },
      { id: 'c4', title: 'By Status', icon: 'pie-chart', color: '#3B82F6', position: 3, calculation: 'select_breakdown', targetFieldKey: 'status' },
    ];

    const saveDefRes = await fetch(
      `${baseUrl}/${projectId}/custom-modules/${vendorSub.id}/definition`,
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({ entryPrefix: 'VND', fields: schemaFields, summaryCards }),
      }
    );
    const saveDefJson: any = await saveDefRes.json();
    assert(saveDefRes.status === 200 && saveDefJson.success, 'Custom schema & summary cards saved');
    assert(saveDefJson.data.fields.length === 8, '8 schema fields persisted');

    // 3. Reject invalid email on entry creation
    const invalidEntryRes = await fetch(
      `${baseUrl}/${projectId}/custom-modules/${vendorSub.id}/entries`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          data: {
            name: 'Acme Cloud',
            contact_email: 'not-an-email',
          },
        }),
      }
    );
    const invalidEntryJson: any = await invalidEntryRes.json();
    assert(invalidEntryRes.status === 400 && invalidEntryJson.fieldErrors?.contact_email, 'Invalid email rejected');

    // 4. Create two valid entries (one overdue, linking defect DEF-012)
    const create1Res = await fetch(
      `${baseUrl}/${projectId}/custom-modules/${vendorSub.id}/entries`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          data: {
            name: 'Acme Cloud',
            contact_email: 'ops@acme.io',
            budget: { amount: 12000, currency: 'USD' },
            status: 'In Progress',
            linked_defect: [String(defect.id)],
            due_date: '2025-01-01',
            notes: 'Critical hosting contract',
          },
        }),
      }
    );
    const create1Json: any = await create1Res.json();
    assert(create1Res.status === 201 && create1Json.data.entry.entryKey === 'VND-001', 'First entry VND-001 created');
    assert(
      create1Json.data.resolvedRefs?.linked_defect?.[String(defect.id)]?.label ===
        'DEF-012 Login button not working',
      'Cross-module link resolved to DEF-012 Login button not working'
    );

    const create2Res = await fetch(
      `${baseUrl}/${projectId}/custom-modules/${vendorSub.id}/entries`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          data: {
            name: 'Beta CDN',
            contact_email: 'billing@betacdn.io',
            budget: { amount: 8000, currency: 'USD' },
            status: 'Completed',
            due_date: '2029-12-31',
          },
        }),
      }
    );
    const create2Json: any = await create2Res.json();
    assert(create2Res.status === 201 && create2Json.data.entry.entryKey === 'VND-002', 'Second entry VND-002 created');

    // 5. Hide 'notes' field and remove 'contact_email' from schema -> existing entry data MUST remain intact
    const updatedSchema = schemaFields
      .filter((f) => f.key !== 'contact_email')
      .map((f) => (f.key === 'notes' ? { ...f, isHidden: true } : f));

    await fetch(`${baseUrl}/${projectId}/custom-modules/${vendorSub.id}/definition`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ fields: updatedSchema }),
    });

    await fetch(
      `${baseUrl}/${projectId}/custom-modules/${vendorSub.id}/entries/${create1Json.data.entry.id}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ data: { status: 'Completed' } }),
      }
    );

    const fetched1Res = await fetch(
      `${baseUrl}/${projectId}/custom-modules/${vendorSub.id}/entries/${create1Json.data.entry.id}`,
      { headers }
    );
    const fetched1Json: any = await fetched1Res.json();
    assert(
      fetched1Json.data.entry.data.contact_email === 'ops@acme.io' &&
        fetched1Json.data.entry.data.notes === 'Critical hosting contract',
      'Hidden & removed field historical entry values preserved on update'
    );

    // 6. Test deleted linked defect graceful tombstone resolution
    await prisma.qaDefect.delete({ where: { id: defect.id } });
    const refRes = await fetch(
      `${baseUrl}/${projectId}/custom-modules/${vendorSub.id}/entries/${create1Json.data.entry.id}`,
      { headers }
    );
    const refJson: any = await refRes.json();
    assert(
      refJson.data.resolvedRefs?.linked_defect?.[String(defect.id)]?.status === 'deleted',
      'Deleted cross-module target reports deleted tombstone cleanly without crashing'
    );

    // 7. Test summary cards calculations & breakdown
    const sumRes = await fetch(
      `${baseUrl}/${projectId}/custom-modules/${vendorSub.id}/summary`,
      { headers }
    );
    const sumJson: any = await sumRes.json();
    const sumMap = new Map(sumJson.data.results.map((r: any) => [r.cardId, r]));
    assert((sumMap.get('c1') as any)?.value === 2, 'Total count = 2');
    assert((sumMap.get('c2') as any)?.value === 20000, 'Total spend sum = 20000');
    assert((sumMap.get('c3') as any)?.value === 1, 'Overdue renewals = 1');
    assert((sumMap.get('c4') as any)?.breakdown?.length >= 1, 'Select breakdown populated');

    // 8. Test live option source queries (project_status & submodule_items)
    const statusOptRes = await fetch(
      `${baseUrl}/${projectId}/custom-modules/${vendorSub.id}/option-sources?kind=project_status`,
      { headers }
    );
    const statusOptJson: any = await statusOptRes.json();
    assert(statusOptJson.data.items.length >= 5, 'project_status live options resolved');

    // 9. Test duplicate custom submodule copies schema & optional entries independently
    const dupRes = await fetch(
      `${baseUrl}/${projectId}/submodules/${vendorSub.id}/duplicate`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          copyMode: 'independent',
          includeData: true,
          name: 'Vendor Tracker Copy',
        }),
      }
    );
    const dupJson: any = await dupRes.json();
    assert(dupRes.status === 200 && dupJson.success, 'Custom submodule duplicated');

    const dupDefRes = await fetch(
      `${baseUrl}/${projectId}/custom-modules/${dupJson.data.id}/definition`,
      { headers }
    );
    const dupDefJson: any = await dupDefRes.json();
    assert(
      dupDefJson.data.definition.fields.length === updatedSchema.length,
      'Duplicated custom submodule copied field schema'
    );
    const dupEntriesRes = await fetch(
      `${baseUrl}/${projectId}/custom-modules/${dupJson.data.id}/entries`,
      { headers }
    );
    const dupEntriesJson: any = await dupEntriesRes.json();
    assert(dupEntriesJson.data.total === 2, 'Duplicated custom submodule copied 2 entries independently');

    // 10. Test library & cross-project link incompatibility error + unlinked template reuse
    // 10a: Create another custom submodule in Project A and a custom module linking to it
    const otherCustomSub = await prisma.projectSubmodule.create({
      data: {
        projectId,
        moduleId: navMod.id,
        name: 'Contracts',
        type: 'custom',
        builtInKey: null,
        position: 2,
      },
    });
    const linkedCustomSub = await prisma.projectSubmodule.create({
      data: {
        projectId,
        moduleId: navMod.id,
        name: 'Linked Custom Tracker',
        type: 'custom',
        builtInKey: null,
        position: 3,
      },
    });
    await fetch(`${baseUrl}/${projectId}/custom-modules/${linkedCustomSub.id}/definition`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        entryPrefix: 'LCT',
        fields: [
          {
            id: 'lf1',
            key: 'title',
            label: 'Title',
            type: 'short_text',
            position: 0,
            isTitleField: true,
            config: { required: true },
          },
          {
            id: 'lf2',
            key: 'contract_ref',
            label: 'Contract Link',
            type: 'dropdown',
            position: 1,
            config: {
              optionSource: { kind: 'submodule_items', targetSubmoduleId: otherCustomSub.id },
            },
          },
        ],
        summaryCards: [{ id: 'lc1', title: 'Total', icon: 'layers', color: '#8B5CF6', position: 0, calculation: 'total_count' }],
      }),
    });

    // Unlinked custom module in Project A
    const standaloneCustomSub = await prisma.projectSubmodule.create({
      data: {
        projectId,
        moduleId: navMod.id,
        name: 'Standalone Audit',
        type: 'custom',
        builtInKey: null,
        position: 4,
      },
    });
    await fetch(`${baseUrl}/${projectId}/custom-modules/${standaloneCustomSub.id}/definition`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        entryPrefix: 'AUD',
        fields: [
          { id: 'sf1', key: 'finding', label: 'Finding', type: 'short_text', position: 0, config: { required: true } },
        ],
        summaryCards: [],
      }),
    });

    // Project B without Project A's custom submodules
    const projectB = await prisma.project.create({
      data: { title: `Project B ${ts}`, ownerId: owner.id },
    });
    projectBId = projectB.id;
    const modB = await prisma.projectModule.create({
      data: { projectId: projectBId, name: 'Ops B', position: 0 },
    });
    const targetSubB = await prisma.projectSubmodule.create({
      data: {
        projectId: projectBId,
        moduleId: modB.id,
        name: 'Adopted Module',
        type: 'custom',
        builtInKey: null,
        position: 0,
      },
    });

    const libRes = await fetch(`${baseUrl}/${projectBId}/custom-modules/library`, { headers });
    const libJson: any = await libRes.json();
    assert(libRes.status === 200 && libJson.success, 'Custom module library loaded in Project B');
    const linkedTpl = libJson.data.find((t: any) => t.submoduleId === linkedCustomSub.id);
    const standaloneTpl = libJson.data.find((t: any) => t.submoduleId === standaloneCustomSub.id);
    assert(
      linkedTpl && linkedTpl.compatible === false && linkedTpl.incompatibleReason,
      'Cross-project custom module with custom-module link flagged incompatible cleanly'
    );
    assert(
      standaloneTpl && standaloneTpl.compatible === true,
      'Unlinked custom module across projects flagged compatible'
    );

    // Server must reject importing incompatible linked module into Project B
    const badImportRes = await fetch(
      `${baseUrl}/${projectBId}/custom-modules/${targetSubB.id}/import-template`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ sourceSubmoduleId: linkedCustomSub.id }),
      }
    );
    const badImportJson: any = await badImportRes.json();
    assert(
      badImportRes.status === 400 && !badImportJson.success,
      'Server blocked importing cross-project linked module into Project B'
    );

    // Server must allow importing unlinked module into Project B
    const goodImportRes = await fetch(
      `${baseUrl}/${projectBId}/custom-modules/${targetSubB.id}/import-template`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ sourceSubmoduleId: standaloneCustomSub.id }),
      }
    );
    const goodImportJson: any = await goodImportRes.json();
    assert(
      goodImportRes.status === 200 &&
        goodImportJson.data.fields.some((f: any) => f.key === 'finding'),
      'Unlinked custom module imported cleanly into Project B'
    );

    console.log('ALL CUSTOM MODULE INTEGRATION ASSERTIONS PASSED!');
  } finally {
    if (projectBId) {
      await prisma.project.deleteMany({ where: { id: projectBId } });
    }
    if (projectId) {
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
  console.error(err);
  process.exit(1);
});
