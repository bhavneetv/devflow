import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { GitBranch, Lock, Settings } from 'lucide-react';
import type { GitFeatureKey } from '../../types/git';
import { useProjectGitAvailability } from '../../hooks/useProjectGitAvailability';
import { useAccentTheme } from '../../services/accentTheme.service';
import { GitOverview } from './GitOverview';
import { GitRepositoryList } from './GitRepositoryList';
import { GitIssuesView } from './GitIssuesView';
import { GitMergeRequestsView } from './GitMergeRequestsView';
import { GitCommitsView } from './GitCommitsView';
import { GitCodeBrowserView } from './GitCodeBrowserView';

export interface GitFeatureRendererProps {
  featureKey: GitFeatureKey | string;
  projectId: number;
  configuredCards?: string[];
  initialFilter?: Record<string, any>;
  onNavigateToFeature?: (featureKey: string, initialFilter?: Record<string, any>) => void;
}

/**
 * Universal Git Feature Renderer
 * Dispatches to the single shared implementation for each Git feature.
 * Guarantees zero code or business logic duplication between built-in pages
 * and custom composite submodules.
 */
export const GitFeatureRenderer: React.FC<GitFeatureRendererProps> = ({
  featureKey,
  projectId,
  configuredCards,
  initialFilter,
  onNavigateToFeature,
}) => {
  const navigate = useNavigate();
  const { organizationSlug } = useParams<{ organizationSlug?: string }>();
  const { accentColor, contrastTextColor } = useAccentTheme();
  const { loading, hasLinkedRepo, hasGitLogin } = useProjectGitAvailability(projectId);

  if (!loading && !hasLinkedRepo) {
    const settingsPath = organizationSlug
      ? `/organizations/${organizationSlug}/projects/${projectId}/settings`
      : `/projects/${projectId}/settings`;

    return (
      <div className="p-6 sm:p-10 max-w-2xl mx-auto">
        <div className="rounded-2xl border border-[#27272A] bg-[#111216] p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-[#27272A] flex items-center justify-center mx-auto text-zinc-400">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-semibold text-white">Git Module Disabled</h3>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-md mx-auto">
              {hasGitLogin
                ? 'This project is not linked with any Git repository yet. Link a repository in Project Settings to enable Git modules, PRs, commits, and source browsing.'
                : 'No Git account or repository is linked to this project. Connect GitHub/GitLab and link a repository in Project Settings to enable Git modules.'}
            </p>
          </div>
          <div className="pt-1 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => navigate(settingsPath)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm hover:brightness-110 transition-all cursor-pointer"
              style={{ backgroundColor: accentColor, color: contrastTextColor }}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Link Git Repository</span>
              <Settings className="w-3.5 h-3.5 opacity-80" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  switch (featureKey) {
    case 'git.overview':
      return (
        <GitOverview
          projectId={projectId}
          configuredCards={configuredCards}
          onNavigateToFeature={onNavigateToFeature}
        />
      );
    case 'git.repositories':
      return <GitRepositoryList projectId={projectId} />;
    case 'git.issues':
      return <GitIssuesView projectId={projectId} initialFilter={initialFilter} />;
    case 'git.merge_requests':
      return <GitMergeRequestsView projectId={projectId} initialFilter={initialFilter} />;
    case 'git.commits':
      return <GitCommitsView projectId={projectId} />;
    case 'git.code':
      return <GitCodeBrowserView projectId={projectId} />;
    default:
      return (
        <div className="p-8 text-center text-xs text-zinc-500">
          Unrecognized Git Feature Key: <code>{featureKey}</code>
        </div>
      );
  }
};
