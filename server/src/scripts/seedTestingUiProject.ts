import { prisma } from '../lib/prisma.js';

const PROJECT_TITLE = 'Testing UI Project';
const TARGET_EMAIL = 'admin@gmail.com';

const PREDEFINED_SUBMODULES = [
  { key: 'overview', name: 'Project Overview', icon: 'layout-dashboard' },
  { key: 'git-overview', name: 'Git Overview', icon: 'layout-dashboard' },
  { key: 'issues', name: 'Issues', icon: 'circle-dot' },
  { key: 'documents.knowledge_base', name: 'Documents & Knowledge', icon: 'file-text' },
  { key: 'docs', name: 'Documents', icon: 'file-text' },
  { key: 'repositories', name: 'Git Repositories', icon: 'git-fork' },
  { key: 'pulls', name: 'Merge Requests', icon: 'git-pull-request' },
  { key: 'git-commits', name: 'Commits', icon: 'git-commit' },
  { key: 'git-code', name: 'Source Code', icon: 'code-2' },
  { key: 'testing-overview', name: 'Testing Overview', icon: 'layout-dashboard' },
  { key: 'test-cases', name: 'Test Cases', icon: 'check-square' },
  { key: 'test-suites', name: 'Test Suites', icon: 'layers' },
  { key: 'test-plans', name: 'Test Plans', icon: 'flag' },
  { key: 'test-runs', name: 'Test Runs', icon: 'play-circle' },
  { key: 'defects', name: 'Defects', icon: 'alert-circle' },
  { key: 'test-reports', name: 'Test Reports', icon: 'activity' },
  { key: 'testing-settings', name: 'Testing Settings', icon: 'sliders' },
  { key: 'activity', name: 'Activity Logs', icon: 'activity' },
  { key: 'board', name: 'Kanban Board', icon: 'kanban' },
  { key: 'milestones', name: 'Milestones', icon: 'flag' },
  { key: 'cycles', name: 'Cycles / Sprints', icon: 'rotate-ccw' },
  { key: 'whiteboard', name: 'Whiteboard', icon: 'pen-tool' },
  { key: 'development', name: 'Development Management', icon: 'check-square' },
  { key: 'releases', name: 'Release', icon: 'rocket' },
  { key: 'deployment-log', name: 'Deployment Log', icon: 'upload-cloud' },
  { key: 'changelog', name: 'Changelog', icon: 'history' },
] as const;

export async function seedTestingUiProject() {
  const adminUser = await prisma.user.findUnique({
    where: { email: TARGET_EMAIL },
    include: {
      organizationMemberships: {
        orderBy: { joinedAt: 'asc' },
        take: 1,
      },
    },
  });

  if (!adminUser) {
    throw new Error(`User with email "${TARGET_EMAIL}" was not found in database.`);
  }

  const orgId = adminUser.organizationMemberships[0]?.organizationId ?? null;

  // Idempotent cleanup if project already exists
  const existing = await prisma.project.findFirst({
    where: {
      title: PROJECT_TITLE,
      ownerId: adminUser.id,
    },
    select: { id: true },
  });

  if (existing) {
    await (prisma as any).customModuleEntry.deleteMany({ where: { projectId: existing.id } });
    await (prisma as any).customModuleDefinition.deleteMany({ where: { projectId: existing.id } });
    await prisma.qaDefect.deleteMany({ where: { projectId: existing.id } });
    await prisma.testRun.deleteMany({ where: { projectId: existing.id } });
    await prisma.testPlan.deleteMany({ where: { projectId: existing.id } });
    await prisma.testSuite.deleteMany({ where: { projectId: existing.id } });
    await prisma.testCase.deleteMany({ where: { projectId: existing.id } });
    await prisma.developmentTask.deleteMany({ where: { projectId: existing.id } });
    await prisma.project.delete({ where: { id: existing.id } });
  }

  // 1. Create Project + Member
  const project = await prisma.project.create({
    data: {
      title: PROJECT_TITLE,
      identifier: 'TUI',
      description:
        'Comprehensive UI showcase project with all predefined modules, 2 composite modules, 2 custom modules, and sample data.',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      category: 'UI Showcase',
      avatarColor: '#10B981',
      avatarIcon: 'layers',
      ownerId: adminUser.id,
      leadId: adminUser.id,
      organizationId: orgId,
      members: {
        create: {
          userId: adminUser.id,
          role: 'OWNER',
        },
      },
    },
  });

  // 2. Module Group 1: Pre Define (all built-in submodules)
  const preDefineModule = await prisma.projectModule.create({
    data: {
      projectId: project.id,
      name: 'Pre Define',
      description: 'All built-in predefined DevFlow modules',
      icon: 'layers',
      position: 0,
      isVisible: true,
      createdById: adminUser.id,
    },
  });

  const subIdByKey = new Map<string, number>();
  for (let i = 0; i < PREDEFINED_SUBMODULES.length; i++) {
    const item = PREDEFINED_SUBMODULES[i];
    const sub = await prisma.projectSubmodule.create({
      data: {
        projectId: project.id,
        moduleId: preDefineModule.id,
        name: item.name,
        icon: item.icon,
        type: 'built_in',
        builtInKey: item.key,
        position: i,
        isVisible: true,
        createdById: adminUser.id,
      },
    });
    subIdByKey.set(item.key, sub.id);
  }

  // 3. Module Group 2: Composite Modules (2 composite modules)
  const compositeGroup = await prisma.projectModule.create({
    data: {
      projectId: project.id,
      name: 'Composite Modules',
      description: 'Multi-feature composite module hubs',
      icon: 'git-merge',
      position: 1,
      isVisible: true,
      createdById: adminUser.id,
    },
  });

  await prisma.projectSubmodule.create({
    data: {
      projectId: project.id,
      moduleId: compositeGroup.id,
      name: 'QA Command Hub',
      icon: 'shield-check',
      type: 'composite',
      builtInKey: null,
      config: JSON.stringify({
        features: ['testing-overview', 'test-cases', 'defects'],
        layout: 'tabs',
        defaultTab: 'testing-overview',
      }),
      position: 0,
      isVisible: true,
      createdById: adminUser.id,
    },
  });

  await prisma.projectSubmodule.create({
    data: {
      projectId: project.id,
      moduleId: compositeGroup.id,
      name: 'Release & Ops Center',
      icon: 'rocket',
      type: 'composite',
      builtInKey: null,
      config: JSON.stringify({
        features: ['releases', 'deployment-log', 'changelog'],
        layout: 'tabs',
        defaultTab: 'releases',
      }),
      position: 1,
      isVisible: true,
      createdById: adminUser.id,
    },
  });

  // 4. Module Group 3: Custom Modules (2 custom modules)
  const customGroup = await prisma.projectModule.create({
    data: {
      projectId: project.id,
      name: 'Custom Modules',
      description: 'Custom schema-driven modules',
      icon: 'sparkles',
      position: 2,
      isVisible: true,
      createdById: adminUser.id,
    },
  });

  const vendorSub = await prisma.projectSubmodule.create({
    data: {
      projectId: project.id,
      moduleId: customGroup.id,
      name: 'Vendor Contracts',
      icon: 'briefcase',
      type: 'custom',
      builtInKey: null,
      position: 0,
      isVisible: true,
      createdById: adminUser.id,
    },
  });

  const incidentSub = await prisma.projectSubmodule.create({
    data: {
      projectId: project.id,
      moduleId: customGroup.id,
      name: 'Incident Postmortems',
      icon: 'alert-triangle',
      type: 'custom',
      builtInKey: null,
      position: 1,
      isVisible: true,
      createdById: adminUser.id,
    },
  });

  // ─── Seed Predefined Dummy Data (2-3 records each) ────────────────────────────

  // A. Kanban / Issues Tasks (3)
  await prisma.task.createMany({
    data: [
      {
        projectId: project.id,
        title: 'Audit responsive spacing on custom module index',
        description: 'Verify KPI cards, toolbar, and right sidebar on 1440px and 1024px viewports.',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        assigneeId: adminUser.id,
      },
      {
        projectId: project.id,
        title: 'Verify accent contrast color on light themes',
        description: 'Ensure CTA buttons use dark text when accent color is bright.',
        priority: 'MEDIUM',
        status: 'TODO',
        assigneeId: adminUser.id,
      },
      {
        projectId: project.id,
        title: 'Finalize release ops drawer animations',
        description: 'Confirm smooth Framer Motion slide-over transitions.',
        priority: 'LOW',
        status: 'DONE',
        assigneeId: adminUser.id,
      },
    ],
  });

  // B. Development Module, Submodule & Tasks (3)
  const devMod = await prisma.developmentModule.create({
    data: {
      projectId: project.id,
      name: 'Core Platform',
      slug: 'core-platform',
      description: 'Primary UI and API workflows',
      icon: 'cpu',
      color: '#3B82F6',
      position: 0,
      createdById: adminUser.id,
    },
  });

  const devSub = await prisma.developmentSubmodule.create({
    data: {
      projectId: project.id,
      moduleId: devMod.id,
      name: 'Custom Builder Engine',
      slug: 'custom-builder-engine',
      description: 'Dynamic field registry and entry workspace',
      icon: 'sliders',
      position: 0,
      createdById: adminUser.id,
    },
  });

  const devTask1 = await prisma.developmentTask.create({
    data: {
      projectId: project.id,
      taskKey: 'DEV-001',
      sequenceNumber: 1,
      title: 'Implement dynamic Sort & Group flyout menu',
      description: 'Populate sort and group options from custom field registry.',
      taskType: 'Feature',
      moduleId: devMod.id,
      submoduleId: devSub.id,
      priority: 'High',
      status: 'Completed',
      estimatedEffort: 6,
      actualEffort: 5.5,
      createdById: adminUser.id,
    },
  });

  const devTask2 = await prisma.developmentTask.create({
    data: {
      projectId: project.id,
      taskKey: 'DEV-002',
      sequenceNumber: 2,
      title: 'Add column ordering in Project Structure builder',
      description: 'Allow drag-and-drop column order inside Index Order tab.',
      taskType: 'Task',
      moduleId: devMod.id,
      submoduleId: devSub.id,
      priority: 'Medium',
      status: 'In Progress',
      estimatedEffort: 4,
      createdById: adminUser.id,
    },
  });

  await prisma.developmentTask.create({
    data: {
      projectId: project.id,
      taskKey: 'DEV-003',
      sequenceNumber: 3,
      title: 'Optimize summary card aggregation queries',
      description: 'Cache breakdown counts for select fields.',
      taskType: 'Improvement',
      moduleId: devMod.id,
      submoduleId: devSub.id,
      priority: 'Low',
      status: 'Not Started',
      estimatedEffort: 3,
      createdById: adminUser.id,
    },
  });

  // C. Documents (2 categories + 3 documents)
  const docCat1 = await prisma.documentCategory.create({
    data: {
      projectId: project.id,
      submoduleId: subIdByKey.get('docs') ?? null,
      name: 'Architecture Specs',
      slug: 'architecture-specs',
      description: 'System design and module blueprints',
      color: '#10B981',
      position: 0,
      createdById: adminUser.id,
    },
  });

  const docCat2 = await prisma.documentCategory.create({
    data: {
      projectId: project.id,
      submoduleId: subIdByKey.get('docs') ?? null,
      name: 'QA Guidelines',
      slug: 'qa-guidelines',
      description: 'Testing checklists and release signoff docs',
      color: '#F59E0B',
      position: 1,
      createdById: adminUser.id,
    },
  });

  await prisma.projectDocument.createMany({
    data: [
      {
        projectId: project.id,
        submoduleId: subIdByKey.get('docs') ?? null,
        uploadedById: adminUser.id,
        originalName: 'custom-module-architecture.md',
        displayName: 'Custom Module Architecture Spec',
        storageKey: `tui-${project.id}-doc-1`,
        repositoryPath: 'docs/custom-module-architecture.md',
        mimeType: 'text/markdown',
        extension: 'md',
        sizeBytes: 14820,
        categoryId: docCat1.id,
        description: 'Field schema, option sources, and summary card evaluation spec.',
      },
      {
        projectId: project.id,
        submoduleId: subIdByKey.get('docs') ?? null,
        uploadedById: adminUser.id,
        originalName: 'ui-design-tokens.pdf',
        displayName: 'DevFlow UI Design Tokens',
        storageKey: `tui-${project.id}-doc-2`,
        repositoryPath: 'docs/ui-design-tokens.pdf',
        mimeType: 'application/pdf',
        extension: 'pdf',
        sizeBytes: 245100,
        categoryId: docCat1.id,
        description: 'Color palette, card radii, and accent contrast rules.',
      },
      {
        projectId: project.id,
        submoduleId: subIdByKey.get('docs') ?? null,
        uploadedById: adminUser.id,
        originalName: 'release-smoke-checklist.md',
        displayName: 'Release Smoke Test Checklist',
        storageKey: `tui-${project.id}-doc-3`,
        repositoryPath: 'qa/release-smoke-checklist.md',
        mimeType: 'text/markdown',
        extension: 'md',
        sizeBytes: 8340,
        categoryId: docCat2.id,
        description: 'Pre-production QA verification steps.',
      },
    ],
  });

  // D. Testing & QA: Test Cases (3), Test Suites (3), Test Plans (3), Test Runs (3), Defects (3)
  const tcSubId = subIdByKey.get('test-cases') ?? null;
  const tsSubId = subIdByKey.get('test-suites') ?? null;
  const tpSubId = subIdByKey.get('test-plans') ?? null;
  const trSubId = subIdByKey.get('test-runs') ?? null;
  const defSubId = subIdByKey.get('defects') ?? null;

  const tc1 = await prisma.testCase.create({
    data: {
      projectId: project.id,
      caseKey: 'TC-001',
      sequenceNumber: 1,
      title: 'Verify custom module entry creation with required fields',
      description: 'Ensure form blocks submission when required fields are blank.',
      moduleId: devMod.id,
      submoduleId: devSub.id,
      projectSubmoduleId: tcSubId,
      testType: 'Functional',
      priority: 'High',
      status: 'Approved',
      assignedTesterId: adminUser.id,
      linkedDevTaskId: devTask1.id,
      createdById: adminUser.id,
    },
  });

  const tc2 = await prisma.testCase.create({
    data: {
      projectId: project.id,
      caseKey: 'TC-002',
      sequenceNumber: 2,
      title: 'Validate dynamic Group By accordion collapse & expand',
      description: 'Group entries by dropdown field and toggle group headers.',
      moduleId: devMod.id,
      submoduleId: devSub.id,
      projectSubmoduleId: tcSubId,
      testType: 'UI',
      priority: 'Medium',
      status: 'Approved',
      assignedTesterId: adminUser.id,
      linkedDevTaskId: devTask2.id,
      createdById: adminUser.id,
    },
  });

  const tc3 = await prisma.testCase.create({
    data: {
      projectId: project.id,
      caseKey: 'TC-003',
      sequenceNumber: 3,
      title: 'Check summary card click-to-filter synchronization',
      description: 'Clicking a KPI or breakdown bar filters the entry table.',
      moduleId: devMod.id,
      submoduleId: devSub.id,
      projectSubmoduleId: tcSubId,
      testType: 'Integration',
      priority: 'Critical',
      status: 'Draft',
      assignedTesterId: adminUser.id,
      createdById: adminUser.id,
    },
  });

  const suite1 = await prisma.testSuite.create({
    data: {
      projectId: project.id,
      suiteKey: 'TS-001',
      name: 'Custom Module Smoke Suite',
      description: 'Core smoke tests for custom builder and entry index.',
      ownerId: adminUser.id,
      status: 'Active',
      projectSubmoduleId: tsSubId,
      createdById: adminUser.id,
      cases: {
        create: [
          { testCaseId: tc1.id, position: 0, addedById: adminUser.id },
          { testCaseId: tc2.id, position: 1, addedById: adminUser.id },
        ],
      },
    },
  });

  await prisma.testSuite.create({
    data: {
      projectId: project.id,
      suiteKey: 'TS-002',
      name: 'Analytics & Summary Cards Suite',
      description: 'Validates KPI calculations and distribution bars.',
      ownerId: adminUser.id,
      status: 'Active',
      projectSubmoduleId: tsSubId,
      createdById: adminUser.id,
      cases: {
        create: [{ testCaseId: tc3.id, position: 0, addedById: adminUser.id }],
      },
    },
  });

  await prisma.testSuite.create({
    data: {
      projectId: project.id,
      suiteKey: 'TS-003',
      name: 'Release Ops Regression Suite',
      description: 'End-to-end checks for releases, deployments, and changelog.',
      ownerId: adminUser.id,
      status: 'Draft',
      projectSubmoduleId: tsSubId,
      createdById: adminUser.id,
    },
  });

  const plan1 = await prisma.testPlan.create({
    data: {
      projectId: project.id,
      planKey: 'TP-001',
      title: 'v2.4 UI Overhaul Signoff Plan',
      description: 'Full UI consistency signoff across predefined & custom modules.',
      targetVersion: 'v2.4.0',
      targetEnvironment: 'Staging',
      responsibleTesterId: adminUser.id,
      linkedDevTaskId: devTask1.id,
      projectSubmoduleId: tpSubId,
      status: 'In Progress',
      createdById: adminUser.id,
      suites: { create: [{ suiteId: suite1.id }] },
    },
  });

  await prisma.testPlan.createMany({
    data: [
      {
        projectId: project.id,
        planKey: 'TP-002',
        title: 'Composite Hub Navigation Plan',
        description: 'Verify tab switching inside composite modules.',
        targetVersion: 'v2.4.1',
        targetEnvironment: 'QA',
        responsibleTesterId: adminUser.id,
        projectSubmoduleId: tpSubId,
        status: 'Draft',
        createdById: adminUser.id,
      },
      {
        projectId: project.id,
        planKey: 'TP-003',
        title: 'Production Hotfix Verification',
        description: 'Fast-track regression for critical defects.',
        targetVersion: 'v2.4.2',
        targetEnvironment: 'Production',
        responsibleTesterId: adminUser.id,
        projectSubmoduleId: tpSubId,
        status: 'Completed',
        createdById: adminUser.id,
      },
    ],
  });

  const run1 = await prisma.testRun.create({
    data: {
      projectId: project.id,
      runKey: 'TR-001',
      name: 'Staging UI Pass #1',
      testPlanId: plan1.id,
      testSuiteId: suite1.id,
      buildVersion: '2.4.0-rc1',
      environment: 'Staging',
      executedById: adminUser.id,
      projectSubmoduleId: trSubId,
      status: 'In Progress',
      createdById: adminUser.id,
    },
  });

  await prisma.testRun.createMany({
    data: [
      {
        projectId: project.id,
        runKey: 'TR-002',
        name: 'Nightly Smoke Run',
        testSuiteId: suite1.id,
        buildVersion: '2.4.0-rc2',
        environment: 'QA',
        executedById: adminUser.id,
        projectSubmoduleId: trSubId,
        status: 'Completed',
        createdById: adminUser.id,
      },
      {
        projectId: project.id,
        runKey: 'TR-003',
        name: 'Pre-Release Verification',
        testPlanId: plan1.id,
        buildVersion: '2.4.0',
        environment: 'Staging',
        executedById: adminUser.id,
        projectSubmoduleId: trSubId,
        status: 'Planned',
        createdById: adminUser.id,
      },
    ],
  });

  await prisma.qaDefect.createMany({
    data: [
      {
        projectId: project.id,
        defectKey: 'DEF-001',
        sequenceNumber: 1,
        title: 'Select dropdown clips inside narrow filter popover',
        description: 'Dropdown menu slightly overflows on 1280px screens.',
        severity: 'Major',
        priority: 'High',
        status: 'Open',
        moduleId: devMod.id,
        submoduleId: devSub.id,
        projectSubmoduleId: defSubId,
        assigneeId: adminUser.id,
        reporterId: adminUser.id,
        environment: 'Staging',
        buildVersion: '2.4.0-rc1',
        linkedTestCaseId: tc1.id,
        linkedTestRunId: run1.id,
        linkedDevTaskId: devTask1.id,
      },
      {
        projectId: project.id,
        defectKey: 'DEF-002',
        sequenceNumber: 2,
        title: 'Number input allows scientific notation character e',
        description: 'Pressing e in currency field should be blocked.',
        severity: 'Critical',
        priority: 'Critical',
        status: 'Fixed',
        moduleId: devMod.id,
        submoduleId: devSub.id,
        projectSubmoduleId: defSubId,
        assigneeId: adminUser.id,
        reporterId: adminUser.id,
        environment: 'QA',
        buildVersion: '2.4.0-rc2',
        linkedTestCaseId: tc2.id,
      },
      {
        projectId: project.id,
        defectKey: 'DEF-003',
        sequenceNumber: 3,
        title: 'Card view badge wraps onto second line on mobile',
        description: 'Minor alignment issue on < 380px width.',
        severity: 'Minor',
        priority: 'Low',
        status: 'Verified',
        moduleId: devMod.id,
        submoduleId: devSub.id,
        projectSubmoduleId: defSubId,
        assigneeId: adminUser.id,
        reporterId: adminUser.id,
        environment: 'Production',
        buildVersion: '2.3.9',
      },
    ],
  });

  // E. Release Ops: Releases (3), Deployment Logs (3), Changelog Entries (3)
  const relSubId = subIdByKey.get('releases') ?? null;
  const depSubId = subIdByKey.get('deployment-log') ?? null;
  const chgSubId = subIdByKey.get('changelog') ?? null;

  const rel1 = await prisma.projectRelease.create({
    data: {
      projectId: project.id,
      projectSubmoduleId: relSubId,
      releaseKey: 'REL-001',
      sequenceNumber: 1,
      version: 'v2.4.0',
      releaseDate: new Date(),
      status: 'Released',
      releaseNotes: 'Custom Module Builder, Index Ordering, and Unified Predefined UI.',
      releaseManagerId: adminUser.id,
      createdById: adminUser.id,
      tasks: { create: [{ taskId: devTask1.id }] },
    },
  });

  const rel2 = await prisma.projectRelease.create({
    data: {
      projectId: project.id,
      projectSubmoduleId: relSubId,
      releaseKey: 'REL-002',
      sequenceNumber: 2,
      version: 'v2.4.1',
      releaseDate: new Date(Date.now() + 7 * 86400000),
      status: 'In Progress',
      releaseNotes: 'Performance improvements and mobile card view polish.',
      releaseManagerId: adminUser.id,
      createdById: adminUser.id,
      tasks: { create: [{ taskId: devTask2.id }] },
    },
  });

  await prisma.projectRelease.create({
    data: {
      projectId: project.id,
      projectSubmoduleId: relSubId,
      releaseKey: 'REL-003',
      sequenceNumber: 3,
      version: 'v2.5.0',
      status: 'Planned',
      releaseNotes: 'Cross-project template sharing and webhook triggers.',
      releaseManagerId: adminUser.id,
      createdById: adminUser.id,
    },
  });

  await prisma.deploymentLog.createMany({
    data: [
      {
        projectId: project.id,
        projectSubmoduleId: depSubId,
        deployKey: 'DEP-001',
        sequenceNumber: 1,
        environment: 'Production',
        version: 'v2.4.0',
        releaseId: rel1.id,
        deployedById: adminUser.id,
        status: 'Succeeded',
        notes: 'Zero-downtime rollout completed in 42s.',
        createdById: adminUser.id,
      },
      {
        projectId: project.id,
        projectSubmoduleId: depSubId,
        deployKey: 'DEP-002',
        sequenceNumber: 2,
        environment: 'Staging',
        version: 'v2.4.1-rc1',
        releaseId: rel2.id,
        deployedById: adminUser.id,
        status: 'Succeeded',
        notes: 'Deployed for QA signoff.',
        createdById: adminUser.id,
      },
      {
        projectId: project.id,
        projectSubmoduleId: depSubId,
        deployKey: 'DEP-003',
        sequenceNumber: 3,
        environment: 'QA',
        version: 'v2.4.1-alpha',
        deployedById: adminUser.id,
        status: 'Rolled Back',
        notes: 'Rolled back due to stale cache header.',
        rollbackLink: 'https://ci.devflow.local/builds/241',
        createdById: adminUser.id,
      },
    ],
  });

  await prisma.changelogEntry.createMany({
    data: [
      {
        projectId: project.id,
        projectSubmoduleId: chgSubId,
        entryKey: 'CHG-001',
        sequenceNumber: 1,
        version: 'v2.4.0',
        releaseId: rel1.id,
        changeType: 'Added',
        visibility: 'Public',
        description: 'Added Custom Module Builder with 35+ field types and dynamic summary cards.',
        createdById: adminUser.id,
      },
      {
        projectId: project.id,
        projectSubmoduleId: chgSubId,
        entryKey: 'CHG-002',
        sequenceNumber: 2,
        version: 'v2.4.0',
        releaseId: rel1.id,
        changeType: 'Changed',
        visibility: 'Public',
        description: 'Aligned Custom Module index layout with predefined KPI and sidebar distribution UI.',
        createdById: adminUser.id,
      },
      {
        projectId: project.id,
        projectSubmoduleId: chgSubId,
        entryKey: 'CHG-003',
        sequenceNumber: 3,
        version: 'v2.4.1',
        releaseId: rel2.id,
        changeType: 'Fixed',
        visibility: 'Internal',
        description: 'Fixed checkbox double-toggle and numeric scientific notation input.',
        createdById: adminUser.id,
      },
    ],
  });

  // ─── Seed 2 Custom Modules + 3 Entries Each ───────────────────────────────────

  // Custom Module 1: Vendor Contracts (VND)
  const vndDef = await (prisma as any).customModuleDefinition.create({
    data: {
      projectId: project.id,
      submoduleId: vendorSub.id,
      entryPrefix: 'VND',
      nextSequence: 4,
      updatedById: adminUser.id,
      fieldsJson: JSON.stringify([
        {
          id: 'fld_vnd_name',
          key: 'contract_name',
          label: 'Contract Name',
          type: 'short_text',
          position: 0,
          width: 'full',
          required: true,
          showInTable: true,
          config: { placeholder: 'e.g. AWS Enterprise Support' },
        },
        {
          id: 'fld_vnd_status',
          key: 'status',
          label: 'Status',
          type: 'dropdown',
          position: 1,
          width: 'half',
          required: true,
          showInTable: true,
          config: {
            optionSource: {
              kind: 'custom',
              customOptions: [
                { id: 'active', label: 'Active', color: '#10B981', position: 0 },
                { id: 'renewal', label: 'Up for Renewal', color: '#F59E0B', position: 1 },
                { id: 'expired', label: 'Expired', color: '#EF4444', position: 2 },
              ],
            },
          },
        },
        {
          id: 'fld_vnd_tier',
          key: 'tier',
          label: 'Tier',
          type: 'dropdown',
          position: 2,
          width: 'half',
          showInTable: true,
          config: {
            optionSource: {
              kind: 'custom',
              customOptions: [
                { id: 'enterprise', label: 'Enterprise', color: '#8B5CF6', position: 0 },
                { id: 'growth', label: 'Growth', color: '#3B82F6', position: 1 },
                { id: 'starter', label: 'Starter', color: '#64748B', position: 2 },
              ],
            },
          },
        },
        {
          id: 'fld_vnd_value',
          key: 'annual_value',
          label: 'Annual Value',
          type: 'currency',
          position: 3,
          width: 'half',
          showInTable: true,
          config: { currencyCode: 'USD', precision: 0 },
        },
        {
          id: 'fld_vnd_renewal',
          key: 'renewal_date',
          label: 'Renewal Date',
          type: 'date',
          position: 4,
          width: 'half',
          showInTable: true,
          config: {},
        },
        {
          id: 'fld_vnd_owner',
          key: 'owner',
          label: 'Owner',
          type: 'user_picker',
          position: 5,
          width: 'half',
          showInTable: true,
          config: {},
        },
        {
          id: 'fld_vnd_auto',
          key: 'auto_renew',
          label: 'Auto Renew',
          type: 'checkbox',
          position: 6,
          width: 'half',
          showInTable: false,
          config: {},
        },
      ]),
      summaryCardsJson: JSON.stringify([
        {
          id: 'card_vnd_total',
          title: 'Total Contracts',
          icon: 'layers',
          color: '#10B981',
          calculation: 'total_count',
          position: 0,
        },
        {
          id: 'card_vnd_active',
          title: 'Active Contracts',
          icon: 'check-circle',
          color: '#3B82F6',
          calculation: 'count_where',
          targetFieldKey: 'status',
          operator: 'eq',
          targetValue: 'active',
          position: 1,
          clickFilter: { fieldKey: 'status', operator: 'eq', value: 'active' },
        },
        {
          id: 'card_vnd_spend',
          title: 'Total Annual Spend',
          icon: 'dollar-sign',
          color: '#8B5CF6',
          calculation: 'sum',
          targetFieldKey: 'annual_value',
          position: 2,
        },
        {
          id: 'card_vnd_status_bd',
          title: 'Status Distribution',
          icon: 'pie-chart',
          color: '#F59E0B',
          calculation: 'select_breakdown',
          targetFieldKey: 'status',
          position: 3,
        },
      ]),
      viewConfigJson: JSON.stringify({
        visibleColumns: ['contract_name', 'status', 'tier', 'annual_value', 'renewal_date', 'owner'],
        sortBy: 'createdAt',
        sortDir: 'desc',
        groupBy: 'none',
      }),
    },
  });

  const vnd1 = await (prisma as any).customModuleEntry.create({
    data: {
      projectId: project.id,
      submoduleId: vendorSub.id,
      definitionId: vndDef.id,
      entryKey: 'VND-001',
      sequenceNumber: 1,
      title: 'Cloudflare Enterprise Edge',
      dataJson: JSON.stringify({
        contract_name: 'Cloudflare Enterprise Edge',
        status: 'active',
        tier: 'enterprise',
        annual_value: 24000,
        renewal_date: '2027-03-15',
        owner: adminUser.id,
        auto_renew: true,
      }),
      createdById: adminUser.id,
    },
  });

  const vnd2 = await (prisma as any).customModuleEntry.create({
    data: {
      projectId: project.id,
      submoduleId: vendorSub.id,
      definitionId: vndDef.id,
      entryKey: 'VND-002',
      sequenceNumber: 2,
      title: 'Datadog APM & Logs',
      dataJson: JSON.stringify({
        contract_name: 'Datadog APM & Logs',
        status: 'renewal',
        tier: 'growth',
        annual_value: 14500,
        renewal_date: '2026-12-30',
        owner: adminUser.id,
        auto_renew: false,
      }),
      createdById: adminUser.id,
    },
  });

  await (prisma as any).customModuleEntry.create({
    data: {
      projectId: project.id,
      submoduleId: vendorSub.id,
      definitionId: vndDef.id,
      entryKey: 'VND-003',
      sequenceNumber: 3,
      title: 'Postmark Transactional Email',
      dataJson: JSON.stringify({
        contract_name: 'Postmark Transactional Email',
        status: 'active',
        tier: 'starter',
        annual_value: 1800,
        renewal_date: '2027-06-01',
        owner: adminUser.id,
        auto_renew: true,
      }),
      createdById: adminUser.id,
    },
  });

  // Custom Module 2: Incident Postmortems (INC)
  const incDef = await (prisma as any).customModuleDefinition.create({
    data: {
      projectId: project.id,
      submoduleId: incidentSub.id,
      entryPrefix: 'INC',
      nextSequence: 4,
      updatedById: adminUser.id,
      fieldsJson: JSON.stringify([
        {
          id: 'fld_inc_title',
          key: 'incident_title',
          label: 'Incident Title',
          type: 'short_text',
          position: 0,
          width: 'full',
          required: true,
          showInTable: true,
          config: { placeholder: 'Describe the incident...' },
        },
        {
          id: 'fld_inc_sev',
          key: 'severity',
          label: 'Severity',
          type: 'dropdown',
          position: 1,
          width: 'half',
          required: true,
          showInTable: true,
          config: {
            optionSource: {
              kind: 'custom',
              customOptions: [
                { id: 'sev1', label: 'SEV-1 Critical', color: '#EF4444', position: 0 },
                { id: 'sev2', label: 'SEV-2 Major', color: '#F59E0B', position: 1 },
                { id: 'sev3', label: 'SEV-3 Minor', color: '#3B82F6', position: 2 },
              ],
            },
          },
        },
        {
          id: 'fld_inc_status',
          key: 'status',
          label: 'Status',
          type: 'dropdown',
          position: 2,
          width: 'half',
          required: true,
          showInTable: true,
          config: {
            optionSource: {
              kind: 'custom',
              customOptions: [
                { id: 'investigating', label: 'Investigating', color: '#F59E0B', position: 0 },
                { id: 'mitigated', label: 'Mitigated', color: '#3B82F6', position: 1 },
                { id: 'resolved', label: 'Resolved', color: '#10B981', position: 2 },
              ],
            },
          },
        },
        {
          id: 'fld_inc_lead',
          key: 'commander',
          label: 'Incident Commander',
          type: 'user_picker',
          position: 3,
          width: 'half',
          showInTable: true,
          config: {},
        },
        {
          id: 'fld_inc_vendor',
          key: 'related_vendor',
          label: 'Related Vendor',
          type: 'link_to_module',
          position: 4,
          width: 'half',
          showInTable: true,
          config: {
            allowMultiple: false,
            optionSource: {
              kind: 'submodule',
              targetSubmoduleId: vendorSub.id,
            },
          },
        },
        {
          id: 'fld_inc_cause',
          key: 'root_cause',
          label: 'Root Cause Summary',
          type: 'long_text',
          position: 5,
          width: 'full',
          showInTable: false,
          config: { rows: 3 },
        },
      ]),
      summaryCardsJson: JSON.stringify([
        {
          id: 'card_inc_total',
          title: 'Total Incidents',
          icon: 'layers',
          color: '#EF4444',
          calculation: 'total_count',
          position: 0,
        },
        {
          id: 'card_inc_resolved',
          title: 'Resolved',
          icon: 'check-circle',
          color: '#10B981',
          calculation: 'count_where',
          targetFieldKey: 'status',
          operator: 'eq',
          targetValue: 'resolved',
          position: 1,
          clickFilter: { fieldKey: 'status', operator: 'eq', value: 'resolved' },
        },
        {
          id: 'card_inc_sev1',
          title: 'SEV-1 Critical',
          icon: 'flame',
          color: '#F43F5E',
          calculation: 'count_where',
          targetFieldKey: 'severity',
          operator: 'eq',
          targetValue: 'sev1',
          position: 2,
          clickFilter: { fieldKey: 'severity', operator: 'eq', value: 'sev1' },
        },
        {
          id: 'card_inc_sev_bd',
          title: 'Severity Distribution',
          icon: 'pie-chart',
          color: '#F59E0B',
          calculation: 'select_breakdown',
          targetFieldKey: 'severity',
          position: 3,
        },
      ]),
      viewConfigJson: JSON.stringify({
        visibleColumns: ['incident_title', 'severity', 'status', 'commander', 'related_vendor'],
        sortBy: 'createdAt',
        sortDir: 'desc',
        groupBy: 'none',
      }),
    },
  });

  await (prisma as any).customModuleEntry.createMany({
    data: [
      {
        projectId: project.id,
        submoduleId: incidentSub.id,
        definitionId: incDef.id,
        entryKey: 'INC-001',
        sequenceNumber: 1,
        title: 'Edge cache invalidation delay in EU-West',
        dataJson: JSON.stringify({
          incident_title: 'Edge cache invalidation delay in EU-West',
          severity: 'sev2',
          status: 'resolved',
          commander: adminUser.id,
          related_vendor: String(vnd1.id),
          root_cause: 'Stale purge queue worker after regional POP failover.',
        }),
        createdById: adminUser.id,
      },
      {
        projectId: project.id,
        submoduleId: incidentSub.id,
        definitionId: incDef.id,
        entryKey: 'INC-002',
        sequenceNumber: 2,
        title: 'High log ingestion latency spike',
        dataJson: JSON.stringify({
          incident_title: 'High log ingestion latency spike',
          severity: 'sev1',
          status: 'mitigated',
          commander: adminUser.id,
          related_vendor: String(vnd2.id),
          root_cause: 'Unbounded debug logging enabled on staging webhook worker.',
        }),
        createdById: adminUser.id,
      },
      {
        projectId: project.id,
        submoduleId: incidentSub.id,
        definitionId: incDef.id,
        entryKey: 'INC-003',
        sequenceNumber: 3,
        title: 'Intermittent webhook signature timeout',
        dataJson: JSON.stringify({
          incident_title: 'Intermittent webhook signature timeout',
          severity: 'sev3',
          status: 'investigating',
          commander: adminUser.id,
          root_cause: 'Clock skew on ephemeral runner container.',
        }),
        createdById: adminUser.id,
      },
    ],
  });

  return {
    projectId: project.id,
    projectTitle: project.title,
    ownerEmail: adminUser.email,
    predefinedSubmodulesCount: PREDEFINED_SUBMODULES.length,
    compositeSubmodulesCount: 2,
    customSubmodulesCount: 2,
  };
}

// Run when executed directly via CLI (`npx tsx src/scripts/seedTestingUiProject.ts`)
seedTestingUiProject()
  .then((res) => {
    console.log('✅ Seeded Testing UI Project:', res);
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Failed to seed Testing UI Project:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
