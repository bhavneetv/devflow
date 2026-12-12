import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckSquare,
  GitPullRequest,
  Loader2,
  Plus,
  Rocket,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { releaseOpsService } from '../../../services/releaseOps.service';
import { gitService } from '../../../services/git.service';
import { useAccentTheme } from '../../../services/accentTheme.service';
import { useToast } from '../../../context/ToastContext';
import { AnimatedSelect, type SelectOption } from '../../../components/settings/AnimatedSelect';
import { CustomCheckbox } from '../../../components/common/CustomCheckbox';
import { UserAvatar } from '../../../components/common/UserAvatar';
import { toDateInputValue } from './ReleaseOpsBadges';
import type {
  ProjectReleaseDetail,
  ProjectReleaseItem,
  ReleaseIncludedPr,
  ReleaseOpsMetaData,
} from '../../../types/releaseOps';

interface ReleaseModalProps {
  projectId: number;
  projectSubmoduleId?: number;
  isOpen: boolean;
  editingRelease?: ProjectReleaseDetail | ProjectReleaseItem | null;
  meta: ReleaseOpsMetaData;
  onClose: () => void;
  onSaved: (saved: ProjectReleaseDetail) => void;
}

const RELEASE_STATUS_OPTIONS: SelectOption[] = [
  { value: 'Planned', label: 'Planned', sublabel: 'Scheduled upcoming release' },
  { value: 'In Progress', label: 'In Progress', sublabel: 'Preparing build & QA sign-off' },
  { value: 'Ready for Release', label: 'Ready for Release', sublabel: 'Approved to ship' },
  { value: 'Released', label: 'Released', sublabel: 'Live & shipped to users' },
  { value: 'Rolled Back', label: 'Rolled Back', sublabel: 'Reverted after deployment' },
  { value: 'Cancelled', label: 'Cancelled', sublabel: 'Release cancelled' },
];

export const ReleaseModal: React.FC<ReleaseModalProps> = ({
  projectId,
  projectSubmoduleId,
  isOpen,
  editingRelease,
  meta,
  onClose,
  onSaved,
}) => {
  const { accentColor, contrastTextColor } = useAccentTheme();
  const { toast } = useToast();

  const [version, setVersion] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
  const [status, setStatus] = useState('Planned');
  const [releaseManagerId, setReleaseManagerId] = useState('');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [includedTaskIds, setIncludedTaskIds] = useState<number[]>([]);
  const [includedPrs, setIncludedPrs] = useState<ReleaseIncludedPr[]>([]);

  const [taskSearch, setTaskSearch] = useState('');
  const [prSearch, setPrSearch] = useState('');
  const [gitMrs, setGitMrs] = useState<any[]>([]);
  const [loadingGitMrs, setLoadingGitMrs] = useState(false);

  const [manualPrTitle, setManualPrTitle] = useState('');
  const [manualPrUrl, setManualPrUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    if (editingRelease) {
      setVersion(editingRelease.version || '');
      setReleaseDate(toDateInputValue(editingRelease.releaseDate));
      setStatus(editingRelease.status || 'Planned');
      setReleaseManagerId(editingRelease.releaseManagerId ? String(editingRelease.releaseManagerId) : '');
      setReleaseNotes(editingRelease.releaseNotes || '');
      setIncludedTaskIds((editingRelease.includedTasks || []).map((t) => t.id));
      setIncludedPrs(editingRelease.includedPrs || []);
    } else {
      setVersion('');
      setReleaseDate(toDateInputValue(new Date().toISOString()));
      setStatus('Planned');
      setReleaseManagerId('');
      setReleaseNotes('');
      setIncludedTaskIds([]);
      setIncludedPrs([]);
    }
    setTaskSearch('');
    setPrSearch('');
    setManualPrTitle('');
    setManualPrUrl('');

    if (meta.gitRepositories.length > 0) {
      setLoadingGitMrs(true);
      void gitService
        .getMergeRequests(projectId, { state: 'all' })
        .then((res) => {
          if (res.success && Array.isArray(res.data)) {
            setGitMrs(res.data);
          }
        })
        .catch(() => {})
        .finally(() => setLoadingGitMrs(false));
    }
  }, [isOpen, editingRelease, projectId, meta.gitRepositories.length]);

  const managerOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: 'Unassigned', sublabel: 'No release manager assigned' },
      ...meta.members.map((m) => ({
        value: String(m.id),
        label: m.name || m.email || `User #${m.id}`,
        sublabel: m.email || undefined,
        icon: <UserAvatar user={m} size="xs" />,
      })),
    ],
    [meta.members]
  );

  const filteredTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return meta.devTasks.filter(
      (t) =>
        !q ||
        t.taskKey.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q)
    );
  }, [meta.devTasks, taskSearch]);

  const filteredGitMrs = useMemo(() => {
    const q = prSearch.trim().toLowerCase();
    return gitMrs.filter((mr) => {
      const num = mr.number ?? mr.iid ?? '';
      return (
        !q ||
        String(num).includes(q) ||
        (mr.title || '').toLowerCase().includes(q)
      );
    });
  }, [gitMrs, prSearch]);

  const toggleTask = (taskId: number) => {
    setIncludedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const toggleGitMr = (mr: any) => {
    const prId = String(mr.id ?? mr.iid ?? mr.number);
    const exists = includedPrs.some((p) => String(p.id) === prId);
    if (exists) {
      setIncludedPrs((prev) => prev.filter((p) => String(p.id) !== prId));
    } else {
      setIncludedPrs((prev) => [
        ...prev,
        {
          id: prId,
          number: mr.number ?? mr.iid ?? null,
          title: mr.title || `PR #${mr.number ?? mr.iid}`,
          url: mr.webUrl || mr.htmlUrl || mr.url || null,
          repositoryName: mr.repositoryName || null,
          state: mr.state || 'merged',
          provider: mr.provider || null,
        },
      ]);
    }
  };

  const handleAddManualPr = () => {
    const title = manualPrTitle.trim();
    if (!title) {
      toast.error('Enter PR title or reference (e.g. #142 Fix checkout)');
      return;
    }
    const numberMatch = title.match(/#(\d+)/);
    setIncludedPrs((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        number: numberMatch ? Number(numberMatch[1]) : null,
        title,
        url: manualPrUrl.trim() || null,
        state: 'merged',
      },
    ]);
    setManualPrTitle('');
    setManualPrUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!version.trim()) {
      toast.error('Version is required');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        version: version.trim(),
        releaseDate: releaseDate ? new Date(`${releaseDate}T00:00:00`).toISOString() : null,
        status,
        releaseNotes: releaseNotes.trim() || null,
        includedTaskIds,
        includedPrs,
        releaseManagerId: releaseManagerId ? Number(releaseManagerId) : null,
        ...(editingRelease ? {} : { projectSubmoduleId: projectSubmoduleId ?? null }),
      };

      const res = editingRelease
        ? await releaseOpsService.updateRelease(projectId, editingRelease.id, payload)
        : await releaseOpsService.createRelease(projectId, payload);

      if (res.success && res.data) {
        toast.success(editingRelease ? `Updated ${res.data.releaseKey}` : `Created ${res.data.releaseKey}`);
        onSaved(res.data);
        onClose();
      } else {
        toast.error(res.error || 'Failed to save release');
      }
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[75] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm cursor-pointer"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="fixed inset-y-0 right-0 z-[75] w-full max-w-xl bg-[#0F1117] border-l border-[#27272A] shadow-2xl flex flex-col h-full overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#27272A] bg-[#13151D] shrink-0">
              <div className="min-w-0 pr-3">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-4 rounded-full shrink-0" style={{ backgroundColor: accentColor }} />
                  <h2 className="text-sm sm:text-base font-bold text-white truncate">
                    {editingRelease ? `Edit ${editingRelease.releaseKey}` : 'Create Release'}
                  </h2>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                  Track versions shipped with release notes, included tasks, PRs, and manager sign-off.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-mono text-zinc-400 bg-white/[0.05] border border-white/10">
                  ESC
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <form
              id="release-form"
              onSubmit={(e) => void handleSubmit(e)}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-5 scrollbar-thin scrollbar-thumb-zinc-700"
            >
              {/* Version & Release Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-200">
                    Version <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder="e.g. v1.4.0 or 2026.12.1"
                    className="w-full bg-[#14161F] border border-[#27272A] rounded-xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-zinc-500 transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-200">Release Date</label>
                  <input
                    type="date"
                    value={releaseDate}
                    onChange={(e) => setReleaseDate(e.target.value)}
                    className="w-full bg-[#14161F] border border-[#27272A] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-zinc-500 transition-colors"
                  />
                </div>
              </div>

              {/* Status & Release Manager */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-200">Status</label>
                  <AnimatedSelect
                    options={RELEASE_STATUS_OPTIONS}
                    value={status}
                    onChange={setStatus}
                    accentColor={accentColor}
                    dropdownMinWidth="w-full"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-200">Release Manager</label>
                  <AnimatedSelect
                    options={managerOptions}
                    value={releaseManagerId}
                    onChange={setReleaseManagerId}
                    placeholder="Unassigned"
                    accentColor={accentColor}
                    dropdownMinWidth="w-full"
                    dropdownAlign="right"
                  />
                </div>
              </div>

              {/* Release Notes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-200">Release Notes</label>
                <textarea
                  rows={4}
                  value={releaseNotes}
                  onChange={(e) => setReleaseNotes(e.target.value)}
                  placeholder="Summarize highlights, breaking changes, migration instructions, or verification notes..."
                  className="w-full bg-[#14161F] border border-[#27272A] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500 resize-y"
                />
              </div>

              {/* Included Tasks */}
              <div className="space-y-2 rounded-2xl bg-[#13151E] border border-[#27272A] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-cyan-400" />
                    Included Tasks
                  </span>
                  <span className="text-[11px] font-mono text-zinc-400">
                    {includedTaskIds.length} selected
                  </span>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={taskSearch}
                    onChange={(e) => setTaskSearch(e.target.value)}
                    placeholder="Search project development tasks..."
                    className="w-full bg-[#0B0D12] border border-[#27272A] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
                  />
                </div>

                <div className="max-h-40 overflow-y-auto space-y-1 pr-1 scrollbar-thin scrollbar-thumb-zinc-700">
                  {filteredTasks.length === 0 ? (
                    <p className="text-[11px] text-zinc-500 py-3 text-center">No matching development tasks</p>
                  ) : (
                    filteredTasks.map((t) => {
                      const checked = includedTaskIds.includes(t.id);
                      return (
                        <div
                          key={t.id}
                          onClick={() => toggleTask(t.id)}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'bg-cyan-500/10 border-cyan-500/35 text-white'
                              : 'bg-[#0E1017] border-[#222430] text-zinc-300 hover:border-zinc-600'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <CustomCheckbox
                              checked={checked}
                              onChange={() => toggleTask(t.id)}
                              accentColor={accentColor}
                              size="sm"
                              stopPropagation
                            />
                            <span className="font-mono text-[10.5px] text-cyan-400 shrink-0">{t.taskKey}</span>
                            <span className="truncate">{t.title}</span>
                          </div>
                          <span className="text-[10px] font-mono text-zinc-500 shrink-0">{t.status}</span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Included PRs */}
              <div className="space-y-2.5 rounded-2xl bg-[#13151E] border border-[#27272A] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <GitPullRequest className="w-3.5 h-3.5 text-indigo-400" />
                    Included PRs / Merge Requests
                  </span>
                  <span className="text-[11px] font-mono text-zinc-400">
                    {includedPrs.length} attached
                  </span>
                </div>

                {/* Selected PR chips */}
                {includedPrs.length > 0 && (
                  <div className="space-y-1.5">
                    {includedPrs.map((pr) => (
                      <div
                        key={String(pr.id)}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <GitPullRequest className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          {pr.number && (
                            <span className="font-mono text-[11px] text-indigo-300 shrink-0">#{pr.number}</span>
                          )}
                          <span className="text-white truncate">{pr.title}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setIncludedPrs((prev) => prev.filter((item) => String(item.id) !== String(pr.id)))
                          }
                          className="p-1 rounded text-zinc-400 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Connected Git PRs Picker */}
                {meta.gitRepositories.length > 0 ? (
                  <div className="space-y-1.5 pt-1">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={prSearch}
                        onChange={(e) => setPrSearch(e.target.value)}
                        placeholder="Search PRs / MRs from connected Git repositories..."
                        className="w-full bg-[#0B0D12] border border-[#27272A] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
                      />
                    </div>
                    {loadingGitMrs ? (
                      <div className="py-2 text-center text-[11px] text-zinc-500 flex items-center justify-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Loading PRs from repositories...
                      </div>
                    ) : filteredGitMrs.length > 0 ? (
                      <div className="max-h-32 overflow-y-auto space-y-1 pr-1 scrollbar-thin scrollbar-thumb-zinc-700">
                        {filteredGitMrs.slice(0, 30).map((mr) => {
                          const prId = String(mr.id ?? mr.iid ?? mr.number);
                          const checked = includedPrs.some((p) => String(p.id) === prId);
                          return (
                            <div
                              key={prId}
                              onClick={() => toggleGitMr(mr)}
                              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-indigo-500/15 border-indigo-500/40 text-white'
                                  : 'bg-[#0E1017] border-[#222430] text-zinc-300 hover:border-zinc-600'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <CustomCheckbox
                                  checked={checked}
                                  onChange={() => toggleGitMr(mr)}
                                  accentColor={accentColor}
                                  size="sm"
                                  stopPropagation
                                />
                                <span className="font-mono text-[10.5px] text-indigo-400 shrink-0">
                                  #{mr.number ?? mr.iid}
                                </span>
                                <span className="truncate">{mr.title}</span>
                              </div>
                              <span className="text-[10px] font-mono text-zinc-500 shrink-0">{mr.state}</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-[#27272A] text-[11px] text-zinc-400">
                    Link a Git repository in Project Settings to enable Git PR linking.
                  </div>
                )}

                {/* Manual PR Link Entry */}
                <div className={`pt-1 border-t border-[#232530] space-y-2 ${meta.gitRepositories.length === 0 ? 'opacity-50 pointer-events-none' : ''}`}>
                  <div className="text-[10.5px] text-zinc-400 font-medium">Add PR Reference Manually</div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      disabled={meta.gitRepositories.length === 0}
                      value={manualPrTitle}
                      onChange={(e) => setManualPrTitle(e.target.value)}
                      placeholder="#142 Add OAuth callback handler"
                      className="sm:col-span-6 bg-[#0B0D12] border border-[#27272A] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
                    />
                    <input
                      type="url"
                      value={manualPrUrl}
                      onChange={(e) => setManualPrUrl(e.target.value)}
                      placeholder="https://github.com/.../pull/142"
                      className="sm:col-span-4 bg-[#0B0D12] border border-[#27272A] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddManualPr}
                      className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                </div>
              </div>
            </form>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#27272A] bg-[#13151D] flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="release-form"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold shadow-md hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: accentColor, color: contrastTextColor }}
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
                <span>{saving ? 'Saving...' : editingRelease ? 'Update Release' : 'Create Release'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
