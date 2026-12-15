import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Archive,
  Calendar,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  Link2,
  RotateCcw,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { releaseOpsService } from '../../../services/releaseOps.service';
import { useAccentTheme } from '../../../services/accentTheme.service';
import { useToast } from '../../../context/ToastContext';
import { confirmDeleteSwal } from '../../../lib/confirmAlert';
import { UserAvatar } from '../../../components/common/UserAvatar';
import {
  DEPLOYMENT_PHASES,
  DeploymentStatusBadge,
  EnvironmentBadge,
  LifecyclePhaseSlider,
  formatReleaseDateTime,
} from './ReleaseOpsBadges';
import type { DeploymentLogItem } from '../../../types/releaseOps';

interface DeploymentDrawerProps {
  projectId: number;
  deploymentId: number | null;
  canManage: boolean;
  onClose: () => void;
  onEdit: (detail: DeploymentLogItem) => void;
  onChanged: () => void;
}

export const DeploymentDrawer: React.FC<DeploymentDrawerProps> = ({
  projectId,
  deploymentId,
  canManage,
  onClose,
  onEdit,
  onChanged,
}) => {
  const { accentColor } = useAccentTheme();
  const { toast } = useToast();

  const [detail, setDetail] = useState<DeploymentLogItem | null>(null);
  const [loading, setLoading] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!deploymentId) return;
    setLoading(true);
    try {
      const res = await releaseOpsService.getDeploymentDetail(projectId, deploymentId);
      if (res.success && res.data) {
        setDetail(res.data);
      } else {
        toast.error(res.error || 'Failed to load deployment details');
      }
    } finally {
      setLoading(false);
    }
  }, [projectId, deploymentId, toast]);

  useEffect(() => {
    if (deploymentId) void loadDetail();
    else setDetail(null);
  }, [deploymentId, loadDetail]);

  useEffect(() => {
    if (!deploymentId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [deploymentId, onClose]);

  const handleStatusChange = async (nextStatus: string) => {
    if (!detail) return;
    const res = await releaseOpsService.updateDeployment(projectId, detail.id, { status: nextStatus });
    if (res.success) {
      toast.success(`Deployment status moved to ${nextStatus}`);
      await loadDetail();
      onChanged();
    } else {
      toast.error(res.error || 'Could not update status');
    }
  };

  const handleArchive = async (item: DeploymentLogItem) => {
    const confirmed = await confirmDeleteSwal({
      title: item.isArchived ? `Restore ${item.deployKey}?` : `Archive ${item.deployKey}?`,
      text: item.isArchived ? 'Restores deployment log.' : 'Hides deployment log from active views.',
      confirmText: item.isArchived ? 'Restore' : 'Archive',
    });
    if (!confirmed) return;

    const res = await releaseOpsService.updateDeployment(projectId, item.id, {
      isArchived: !item.isArchived,
    });
    if (res.success) {
      toast.success(item.isArchived ? 'Deployment restored' : 'Deployment archived');
      await loadDetail();
      onChanged();
    }
  };

  if (!deploymentId) return null;

  return createPortal(
    <AnimatePresence>
      {deploymentId && (
        <div className="fixed inset-0 z-[75] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm cursor-pointer"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative w-full max-w-3xl bg-[#0F1117] border-l border-[#27272A] shadow-2xl h-full flex flex-col z-10 text-xs text-zinc-300"
          >
            {/* Header */}
            <div className="p-5 border-b border-[#27272A] bg-[#14161F] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="text-xs font-mono px-2.5 py-1 rounded-lg border font-bold shrink-0"
                  style={{
                    backgroundColor: `${accentColor}1A`,
                    borderColor: `${accentColor}45`,
                    color: accentColor,
                  }}
                >
                  {detail?.deployKey || '...'}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm sm:text-base font-bold text-white font-mono truncate">
                      {detail?.version || 'Loading...'}
                    </h2>
                    {detail && <EnvironmentBadge environment={detail.environment} />}
                    {detail && <DeploymentStatusBadge status={detail.status} />}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5">
                    <span>Deployed: {formatReleaseDateTime(detail?.deployedAt)}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {canManage && detail && (
                  <button
                    type="button"
                    onClick={() => onEdit(detail)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs bg-white/[0.06] hover:bg-white/10 text-zinc-200 border border-[#27272A] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                )}
                {canManage && detail && (
                  <button
                    type="button"
                    onClick={() => void handleArchive(detail)}
                    className="p-2 rounded-xl text-zinc-400 hover:text-amber-300 hover:bg-white/5 cursor-pointer"
                    title={detail.isArchived ? 'Restore' : 'Archive'}
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 scrollbar-thin scrollbar-thumb-zinc-700">
              {loading || !detail ? (
                <div className="space-y-4">
                  <div className="h-24 rounded-2xl bg-[#14161F] border border-[#27272A] animate-pulse" />
                  <div className="h-40 rounded-2xl bg-[#14161F] border border-[#27272A] animate-pulse" />
                </div>
              ) : (
                <>
                  <LifecyclePhaseSlider
                    phases={DEPLOYMENT_PHASES}
                    currentStatus={detail.status}
                    disabled={!canManage}
                    accentColor={accentColor}
                    labelPrefix="Deployment"
                    onSelectStatus={(s) => void handleStatusChange(s)}
                    secondaryActions={[
                      { label: 'Mark Failed', status: 'Failed', tone: 'rose', icon: XCircle },
                      { label: 'Roll Back', status: 'Rolled Back', tone: 'amber', icon: RotateCcw },
                    ]}
                  />

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl bg-[#13151E] border border-[#27272A] p-3">
                      <div className="text-[10px] font-mono uppercase text-zinc-500">Environment</div>
                      <div className="mt-1">
                        <EnvironmentBadge environment={detail.environment} />
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#13151E] border border-[#27272A] p-3">
                      <div className="text-[10px] font-mono uppercase text-zinc-500">Version</div>
                      <div className="text-sm font-mono font-bold text-white mt-1">{detail.version}</div>
                    </div>
                    <div className="rounded-xl bg-[#13151E] border border-[#27272A] p-3">
                      <div className="text-[10px] font-mono uppercase text-zinc-500">Date</div>
                      <div className="text-xs font-medium text-zinc-200 mt-1 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span className="truncate">{formatReleaseDateTime(detail.deployedAt)}</span>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#13151E] border border-[#27272A] p-3">
                      <div className="text-[10px] font-mono uppercase text-zinc-500">Deployed By</div>
                      <div className="mt-1 flex items-center gap-1.5">
                        {detail.deployedBy ? (
                          <>
                            <UserAvatar user={detail.deployedBy} size="xs" />
                            <span className="text-xs text-white truncate">{detail.deployedBy.name}</span>
                          </>
                        ) : (
                          <span className="text-xs text-zinc-500 flex items-center gap-1">
                            <User className="w-3 h-3" /> Automated
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Rollback Link */}
                  <div className="rounded-2xl bg-[#13151E] border border-[#27272A] p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white">
                        <Link2 className="w-3.5 h-3.5 text-amber-400" />
                        Rollback Link / Reference
                      </div>
                      {detail.rollbackLink && (
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(detail.rollbackLink!);
                            toast.success('Rollback link copied');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          Copy
                        </button>
                      )}
                    </div>
                    {detail.rollbackLink ? (
                      detail.rollbackLink.startsWith('http') ? (
                        <a
                          href={detail.rollbackLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-mono text-amber-300 hover:underline break-all"
                        >
                          <span>{detail.rollbackLink}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      ) : (
                        <div className="text-xs font-mono text-amber-300 bg-[#0D0E14] border border-[#232531] px-3 py-2 rounded-xl">
                          {detail.rollbackLink}
                        </div>
                      )
                    ) : (
                      <p className="text-xs text-zinc-500 italic">No rollback link provided.</p>
                    )}
                  </div>

                  {/* Notes */}
                  <div className="rounded-2xl bg-[#13151E] border border-[#27272A] p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <FileText className="w-3.5 h-3.5" style={{ color: accentColor }} />
                      Deployment Notes
                    </div>
                    {detail.notes ? (
                      <div className="text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">
                        {detail.notes}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-500 italic">No deployment notes recorded.</p>
                    )}
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
