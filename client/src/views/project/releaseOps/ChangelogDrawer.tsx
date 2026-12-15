import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Archive,
  Calendar,
  Edit3,
  FileText,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { releaseOpsService } from '../../../services/releaseOps.service';
import { useAccentTheme } from '../../../services/accentTheme.service';
import { useToast } from '../../../context/ToastContext';
import { confirmDeleteSwal } from '../../../lib/confirmAlert';
import { UserAvatar } from '../../../components/common/UserAvatar';
import {
  ChangelogTypeBadge,
  ChangelogVisibilityBadge,
  formatReleaseDate,
} from './ReleaseOpsBadges';
import type { ChangelogEntryItem } from '../../../types/releaseOps';

interface ChangelogDrawerProps {
  projectId: number;
  entryId: number | null;
  canManage: boolean;
  onClose: () => void;
  onEdit: (detail: ChangelogEntryItem) => void;
  onChanged: () => void;
}

export const ChangelogDrawer: React.FC<ChangelogDrawerProps> = ({
  projectId,
  entryId,
  canManage,
  onClose,
  onEdit,
  onChanged,
}) => {
  const { accentColor } = useAccentTheme();
  const { toast } = useToast();

  const [detail, setDetail] = useState<ChangelogEntryItem | null>(null);
  const [loading, setLoading] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!entryId) return;
    setLoading(true);
    try {
      const res = await releaseOpsService.getChangelogDetail(projectId, entryId);
      if (res.success && res.data) {
        setDetail(res.data);
      } else {
        toast.error(res.error || 'Failed to load changelog entry');
      }
    } finally {
      setLoading(false);
    }
  }, [projectId, entryId, toast]);

  useEffect(() => {
    if (entryId) void loadDetail();
    else setDetail(null);
  }, [entryId, loadDetail]);

  useEffect(() => {
    if (!entryId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [entryId, onClose]);

  const handleQuickPatch = async (patch: Record<string, any>, message: string) => {
    if (!detail) return;
    const res = await releaseOpsService.updateChangelog(projectId, detail.id, patch);
    if (res.success) {
      toast.success(message);
      await loadDetail();
      onChanged();
    } else {
      toast.error(res.error || 'Update failed');
    }
  };

  const handleArchive = async (item: ChangelogEntryItem) => {
    const confirmed = await confirmDeleteSwal({
      title: item.isArchived ? `Restore ${item.entryKey}?` : `Archive ${item.entryKey}?`,
      text: item.isArchived ? 'Restores changelog entry.' : 'Archives changelog entry.',
      confirmText: item.isArchived ? 'Restore' : 'Archive',
    });
    if (!confirmed) return;

    await handleQuickPatch(
      { isArchived: !item.isArchived },
      item.isArchived ? 'Changelog entry restored' : 'Changelog entry archived'
    );
  };

  if (!entryId) return null;

  return createPortal(
    <AnimatePresence>
      {entryId && (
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
            className="relative w-full max-w-2xl bg-[#0F1117] border-l border-[#27272A] shadow-2xl h-full flex flex-col z-10 text-xs text-zinc-300"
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
                  {detail?.entryKey || '...'}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm sm:text-base font-bold text-white font-mono">
                      {detail?.version || 'Loading...'}
                    </h2>
                    {detail && <ChangelogTypeBadge type={detail.changeType} />}
                    {detail && <ChangelogVisibilityBadge visibility={detail.visibility} />}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    Entry Date: {formatReleaseDate(detail?.entryDate)}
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
                  <div className="h-20 rounded-2xl bg-[#14161F] border border-[#27272A] animate-pulse" />
                  <div className="h-32 rounded-2xl bg-[#14161F] border border-[#27272A] animate-pulse" />
                </div>
              ) : (
                <>
                  {/* Quick Change Type & Visibility Switchers */}
                  {canManage && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl bg-[#13151E] border border-[#27272A] p-3 space-y-2">
                        <div className="text-[10px] font-mono uppercase text-zinc-500">Quick Change Type</div>
                        <div className="flex items-center gap-1.5">
                          {([
                            { k: 'Added', icon: Plus, color: '#10B981' },
                            { k: 'Fixed', icon: Wrench, color: '#F43F5E' },
                            { k: 'Changed', icon: RefreshCw, color: '#06B6D4' },
                          ] as const).map((t) => {
                            const active = detail.changeType === t.k;
                            const Icon = t.icon;
                            return (
                              <button
                                key={t.k}
                                type="button"
                                onClick={() =>
                                  detail.changeType !== t.k &&
                                  void handleQuickPatch({ changeType: t.k }, `Changed type to ${t.k}`)
                                }
                                className={`flex-1 py-1.5 px-2 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                                  active
                                    ? 'text-white'
                                    : 'bg-[#0D0E14] border-[#232531] text-zinc-400 hover:text-zinc-200'
                                }`}
                                style={
                                  active
                                    ? { backgroundColor: `${t.color}22`, borderColor: `${t.color}65` }
                                    : undefined
                                }
                              >
                                <Icon className="w-3 h-3" style={{ color: t.color }} />
                                {t.k}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#13151E] border border-[#27272A] p-3 space-y-2">
                        <div className="text-[10px] font-mono uppercase text-zinc-500">Audience / Visibility</div>
                        <div className="flex items-center gap-1.5">
                          {(['Public', 'Internal'] as const).map((v) => {
                            const active = detail.visibility === v;
                            return (
                              <button
                                key={v}
                                type="button"
                                onClick={() =>
                                  detail.visibility !== v &&
                                  void handleQuickPatch({ visibility: v }, `Set visibility to ${v}`)
                                }
                                className={`flex-1 py-1.5 px-2 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                                  active
                                    ? 'bg-indigo-500/20 border-indigo-500/50 text-white'
                                    : 'bg-[#0D0E14] border-[#232531] text-zinc-400 hover:text-zinc-200'
                                }`}
                              >
                                {v === 'Public' ? <Globe className="w-3 h-3 text-indigo-400" /> : <Lock className="w-3 h-3 text-zinc-400" />}
                                {v}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Metadata */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-[#13151E] border border-[#27272A] p-3">
                      <div className="text-[10px] font-mono uppercase text-zinc-500">Version</div>
                      <div className="text-sm font-mono font-bold text-white mt-1">{detail.version}</div>
                    </div>
                    <div className="rounded-xl bg-[#13151E] border border-[#27272A] p-3">
                      <div className="text-[10px] font-mono uppercase text-zinc-500">Date</div>
                      <div className="text-xs font-medium text-zinc-200 mt-1 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                        {formatReleaseDate(detail.entryDate)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#13151E] border border-[#27272A] p-3">
                      <div className="text-[10px] font-mono uppercase text-zinc-500">Author</div>
                      <div className="mt-1 flex items-center gap-1.5">
                        {detail.createdBy ? (
                          <>
                            <UserAvatar user={detail.createdBy} size="xs" />
                            <span className="text-xs text-white truncate">{detail.createdBy.name}</span>
                          </>
                        ) : (
                          <span className="text-xs text-zinc-500 flex items-center gap-1">
                            <User className="w-3 h-3" /> System
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <div className="rounded-2xl bg-[#13151E] border border-[#27272A] p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <FileText className="w-3.5 h-3.5" style={{ color: accentColor }} />
                      Description
                    </div>
                    <div className="text-xs text-zinc-200 whitespace-pre-wrap leading-relaxed">
                      {detail.description}
                    </div>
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
