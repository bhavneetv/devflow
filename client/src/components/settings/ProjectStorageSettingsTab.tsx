import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  HardDrive,
  GitBranch,
  FolderGit2,
  Link2,
  Unlink,
  RefreshCw,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Globe,
  FileText,
  ArrowUpRight,
  Loader2,
  X,
  Plus,
  Layers,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAccentTheme } from '../../services/accentTheme.service';
import { useToast } from '../../context/ToastContext';
import { documentService } from '../../services/document.service';
import { confirmActionSwal } from '../../lib/confirmAlert';
import { SettingsPageHeader } from './SettingsPageHeader';
import { SettingsSection } from './SettingsSection';
import { AnimatedSelect, SelectOption } from './AnimatedSelect';
import { useProjectGitAvailability } from '../../hooks/useProjectGitAvailability';
import type {
  AccessibleStorageRepo,
  ProjectStorageOverview,
} from '../../types/document';

interface ProjectStorageSettingsTabProps {
  projectId: number;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

function getContrastText(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#0A0B10';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0A0B10' : '#FFFFFF';
}

export const ProjectStorageSettingsTab: React.FC<ProjectStorageSettingsTabProps> = ({
  projectId,
}) => {
  const { accentColor } = useAccentTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { loading: gitLoading, hasGitLogin } = useProjectGitAvailability(projectId);

  const [overview, setOverview] = useState<ProjectStorageOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUnlinking, setIsUnlinking] = useState(false);
  const [isRelinking, setIsRelinking] = useState(false);
  const [isSettingUp, setIsSettingUp] = useState(false);

  // Relink / Where to Store Repository Modal State
  const [isRepoPickerOpen, setIsRepoPickerOpen] = useState(false);
  const [whereToStoreMode, setWhereToStoreMode] = useState<'project_used' | 'add_new'>('project_used');
  const [addNewSubMode, setAddNewSubMode] = useState<'create_repo' | 'existing_github'>('create_repo');
  const [repos, setRepos] = useState<AccessibleStorageRepo[]>([]);
  const [isReposLoading, setIsReposLoading] = useState(false);
  const [selectedRepoFullName, setSelectedRepoFullName] = useState<string>('');
  const [newRepoName, setNewRepoName] = useState<string>('');
  const [newRepoPrivate, setNewRepoPrivate] = useState<boolean>(true);
  const [customBranchInput, setCustomBranchInput] = useState<string>('');
  const [moduleKindFilter, setModuleKindFilter] = useState<'all' | 'custom' | 'predefined'>('all');

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await documentService.getStorageOverview(projectId);
      if (res.success && res.data) {
        setOverview(res.data);
      } else {
        toast.error('Storage Overview', res.error || 'Failed to load project storage info');
      }
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const storageConn = overview?.storageConnection;
  const health = overview?.health;
  const usage = overview?.usage;
  const branches = overview?.branches || [];
  const modules = overview?.modules || [];
  const projectRepositories = overview?.projectRepositories || [];
  const allModulesStorage = overview?.allModulesStorage || [];

  const status = storageConn?.connectionStatus || health?.connectionStatus || 'disconnected';
  const isUnlinked = status === 'unlinked';
  const isConnected = status === 'connected' && Boolean(storageConn?.repositoryName);
  const repoFullName =
    storageConn?.providerOwner && storageConn?.repositoryName
      ? `${storageConn.providerOwner}/${storageConn.repositoryName}`
      : null;

  const limitBytes = usage?.configuredLimitBytes || 2 * 1024 * 1024 * 1024;
  const usedBytes = usage?.totalTrackedBytes || 0;
  const remainingBytes = Math.max(0, limitBytes - usedBytes);
  const usedPct = limitBytes > 0 ? Math.min(100, (usedBytes / limitBytes) * 100) : 0;

  const handleOpenRepoPicker = async () => {
    setIsRepoPickerOpen(true);
    setWhereToStoreMode(projectRepositories.length > 0 ? 'project_used' : 'add_new');
    setAddNewSubMode('create_repo');
    setNewRepoName('');
    setNewRepoPrivate(true);
    setIsReposLoading(true);
    setSelectedRepoFullName(repoFullName || projectRepositories[0]?.fullName || '');
    setCustomBranchInput(storageConn?.defaultBranch || projectRepositories[0]?.defaultBranch || 'main');
    try {
      const res = await documentService.listStorageRepos(projectId);
      if (res.success && res.data?.repos) {
        setRepos(res.data.repos);
        if (!repoFullName && projectRepositories.length === 0 && res.data.repos.length > 0) {
          setSelectedRepoFullName(res.data.repos[0].fullName);
          setCustomBranchInput(res.data.repos[0].defaultBranch);
        }
      } else {
        toast.error('GitHub Repositories', res.error || 'Could not fetch accessible repositories');
      }
    } finally {
      setIsReposLoading(false);
    }
  };

  const handleUnlink = async () => {
    const confirmed = await confirmActionSwal({
      title: 'Unlink Storage Repository?',
      text: 'This disconnects DevFlow Document submodules from your GitHub storage repository across the entire project.',
      highlightLabel: repoFullName || 'Connected GitHub Repository',
      warningNote:
        'WARNING: While unlinked, all uploaded documents, folders, previews, downloads, and shared links will NOT be shown or accessible in any project module. No data on GitHub is deleted and you can Relink anytime.',
      confirmText: 'Yes, Unlink Repository',
      cancelText: 'Keep Linked',
      accentColor,
      icon: 'warning',
    });

    if (!confirmed) return;

    setIsUnlinking(true);
    try {
      const res = await documentService.unlinkStorage(projectId);
      if (res.success) {
        toast.info(
          'Repository Unlinked',
          'Document modules are now locked until you relink the storage repository.'
        );
        await loadOverview();
      } else {
        toast.error('Unlink Failed', res.error || 'Could not unlink repository');
      }
    } finally {
      setIsUnlinking(false);
    }
  };

  const handleQuickRelink = async () => {
    setIsRelinking(true);
    try {
      const res = await documentService.relinkStorage(projectId);
      if (res.success) {
        toast.success(
          'Repository Relinked',
          `${repoFullName || res.data?.fullName || 'Storage repository'} is active again.`
        );
        await loadOverview();
      } else {
        toast.error('Relink Failed', res.error || 'Failed to relink previous repository');
      }
    } finally {
      setIsRelinking(false);
    }
  };

  const handleConfirmRelinkRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsRelinking(true);
    try {
      if (whereToStoreMode === 'add_new' && addNewSubMode === 'create_repo') {
        if (!newRepoName.trim()) {
          toast.error('Repository Name Required', 'Enter a name for the new repository.');
          return;
        }
        const res = await documentService.relinkStorage(projectId, {
          createNew: true,
          repositoryName: newRepoName.trim(),
          isPrivate: newRepoPrivate,
          branch: customBranchInput.trim() || 'main',
        });
        if (res.success) {
          toast.success(
            'Repository Created & Linked',
            `Created "${res.data?.fullName || newRepoName.trim()}" and connected project storage.`
          );
          setIsRepoPickerOpen(false);
          await loadOverview();
        } else {
          toast.error('Creation Failed', res.error || 'Could not create and link repository');
        }
        return;
      }

      const projectRepoMatch = projectRepositories.find((r) => r.fullName === selectedRepoFullName);
      const githubRepoMatch = repos.find((r) => r.fullName === selectedRepoFullName);
      const owner = projectRepoMatch?.owner || githubRepoMatch?.owner;
      const repositoryName = projectRepoMatch?.repositoryName || githubRepoMatch?.name;
      const fallbackBranch =
        projectRepoMatch?.defaultBranch || githubRepoMatch?.defaultBranch || 'main';

      if (!owner || !repositoryName) {
        toast.error('Repository Required', 'Please select a GitHub repository.');
        return;
      }

      const res = await documentService.relinkStorage(projectId, {
        owner,
        repositoryName,
        branch: customBranchInput.trim() || fallbackBranch,
      });
      if (res.success) {
        toast.success(
          'Repository Linked',
          `Project storage is now linked to ${owner}/${repositoryName}.`
        );
        setIsRepoPickerOpen(false);
        await loadOverview();
      } else {
        toast.error('Relink Failed', res.error || 'Could not link selected repository');
      }
    } finally {
      setIsRelinking(false);
    }
  };

  const handleSetupDefaultRepo = async () => {
    setIsSettingUp(true);
    try {
      const res = await documentService.setupStorage(projectId);
      if (res.success) {
        toast.success('Storage Connected', 'Private GitHub document storage repository provisioned.');
        await loadOverview();
      } else {
        toast.error('Provision Failed', res.error || 'Could not setup GitHub repository');
      }
    } finally {
      setIsSettingUp(false);
    }
  };

  const repoSelectOptions: SelectOption[] = repos.map((r) => ({
    value: r.fullName,
    label: r.fullName,
    description: `${r.isPrivate ? 'Private' : 'Public'} · branch: ${r.defaultBranch} · ${formatBytes((r.sizeKb || 0) * 1024)}`,
  }));

  const ctaTextColor = getContrastText(accentColor);

  return (
    <div className="space-y-6">
      <SettingsPageHeader
        title="Storage"
        description="Monitor the connected GitHub repository backing DevFlow documents, combined multi-branch storage consumption, and unlink or relink storage."
        action={
          <button
            type="button"
            onClick={loadOverview}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#161820] hover:bg-[#1E202B] border border-[#27272A] text-xs font-medium text-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            <span>Refresh Usage</span>
          </button>
        }
      />

      <div className="px-6 sm:px-8 space-y-2 pb-12">
        {!gitLoading && !hasGitLogin ? (
          <div className="rounded-2xl border border-[#27272A] bg-[#111216] p-8 text-center space-y-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-[#27272A] flex items-center justify-center mx-auto text-zinc-400">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-semibold text-white">Storage Modules Disabled</h3>
              <p className="text-xs text-zinc-400 leading-relaxed max-w-md mx-auto">
                DevFlow stores project files and documents in your Git repository. Connect a Git account (GitHub or GitLab) in Git Integrations first to enable Storage.
              </p>
            </div>
          </div>
        ) : isLoading ? (
          <div className="py-8 space-y-5 animate-pulse">
            <div className="rounded-2xl border border-[#27272A] bg-[#0E0F14] p-6 h-48" />
            <div className="rounded-2xl border border-[#27272A] bg-[#0E0F14] p-6 h-40" />
            <div className="rounded-2xl border border-[#27272A] bg-[#0E0F14] p-6 h-36" />
          </div>
        ) : (
          <>
            {/* ─── Section 1: Repository Binding & Combined Usage ─────────── */}
            <SettingsSection
              id="storage-repository"
              title="Connected Storage Repository"
              description="All Document submodules inside this project commit encrypted/raw assets to this repository and share the 2 GB quota."
            >
              {isUnlinked && (
                <div className="rounded-2xl border border-amber-500/35 bg-amber-500/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                      <AlertTriangle size={17} />
                    </div>
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-amber-200">
                        Storage Repository Currently Unlinked
                      </div>
                      <p className="text-xs text-amber-200/80 leading-relaxed max-w-xl">
                        Document listings, previews, downloads, and share links are disabled across every module while unlinked. Relink <span className="font-mono font-semibold">{repoFullName || 'your repository'}</span> below to restore immediate access.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleQuickRelink}
                      disabled={isRelinking}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                      style={{
                        backgroundColor: accentColor,
                        color: ctaTextColor,
                        boxShadow: `0 6px 18px -4px ${accentColor}55`,
                      }}
                    >
                      {isRelinking ? <Loader2 size={13} className="animate-spin" /> : <Link2 size={13} />}
                      <span>{isRelinking ? 'Relinking...' : 'Relink Repository'}</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-[#27272A] bg-[#0E0F14]/95 p-5 sm:p-6 shadow-xl space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${accentColor}15`,
                        borderColor: `${accentColor}40`,
                        color: accentColor,
                      }}
                    >
                      <HardDrive size={20} />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-white font-mono truncate">
                          {repoFullName || 'No repository linked yet'}
                        </h3>

                        {isConnected && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                            <CheckCircle2 size={11} />
                            Connected
                          </span>
                        )}
                        {isUnlinked && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/25">
                            <AlertTriangle size={11} />
                            Unlinked (Locked)
                          </span>
                        )}
                        {!isConnected && !isUnlinked && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-800 text-zinc-400 border border-zinc-700">
                            Not Connected
                          </span>
                        )}

                        {repoFullName && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#161820] text-zinc-400 border border-[#27272A]">
                            {usage?.isPrivate !== false ? <Lock size={10} /> : <Globe size={10} />}
                            {usage?.isPrivate !== false ? 'Private' : 'Public'}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
                        {storageConn?.defaultBranch && (
                          <span className="inline-flex items-center gap-1 font-mono">
                            <GitBranch size={12} className="text-zinc-500" />
                            Default: <span className="text-zinc-200">{storageConn.defaultBranch}</span>
                          </span>
                        )}
                        {storageConn?.providerConnection?.accountName && (
                          <span>
                            GitHub Account:{' '}
                            <span className="text-zinc-300 font-medium">
                              {storageConn.providerConnection.accountName}
                            </span>
                          </span>
                        )}
                        {storageConn?.repositoryUrl && (
                          <a
                            href={storageConn.repositoryUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 hover:underline"
                            style={{ color: accentColor }}
                          >
                            <span>Open on GitHub</span>
                            <ExternalLink size={11} />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Link / Unlink Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isUnlinked ? (
                      <>
                        <button
                          type="button"
                          onClick={handleQuickRelink}
                          disabled={isRelinking}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                          style={{
                            backgroundColor: accentColor,
                            color: ctaTextColor,
                          }}
                        >
                          <Link2 size={13} />
                          <span>{isRelinking ? 'Relinking...' : 'Relink Repo'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleOpenRepoPicker}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-zinc-300 bg-[#161820] hover:bg-[#1E202B] border border-[#27272A] transition-colors cursor-pointer"
                        >
                          <FolderGit2 size={13} />
                          <span>Choose Another Repo</span>
                        </button>
                      </>
                    ) : isConnected ? (
                      <>
                        <button
                          type="button"
                          onClick={handleOpenRepoPicker}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 bg-[#161820] hover:bg-[#1E202B] border border-[#27272A] transition-colors cursor-pointer"
                        >
                          <Link2 size={13} />
                          <span>Where to Store / Switch Repo</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleUnlink}
                          disabled={isUnlinking}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-red-300 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isUnlinking ? <Loader2 size={13} className="animate-spin" /> : <Unlink size={13} />}
                          <span>Unlink</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={handleSetupDefaultRepo}
                          disabled={isSettingUp}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                          style={{
                            backgroundColor: accentColor,
                            color: ctaTextColor,
                          }}
                        >
                          {isSettingUp ? <Loader2 size={13} className="animate-spin" /> : <HardDrive size={13} />}
                          <span>Provision Default Repo</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleOpenRepoPicker}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 bg-[#161820] hover:bg-[#1E202B] border border-[#27272A] transition-colors cursor-pointer"
                        >
                          <Link2 size={13} />
                          <span>Where to Store (Add / Use Repo)</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Combined Capacity Progress */}
                <div className="pt-4 border-t border-[#27272A]/80 space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-bold font-mono text-white">
                        {formatBytes(usedBytes)}
                      </span>
                      <span className="text-xs text-zinc-400">
                        used across all modules & branches ·{' '}
                        <span className="text-zinc-200 font-mono font-medium">
                          {formatBytes(remainingBytes)}
                        </span>{' '}
                        remaining
                      </span>
                    </div>
                    <div className="text-xs font-mono text-zinc-400">
                      {usage?.totalFiles || 0} tracked files · Limit: {formatBytes(limitBytes)}
                    </div>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-[#171923] overflow-hidden border border-[#27272A]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(usedBytes > 0 ? 1.5 : 0, usedPct)}%`,
                        backgroundColor: usedPct > 90 ? '#EF4444' : accentColor,
                      }}
                    />
                  </div>

                  {usage?.repoGitHubSizeBytes !== null && usage?.repoGitHubSizeBytes !== undefined && (
                    <div className="flex items-center justify-between text-[11px] text-zinc-500 font-mono">
                      <span>
                        Total Git repository size reported by GitHub (all refs & history):{' '}
                        <span className="text-zinc-300">{formatBytes(usage.repoGitHubSizeBytes)}</span>
                      </span>
                      <span>
                        {usedBytes > 0 && usedPct < 0.1 ? '< 0.1%' : `${usedPct.toFixed(1)}%`} of 2 GB limit
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </SettingsSection>

            {/* ─── Section 2: Per-Branch Storage Breakdown ────────────────── */}
            <SettingsSection
              id="storage-branches"
              title="Branch Storage Breakdown"
              description="Combined storage used by each Git branch inside your document repository."
            >
              {branches.length === 0 ? (
                <div className="rounded-2xl border border-[#27272A] bg-[#0E0F14]/90 p-6 text-center text-xs text-zinc-500">
                  {isUnlinked
                    ? 'Live GitHub branch inspection is paused while the repository is unlinked.'
                    : 'No branches detected yet. Upload a document or configure a branch-isolated submodule to see branch usage.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {branches.map((branch) => {
                    const sharePct =
                      usedBytes > 0 ? Math.min(100, (branch.trackedBytes / usedBytes) * 100) : 0;
                    return (
                      <div
                        key={branch.name}
                        className="rounded-xl border border-[#27272A] bg-[#0E0F14]/95 p-4 space-y-2.5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <GitBranch size={14} style={{ color: accentColor }} className="shrink-0" />
                            <span className="text-xs sm:text-sm font-mono font-semibold text-white truncate">
                              {branch.name}
                            </span>
                            {branch.isDefault && (
                              <span
                                className="text-[10px] font-mono px-2 py-0.5 rounded-full border"
                                style={{
                                  backgroundColor: `${accentColor}15`,
                                  borderColor: `${accentColor}40`,
                                  color: accentColor,
                                }}
                              >
                                default
                              </span>
                            )}
                            {branch.protected && (
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
                                protected
                              </span>
                            )}
                            {branch.moduleNames.map((mName) => (
                              <span
                                key={mName}
                                className="text-[10px] px-2 py-0.5 rounded-md bg-[#161820] text-zinc-300 border border-[#27272A]"
                              >
                                {mName}
                              </span>
                            ))}
                          </div>

                          <div className="flex items-center gap-3 text-xs font-mono shrink-0">
                            <span className="text-zinc-400">{branch.fileCount} files</span>
                            <span className="text-white font-semibold">
                              {formatBytes(branch.trackedBytes)}
                            </span>
                            {branch.gitHubTreeBytes !== null &&
                              branch.gitHubTreeBytes !== undefined && (
                                <span className="text-[11px] text-zinc-500">
                                  (Git tree: {formatBytes(branch.gitHubTreeBytes)})
                                </span>
                              )}
                          </div>
                        </div>

                        <div className="h-1.5 w-full rounded-full bg-[#171923] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.max(branch.trackedBytes > 0 ? 2 : 0, sharePct)}%`,
                              backgroundColor: accentColor,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </SettingsSection>

            {/* ─── Section 3: Submodule Isolation & Project-Wide Module Repos ─ */}
            <SettingsSection
              id="storage-modules"
              title="Repositories Across Project Modules"
              description="Inspect repositories used by custom modules and predefined built-in modules, plus isolated storage scopes for Documents."
            >
              {/* All Project Modules Repo Registry */}
              {allModulesStorage.length > 0 && (
                <div className="space-y-3 mb-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                      <Layers size={13} style={{ color: accentColor }} />
                      All Modules in This Project ({allModulesStorage.length})
                    </span>
                    <div className="flex items-center bg-[#0B0C10] border border-[#27272A] rounded-lg p-0.5">
                      {(
                        [
                          { id: 'all', label: 'All Modules' },
                          { id: 'custom', label: 'Custom Modules' },
                          { id: 'predefined', label: 'Predefined Modules' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setModuleKindFilter(tab.id)}
                          className={cn(
                            'px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer',
                            moduleKindFilter === tab.id
                              ? 'bg-white/10 text-white'
                              : 'text-zinc-400 hover:text-zinc-200'
                          )}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {allModulesStorage
                      .filter((m) => moduleKindFilter === 'all' || m.kind === moduleKindFilter)
                      .map((m) => (
                        <div
                          key={m.submoduleId}
                          className="rounded-xl border border-[#27272A] bg-[#0E0F14]/95 p-3.5 flex flex-col justify-between gap-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-xs font-semibold text-white truncate">
                                  {m.submoduleName}
                                </h4>
                                <span
                                  className={cn(
                                    'text-[9.5px] font-mono px-1.5 py-0.5 rounded border',
                                    m.kind === 'custom'
                                      ? 'bg-purple-500/10 text-purple-300 border-purple-500/25'
                                      : 'bg-blue-500/10 text-blue-300 border-blue-500/25'
                                  )}
                                >
                                  {m.kind === 'custom' ? 'Custom Module' : 'Predefined'}
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-500 mt-0.5">
                                {m.moduleName} · {m.usageSummary}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#27272A]/60">
                            {m.reposUsed.length > 0 ? (
                              m.reposUsed.map((rName) => (
                                <span
                                  key={rName}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#161822] border border-[#27272A] font-mono text-[10.5px] text-zinc-200"
                                >
                                  <FolderGit2 size={11} style={{ color: accentColor }} />
                                  {rName}
                                </span>
                              ))
                            ) : (
                              <span className="text-[10.5px] text-zinc-500 font-mono">
                                Stored in DevFlow Project DB
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {modules.length === 0 ? (
                <div className="rounded-2xl border border-[#27272A] bg-[#0E0F14]/90 p-6 text-center text-xs text-zinc-500">
                  No Documents submodules have been added to Project Modules yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {modules.map((mod) => (
                    <div
                      key={mod.submoduleId}
                      className="rounded-xl border border-[#27272A] bg-[#0E0F14]/95 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <FileText size={14} style={{ color: accentColor }} className="shrink-0" />
                            <h4 className="text-sm font-semibold text-white truncate">
                              {mod.submoduleName}
                            </h4>
                            {mod.isPrimary && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                                Primary
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-500 mt-0.5">
                            Module: <span className="text-zinc-300">{mod.moduleName}</span>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => navigate(`/projects/${projectId}/documents/${mod.submoduleId}`)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-white bg-[#161820] border border-[#27272A] transition-colors cursor-pointer shrink-0"
                          title="Open submodule"
                        >
                          <ArrowUpRight size={13} />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#27272A]/70 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 font-mono text-zinc-300 truncate">
                          {mod.storageMode === 'branch' ? (
                            <>
                              <GitBranch size={11} style={{ color: accentColor }} />
                              Branch: {mod.branchName}
                            </>
                          ) : (
                            <>
                              <FolderGit2 size={11} style={{ color: accentColor }} />
                              Folder: /{mod.folderPath}
                            </>
                          )}
                        </span>
                        <span className="font-mono text-zinc-400 shrink-0">
                          {mod.fileCount} files ·{' '}
                          <strong className="text-white">{formatBytes(mod.sizeBytes)}</strong>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SettingsSection>
          </>
        )}
      </div>

      {/* ─── Where to Store / Switch Repository Modal ──────────────────── */}
      {isRepoPickerOpen && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl bg-[#11131A] border border-[#27272A] shadow-2xl overflow-visible">
            <div className="p-5 border-b border-[#27272A] flex items-center justify-between rounded-t-2xl">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <HardDrive size={16} style={{ color: accentColor }} />
                  Where to Store Files
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Add a new GitHub repository or reuse one already connected across custom & predefined modules in this project.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRepoPickerOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmRelinkRepo} className="p-5 space-y-4 text-xs">
              {/* Two Primary Where-To-Store Mode Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setWhereToStoreMode('project_used')}
                  className={cn(
                    'p-3 rounded-xl border text-left transition-all cursor-pointer',
                    whereToStoreMode === 'project_used'
                      ? 'bg-[#171923] text-white'
                      : 'bg-[#0B0C10] border-[#27272A] text-zinc-400 hover:text-zinc-200'
                  )}
                  style={
                    whereToStoreMode === 'project_used'
                      ? { borderColor: accentColor, boxShadow: `0 0 0 1px ${accentColor}40` }
                      : undefined
                  }
                >
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <FolderGit2 size={13} style={{ color: accentColor }} />
                    Use Already Used Repo
                  </div>
                  <div className="text-[10.5px] text-zinc-400 mt-0.5">
                    Pick from repos used in this project ({projectRepositories.length})
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setWhereToStoreMode('add_new')}
                  className={cn(
                    'p-3 rounded-xl border text-left transition-all cursor-pointer',
                    whereToStoreMode === 'add_new'
                      ? 'bg-[#171923] text-white'
                      : 'bg-[#0B0C10] border-[#27272A] text-zinc-400 hover:text-zinc-200'
                  )}
                  style={
                    whereToStoreMode === 'add_new'
                      ? { borderColor: accentColor, boxShadow: `0 0 0 1px ${accentColor}40` }
                      : undefined
                  }
                >
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <Plus size={13} style={{ color: accentColor }} />
                    Add New Repository
                  </div>
                  <div className="text-[10.5px] text-zinc-400 mt-0.5">
                    Create a new repo or pick from GitHub
                  </div>
                </button>
              </div>

              {whereToStoreMode === 'project_used' ? (
                <div className="space-y-3">
                  <div className="max-h-56 overflow-y-auto space-y-2 pr-1 scrollbar-thin scrollbar-thumb-zinc-800">
                    {projectRepositories.length === 0 ? (
                      <div className="p-5 rounded-xl border border-dashed border-[#27272A] text-center text-zinc-500">
                        No repositories have been used in this project yet. Switch to{' '}
                        <button
                          type="button"
                          onClick={() => setWhereToStoreMode('add_new')}
                          className="underline text-zinc-200 cursor-pointer"
                        >
                          Add New Repository
                        </button>
                        .
                      </div>
                    ) : (
                      projectRepositories.map((pr) => {
                        const selected = selectedRepoFullName === pr.fullName;
                        return (
                          <div
                            key={pr.fullName}
                            onClick={() => {
                              setSelectedRepoFullName(pr.fullName);
                              setCustomBranchInput(pr.defaultBranch);
                            }}
                            className={cn(
                              'p-3 rounded-xl border cursor-pointer transition-all space-y-2',
                              selected
                                ? 'bg-[#171923]'
                                : 'bg-[#0B0C10] border-[#27272A] hover:border-zinc-600'
                            )}
                            style={
                              selected
                                ? {
                                    borderColor: accentColor,
                                    boxShadow: `0 0 0 1px ${accentColor}40`,
                                  }
                                : undefined
                            }
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-semibold text-white truncate">
                                {pr.fullName}
                              </span>
                              <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                                branch: {pr.defaultBranch}
                              </span>
                            </div>

                            {pr.usedByModules.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {pr.usedByModules.map((u, idx) => (
                                  <span
                                    key={`${u.submoduleId}-${idx}`}
                                    className={cn(
                                      'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] border',
                                      u.kind === 'custom'
                                        ? 'bg-purple-500/10 text-purple-200 border-purple-500/25'
                                        : 'bg-blue-500/10 text-blue-200 border-blue-500/25'
                                    )}
                                  >
                                    <span>{u.submoduleName}</span>
                                    <span className="opacity-65">({u.kind})</span>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-zinc-300 mb-1.5">
                      Default Storage Branch
                    </label>
                    <input
                      type="text"
                      value={customBranchInput}
                      onChange={(e) => setCustomBranchInput(e.target.value)}
                      placeholder="main"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0B0C10] border border-[#27272A] text-white font-mono text-xs focus:outline-none focus:border-zinc-500"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-1.5 bg-[#0B0C10] p-1 rounded-xl border border-[#27272A]">
                    <button
                      type="button"
                      onClick={() => setAddNewSubMode('create_repo')}
                      className={cn(
                        'py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer',
                        addNewSubMode === 'create_repo'
                          ? 'bg-white/10 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      )}
                    >
                      Create New GitHub Repo
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddNewSubMode('existing_github')}
                      className={cn(
                        'py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer',
                        addNewSubMode === 'existing_github'
                          ? 'bg-white/10 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      )}
                    >
                      Pick Account GitHub Repo
                    </button>
                  </div>

                  {addNewSubMode === 'create_repo' ? (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-300 mb-1">
                          New Repository Name <span className="text-red-400">*</span>
                        </label>
                        <input
                          type="text"
                          value={newRepoName}
                          onChange={(e) => setNewRepoName(e.target.value)}
                          placeholder="e.g. devflow-project-assets"
                          className="w-full px-3.5 py-2 rounded-xl bg-[#0B0C10] border border-[#27272A] text-white font-mono text-xs focus:outline-none focus:border-zinc-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-300 mb-1">
                            Visibility
                          </label>
                          <div className="grid grid-cols-2 gap-1 bg-[#0B0C10] p-1 rounded-xl border border-[#27272A]">
                            {[
                              { label: 'Private', val: true },
                              { label: 'Public', val: false },
                            ].map((opt) => (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() => setNewRepoPrivate(opt.val)}
                                className={cn(
                                  'py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors',
                                  newRepoPrivate === opt.val
                                    ? 'bg-white/10 text-white'
                                    : 'text-zinc-400 hover:text-zinc-200'
                                )}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-zinc-300 mb-1">
                            Default Branch
                          </label>
                          <input
                            type="text"
                            value={customBranchInput}
                            onChange={(e) => setCustomBranchInput(e.target.value)}
                            placeholder="main"
                            className="w-full px-3 py-1.5 rounded-xl bg-[#0B0C10] border border-[#27272A] text-white font-mono text-xs focus:outline-none focus:border-zinc-500"
                          />
                        </div>
                      </div>
                    </div>
                  ) : isReposLoading ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-zinc-400">
                      <Loader2 size={16} className="animate-spin" />
                      <span>Loading your GitHub repositories...</span>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-300 mb-1.5">
                          GitHub Repository
                        </label>
                        <AnimatedSelect
                          value={selectedRepoFullName}
                          onChange={(val) => {
                            setSelectedRepoFullName(val);
                            const match = repos.find((r) => r.fullName === val);
                            if (match) setCustomBranchInput(match.defaultBranch);
                          }}
                          options={repoSelectOptions}
                          placeholder="Choose a GitHub repository..."
                          dropdownMinWidth="w-full"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-zinc-300 mb-1.5">
                          Default Storage Branch
                        </label>
                        <input
                          type="text"
                          value={customBranchInput}
                          onChange={(e) => setCustomBranchInput(e.target.value)}
                          placeholder="main"
                          className="w-full px-3.5 py-2 rounded-xl bg-[#0B0C10] border border-[#27272A] text-white font-mono text-xs focus:outline-none focus:border-zinc-500"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsRepoPickerOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white bg-[#171923] border border-[#27272A] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    isRelinking ||
                    (whereToStoreMode === 'project_used' && !selectedRepoFullName) ||
                    (whereToStoreMode === 'add_new' &&
                      addNewSubMode === 'create_repo' &&
                      !newRepoName.trim()) ||
                    (whereToStoreMode === 'add_new' &&
                      addNewSubMode === 'existing_github' &&
                      (isReposLoading || !selectedRepoFullName))
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: accentColor,
                    color: ctaTextColor,
                  }}
                >
                  {isRelinking ? <Loader2 size={13} className="animate-spin" /> : <Link2 size={13} />}
                  <span>
                    {isRelinking
                      ? 'Saving...'
                      : whereToStoreMode === 'add_new' && addNewSubMode === 'create_repo'
                      ? 'Create & Link Repository'
                      : 'Use Selected Repository'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
