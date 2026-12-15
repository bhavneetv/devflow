import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Bug,
  CheckCircle2,
  Clock,
  History,
  Layers,
  ListChecks,
  Tag,
} from 'lucide-react';
import { testingService } from '../../../services/testing.service';
import { useToast } from '../../../context/ToastContext';
import { confirmDeleteSwal } from '../../../lib/confirmAlert';
import { UserAvatar } from '../../../components/common/UserAvatar';
import {
  DetailAuditLogItem,
  DetailViewDrawer,
} from '../../../components/common/DetailViewDrawer';
import { TestingAttachmentsPanel } from '../../../components/testing/TestingAttachmentsPanel';
import { useTestingNavigation } from '../../../components/testing/TestingPageHeader';
import {
  DefectStatusBadge,
  ExecutionStatusBadge,
  TestCaseStatusBadge,
  TestTypeBadge,
  TestingPriorityBadge,
  TestingSeverityBadge,
  formatTestingDateTime,
} from '../../../components/testing/testingBadges';
import type {
  TestCaseDetail,
  TestingMetaData,
  TestingPermissions,
} from '../../../types/testing';

interface TestCaseDrawerProps {
  projectId: number;
  caseId: number | null;
  meta: TestingMetaData;
  permissions: TestingPermissions;
  onClose: () => void;
  onEdit: (detail: TestCaseDetail) => void;
  onDuplicated?: (created: TestCaseDetail) => void;
  onArchived: (id: number) => void;
  onStatusUpdated?: () => void;
}

const TEST_CASE_STATUSES = [
  { value: 'Draft', label: 'Draft', color: '#3B82F6', icon: Clock },
  { value: 'Ready', label: 'Ready', color: '#10B981', icon: CheckCircle2 },
  { value: 'Deprecated', label: 'Deprecated', color: '#F59E0B', icon: Archive },
];

export const TestCaseDrawer: React.FC<TestCaseDrawerProps> = ({
  projectId,
  caseId,
  meta,
  permissions,
  onClose,
  onEdit,
  onArchived,
  onStatusUpdated,
}) => {
  const { toast } = useToast();
  const { goToSubmodule } = useTestingNavigation(projectId);
  const [detail, setDetail] = useState<TestCaseDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    const res = await testingService.getTestCaseDetail(projectId, caseId);
    if (res.success && res.data) {
      setDetail(res.data);
    } else {
      toast.error(res.error || 'Failed to load test case details');
    }
    setLoading(false);
  }, [projectId, caseId, toast]);

  useEffect(() => {
    if (caseId) {
      void loadDetail();
    } else {
      setDetail(null);
    }
  }, [caseId, loadDetail]);

  const handleArchive = async () => {
    if (!detail) return;
    const confirmed = await confirmDeleteSwal({
      title: `${detail.isArchived ? 'Restore' : 'Archive'} ${detail.caseKey}?`,
      text: detail.isArchived
        ? 'Restoring makes this test case active in selectors and reports.'
        : 'Archiving hides this test case from active selectors while preserving all historical run records.',
      confirmText: detail.isArchived ? 'Restore' : 'Archive',
    });
    if (!confirmed) return;
    const res = await testingService.archiveTestCase(projectId, detail.id, !detail.isArchived);
    if (res.success) {
      toast.success(detail.isArchived ? 'Test case restored' : 'Test case archived');
      onArchived(detail.id);
    } else {
      toast.error(res.error || 'Failed to update archive status');
    }
  };

  const handleStatusChange = async (nextStatus: string) => {
    if (!detail || updatingStatus) return;
    setUpdatingStatus(true);
    const res = await testingService.updateTestCase(projectId, detail.id, {
      status: nextStatus,
    });
    setUpdatingStatus(false);
    if (res.success && res.data) {
      setDetail(res.data);
      toast.success(`Status updated to ${nextStatus}`);
      onStatusUpdated?.();
    } else {
      toast.error(res.error || 'Failed to update status');
    }
  };

  const auditLogs: DetailAuditLogItem[] = useMemo(() => {
    if (!detail?.activities) return [];
    return detail.activities.map((act) => ({
      id: act.id,
      action: act.action,
      actorName: act.actor?.name || act.actor?.email || 'System',
      oldValue: act.previousValue,
      newValue: act.newValue,
      timestamp: formatTestingDateTime(act.createdAt),
    }));
  }, [detail?.activities]);

  const statusOptions = useMemo(() => {
    if (!detail?.status) return TEST_CASE_STATUSES;
    const exists = TEST_CASE_STATUSES.some(
      (s) => s.value.toLowerCase() === detail.status.toLowerCase()
    );
    return exists
      ? TEST_CASE_STATUSES
      : [
          ...TEST_CASE_STATUSES,
          { value: detail.status, label: detail.status, color: '#8B5CF6', icon: CheckCircle2 },
        ];
  }, [detail?.status]);

  const detailsContent = detail ? (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 rounded-xl bg-[#13161B] border border-white/10 p-4 text-xs">
        <div>
          <div className="text-[10.5px] uppercase tracking-wider text-zinc-500 mb-1">
            Assigned Tester
          </div>
          {detail.assignedTester ? (
            <div className="flex items-center gap-2 text-white">
              <UserAvatar user={detail.assignedTester} size="xs" />
              <span>{detail.assignedTester.name}</span>
            </div>
          ) : (
            <span className="text-zinc-400">Unassigned</span>
          )}
        </div>
        <div>
          <div className="text-[10.5px] uppercase tracking-wider text-zinc-500 mb-1">
            Module / Submodule
          </div>
          <div className="text-zinc-200">
            {detail.module?.name || 'General'}
            {detail.submodule ? ` / ${detail.submodule.name}` : ''}
          </div>
        </div>
        <div>
          <div className="text-[10.5px] uppercase tracking-wider text-zinc-500 mb-1">
            Created / Updated
          </div>
          <div className="text-zinc-300 text-[11px]">
            {formatTestingDateTime(detail.createdAt)} • {formatTestingDateTime(detail.updatedAt)}
          </div>
        </div>
        <div>
          <div className="text-[10.5px] uppercase tracking-wider text-zinc-500 mb-1">
            Linked Requirement
          </div>
          {detail.linkedRequirement ? (
            <span className="text-purple-300 font-medium">
              {detail.linkedRequirement.code ? `${detail.linkedRequirement.code} — ` : ''}
              {detail.linkedRequirement.title}
            </span>
          ) : (
            <span className="text-zinc-500">None</span>
          )}
        </div>
        <div>
          <div className="text-[10.5px] uppercase tracking-wider text-zinc-500 mb-1">
            Linked Dev Task
          </div>
          {detail.linkedDevTask ? (
            <span className="text-cyan-300 font-medium">
              {detail.linkedDevTask.taskKey} — {detail.linkedDevTask.title}
            </span>
          ) : (
            <span className="text-zinc-500">None</span>
          )}
        </div>
        <div>
          <div className="text-[10.5px] uppercase tracking-wider text-zinc-500 mb-1">
            Labels
          </div>
          {detail.labels.length > 0 ? (
            <div className="flex items-center gap-1.5 flex-wrap">
              {detail.labels.map((l) => (
                <span
                  key={l}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-white/[0.06] text-zinc-200 border border-white/10"
                >
                  <Tag className="w-2.5 h-2.5 text-emerald-400" />
                  {l}
                </span>
              ))}
            </div>
          ) : (
            <span className="text-zinc-500">None</span>
          )}
        </div>
      </div>

      {(detail.description || detail.preconditions) && (
        <div className="grid grid-cols-1 gap-3">
          <div className="rounded-xl bg-[#13161B] border border-white/10 p-3.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Description
            </h3>
            <p className="text-xs text-zinc-200 whitespace-pre-wrap leading-relaxed">
              {detail.description || 'No description provided.'}
            </p>
          </div>
          <div className="rounded-xl bg-[#13161B] border border-white/10 p-3.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Preconditions
            </h3>
            <p className="text-xs text-zinc-200 whitespace-pre-wrap leading-relaxed">
              {detail.preconditions || 'No preconditions specified.'}
            </p>
          </div>
        </div>
      )}

      {/* Test Steps */}
      <div className="rounded-xl bg-[#13161B] border border-white/10 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <ListChecks className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-semibold text-white">
              Execution Steps ({detail.steps.length})
            </h3>
          </div>
        </div>
        {detail.steps.length === 0 ? (
          <p className="p-4 text-xs text-zinc-500">No steps defined yet.</p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {detail.steps.map((step, i) => (
              <div key={step.id || i} className="p-3 space-y-1.5 text-xs hover:bg-white/[0.02]">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold text-emerald-400">
                    Step #{step.stepNumber}
                  </span>
                  <span className="text-zinc-100 font-medium">{step.action}</span>
                </div>
                {(step.testData || step.expectedResult) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-4 text-[11px]">
                    {step.testData && (
                      <div className="text-zinc-400">
                        <span className="text-zinc-500">Data: </span>
                        <span className="font-mono text-zinc-300">{step.testData}</span>
                      </div>
                    )}
                    {step.expectedResult && (
                      <div className="text-zinc-400">
                        <span className="text-zinc-500">Expected: </span>
                        <span className="text-zinc-200">{step.expectedResult}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Suites & Defects */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl bg-[#13161B] border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-blue-400" />
            <h3 className="text-xs font-semibold text-white">
              Test Suites ({detail.suites.length})
            </h3>
          </div>
          {detail.suites.length === 0 ? (
            <p className="text-xs text-zinc-500">Not added to any test suite yet.</p>
          ) : (
            <div className="space-y-1.5">
              {detail.suites.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    goToSubmodule(`test-suites/${s.id}`);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0B0D10]/70 border border-white/5 hover:border-blue-500/40 text-left text-xs cursor-pointer"
                >
                  <span className="text-zinc-200 truncate">
                    <span className="font-mono text-blue-400 mr-1.5">{s.suiteKey}</span>
                    {s.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#13161B] border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center gap-2">
            <Bug className="w-3.5 h-3.5 text-rose-400" />
            <h3 className="text-xs font-semibold text-white">
              Linked Defects ({detail.linkedDefects.length})
            </h3>
          </div>
          {detail.linkedDefects.length === 0 ? (
            <p className="text-xs text-zinc-500">No defects logged from this case.</p>
          ) : (
            <div className="space-y-1.5">
              {detail.linkedDefects.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0B0D10]/70 border border-white/5 text-xs"
                >
                  <span className="text-zinc-200 truncate">
                    <span className="font-mono text-rose-400 mr-1.5">{d.defectKey}</span>
                    {d.title}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <TestingSeverityBadge severity={d.severity} />
                    <DefectStatusBadge status={d.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Execution History */}
      <div className="rounded-xl bg-[#13161B] border border-white/10 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/10">
          <History className="w-3.5 h-3.5 text-cyan-400" />
          <h3 className="text-xs font-semibold text-white">
            Execution History ({detail.executionHistory.length})
          </h3>
        </div>
        {detail.executionHistory.length === 0 ? (
          <p className="p-4 text-xs text-zinc-500">This test case has not been executed yet.</p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {detail.executionHistory.map((ex) => (
              <div
                key={ex.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-2.5 hover:bg-white/[0.02]"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {ex.run && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          goToSubmodule(`test-runs/${ex.run!.id}`);
                        }}
                        className="text-xs font-mono font-semibold text-emerald-400 hover:underline"
                      >
                        {ex.run.runKey}
                      </button>
                    )}
                    <span className="text-xs font-medium text-white truncate">
                      {ex.run?.name || ex.caseTitleSnapshot}
                    </span>
                    <ExecutionStatusBadge status={ex.status} />
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Build: {ex.run?.buildVersion || '—'} • Env: {ex.run?.environment || '—'}
                  </div>
                </div>
                <div className="text-[11px] text-zinc-500 shrink-0">
                  {formatTestingDateTime(ex.completedAt || ex.createdAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <TestingAttachmentsPanel
        projectId={projectId}
        entityType="test_case"
        entityId={detail.id}
        attachments={detail.attachments}
        availableDocuments={meta.projectDocuments}
        canEdit={permissions.canEditTestCases}
        onUpdated={() => void loadDetail()}
      />
    </>
  ) : null;

  return (
    <DetailViewDrawer
      isOpen={Boolean(caseId)}
      onClose={onClose}
      itemKey={detail?.caseKey}
      title={detail?.title || 'Test Case Details'}
      loading={loading || !detail}
      isArchived={Boolean(detail?.isArchived)}
      badges={
        detail ? (
          <>
            <TestCaseStatusBadge status={detail.status} />
            <TestingPriorityBadge priority={detail.priority} />
            <TestTypeBadge testType={detail.testType} />
          </>
        ) : undefined
      }
      onEdit={detail && permissions.canEditTestCases ? () => onEdit(detail) : undefined}
      onArchive={detail && permissions.canArchiveRecords ? () => void handleArchive() : undefined}
      statusWorkflow={
        detail
          ? {
              statuses: statusOptions,
              currentStatus: detail.status,
              updating: updatingStatus,
              disabled: !permissions.canEditTestCases,
              labelPrefix: 'test case phase',
              nextStepLabel: 'Next Phase',
              onChangeStatus: handleStatusChange,
            }
          : undefined
      }
      detailsContent={detailsContent}
      auditLogs={auditLogs}
    />
  );
};
