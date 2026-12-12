import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Archive,
  Calendar,
  CheckSquare,
  Edit3,
  ExternalLink,
  FileText,
  GitPullRequest,
  History,
  RotateCcw,
  UploadCloud,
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
  ChangelogTypeBadge,
  DeploymentStatusBadge,
  EnvironmentBadge,
  LifecyclePhaseSlider,
  RELEASE_PHASES,
  ReleaseStatusBadge,
  formatReleaseDate,
  formatReleaseDateTime,
} from './ReleaseOpsBadges';
import type { ProjectReleaseDetail, ProjectReleaseItem } from '../../../types/releaseOps';

interface ReleaseDrawerProps {
  projectId: number;
  releaseId: number | null;
  canManage: boolean;
  onClose: () => void;
  onEdit: (detail: ProjectReleaseDetail) => void;
  onChanged: () => void;
}

export const ReleaseDrawer: React.FC<ReleaseDrawerProps> = ({
  projectId,
  releaseId,
  canManage,
  onClose,
  onEdit,
  onChanged,
}) => {
  const { accentColor } = useAccentTheme();
  const { toast } = useToast();

  const [detail, setDetail] = useState<ProjectReleaseDetail | null>(null);
  const [loading, setLoading] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!releaseId) return;
    setLoading(true);
    try {
      const res = await releaseOpsService.getReleaseDetail(projectId, releaseId);
      if (res.success && res.data) {
        setDetail(res.data);
      } else {
        toast.error(res.error || 'Failed to load release details');
      }
    } finally {
      setLoading(false);
    }
  }, [projectId, releaseId, toast]);

  useEffect(() => {
    if (releaseId) {
      void loadDetail();
    } else {
      setDetail(null);
    }
  }, [releaseId, loadDetail]);

  useEffect(() => {
    if (!releaseId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [releaseId, onClose]);

  const handleStatusChange = async (nextStatus: string) => {
    if (!detail) return;
    const res = await releaseOpsService.updateRelease(projectId, detail.id, { status: nextStatus });
    if (res.success) {
      toast.success(`Release status moved to ${nextStatus}`);
      await loadDetail();
      onChanged();
    } else {
      toast.error(res.error || 'Failed to update status');
    }
  };

  const handleArchive = async (item: ProjectReleaseItem) => {
    const confirmed = await confirmDeleteSwal({
      title: item.isArchived ? `Restore ${item.releaseKey}?` : `Archive ${item.releaseKey}?`,
      text: item.isArchived
        ? 'Restores this release to active views.'
        : 'Hides this release from default views without deleting history.',
      confirmText: item.isArchived ? 'Restore' : 'Archive',
    });
    if (!confirmed) return;

    const res = await releaseOpsService.updateRelease(projectId, item.id, {
      isArchived: !item.isArchived,
    });
    if (res.success) {
      toast.success(item.isArchived ? 'Release restored' : 'Release archived');
      await loadDetail();
      onChanged();
    }
  };

  if (!releaseId) return null;

  return createPortal(
    <AnimatePresence>
      {releaseId && (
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
                  {detail?.releaseKey || '...'}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm sm:text-base font-bold text-white font-mono truncate">
                      {detail?.version || 'Loading...'}
                    </h2>
                    {detail && <ReleaseStatusBadge status={detail.status} />}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5">
                    <span>Release Date: {formatReleaseDate(detail?.releaseDate)}</span>
                    <span>•</span>
                    <span>{detail?.includedTasks?.length || 0} tasks</span>
                    <span>•</span>
                    <span>{detail?.includedPrs?.length || 0} PRs</span>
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
                    title={detail.isArchived ? 'Restore Release' : 'Archive Release'}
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
                  {/* Sliding Status Control */}
                  <LifecyclePhaseSlider
                    phases={RELEASE_PHASES}
                    currentStatus={detail.status}
                    disabled={!canManage}
                    accentColor={accentColor}
                    labelPrefix="Release"
                    onSelectStatus={(s) => void handleStatusChange(s)}
                    secondaryActions={[
                      { label: 'Roll Back', status: 'Rolled Back', tone: 'rose', icon: RotateCcw },
                      { label: 'Cancel', status: 'Cancelled', tone: 'zinc', icon: XCircle },
                    ]}
                  />

                  {/* Key Fields Card */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl bg-[#13151E] border border-[#27272A] p-3">
                      <div className="text-[10px] font-mono uppercase text-zinc-500">Version</div>
                      <div className="text-sm font-mono font-bold text-white mt-1">{detail.version}</div>
                    </div>
                    <div className="rounded-xl bg-[#13151E] border border-[#27272A] p-3">
                      <div className="text-[10px] font-mono uppercase text-zinc-500">Release Date</div>
                      <div className="text-xs font-medium text-zinc-200 mt-1 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                        {formatReleaseDate(detail.releaseDate)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#13151E] border border-[#27272A] p-3">
                      <div className="text-[10px] font-mono uppercase text-zinc-500">Status</div>
                      <div className="mt-1">
                        <ReleaseStatusBadge status={detail.status} />
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#13151E] border border-[#27272A] p-3">
                      <div className="text-[10px] font-mono uppercase text-zinc-500">Release Manager</div>
                      <div className="mt-1 flex items-center gap-1.5">
                        {detail.releaseManager ? (
                          <>
                            <UserAvatar user={detail.releaseManager} size="xs" />
                            <span className="text-xs text-white truncate">{detail.releaseManager.name}</span>
                          </>
                        ) : (
                          <span className="text-xs text-zinc-500 flex items-center gap-1">
                            <User className="w-3 h-3" /> Unassigned
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Release Notes */}
                  <div className="rounded-2xl bg-[#13151E] border border-[#27272A] p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <FileText className="w-3.5 h-3.5" style={{ color: accentColor }} />
                      Release Notes
                    </div>
                    {detail.releaseNotes ? (
                      <div className="text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">
                        {detail.releaseNotes}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-500 italic">No release notes recorded.</p>
                    )}
                  </div>

                  {/* Included Tasks & Included PRs */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-[#13151E] border border-[#27272A] p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                          <CheckSquare className="w-3.5 h-3.5 text-cyan-400" />
                          Included Tasks
                        </span>
                        <span className="text-[10px] font-mono text-zinc-500">
                          {detail.includedTasks.length}
                        </span>
                      </div>
                      {detail.includedTasks.length === 0 ? (
                        <p className="text-[11px] text-zinc-500 italic">No linked development tasks.</p>
                      ) : (
                        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                          {detail.includedTasks.map((t) => (
                            <div
                              key={t.id}
                              className="p-2 rounded-xl bg-[#0D0E14] border border-[#232531] flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <span className="font-mono text-[10.5px] text-cyan-400 mr-1.5">
                                  {t.taskKey}
                                </span>
                                <span className="text-zinc-200 truncate">{t.title}</span>
                              </div>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-zinc-400 shrink-0">
                                {t.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl bg-[#13151E] border border-[#27272A] p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                          <GitPullRequest className="w-3.5 h-3.5 text-indigo-400" />
                          Included PRs
                        </span>
                        <span className="text-[10px] font-mono text-zinc-500">
                          {detail.includedPrs.length}
                        </span>
                      </div>
                      {detail.includedPrs.length === 0 ? (
                        <p className="text-[11px] text-zinc-500 italic">No linked pull requests.</p>
                      ) : (
                        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                          {detail.includedPrs.map((pr) => (
                            <div
                              key={String(pr.id)}
                              className="p-2 rounded-xl bg-[#0D0E14] border border-[#232531] flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0 flex items-center gap-1.5">
                                {pr.number && (
                                  <span className="font-mono text-[10.5px] text-indigo-400 shrink-0">
                                    #{pr.number}
                                  </span>
                                )}
                                <span className="text-zinc-200 truncate">{pr.title}</span>
                              </div>
                              {pr.url && (
                                <a
                                  href={pr.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1 rounded text-zinc-400 hover:text-white shrink-0"
                                  title="Open PR"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Linked Deployments */}
                  {detail.deployments && detail.deployments.length > 0 && (
                    <div className="rounded-2xl bg-[#13151E] border border-[#27272A] p-4 space-y-2.5">
                      <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <UploadCloud className="w-3.5 h-3.5 text-emerald-400" />
                        Deployments for {detail.version}
                      </div>
                      <div className="space-y-1.5">
                        {detail.deployments.map((dep) => (
                          <div
                            key={dep.id}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0D0E14] border border-[#232531]"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono text-[11px] text-zinc-400">{dep.deployKey}</span>
                              <EnvironmentBadge environment={dep.environment} />
                              <DeploymentStatusBadge status={dep.status} />
                            </div>
                            <span className="font-mono text-[10.5px] text-zinc-500">
                              {formatReleaseDateTime(dep.deployedAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Linked Changelog */}
                  {detail.changelogEntries && detail.changelogEntries.length > 0 && (
                    <div className="rounded-2xl bg-[#13151E] border border-[#27272A] p-4 space-y-2.5">
                      <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-purple-400" />
                        Changelog Entries for {detail.version}
                      </div>
                      <div className="space-y-1.5">
                        {detail.changelogEntries.map((chg) => (
                          <div
                            key={chg.id}
                            className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#0D0E14] border border-[#232531]"
                          >
                            <ChangelogTypeBadge type={chg.changeType} />
                            <p className="text-xs text-zinc-300 flex-1">{chg.description}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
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
