import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Boxes,
  ArrowLeft,
  Settings,
  FolderTree,
  Sparkles,
  Info,
  CircleDot,
  FolderKanban,
} from 'lucide-react';
import { TerminalModuleLoader } from '../../components/common/TerminalModuleLoader';
import { useAccentTheme } from '../../services/accentTheme.service';
import { useNavigation } from '../../context/NavigationContext';
import { projectModuleService } from '../../services/projectModule.service';
import { resolveModuleIcon } from '../../components/project/ModuleIconPicker';
import { ProjectModule, ProjectSubmodule } from '../../types/module';
import { CompositeFeatureRenderer } from '../../components/git/CompositeFeatureRenderer';
import { GitMergeRequestsView } from '../../components/git/GitMergeRequestsView';
import { GitCommitsView } from '../../components/git/GitCommitsView';
import { GitCodeBrowserView } from '../../components/git/GitCodeBrowserView';
import { GitRepositoryList } from '../../components/git/GitRepositoryList';
import { GitOverview } from '../../components/git/GitOverview';
import { GitIssuesView } from '../../components/git/GitIssuesView';
import { WhiteboardView } from './WhiteboardView';
import { DocumentsKnowledgeBaseModule } from '../../components/documents/DocumentsKnowledgeBaseModule';
import { DevelopmentManagementModule } from '../../components/development/DevelopmentManagementModule';
import { TestingOverviewView } from './testing/TestingOverviewView';
import { TestCasesView } from './testing/TestCasesView';
import { TestSuitesView } from './testing/TestSuitesView';
import { TestPlansView } from './testing/TestPlansView';
import { TestRunsView } from './testing/TestRunsView';
import { DefectsView } from './testing/DefectsView';
import { TestReportsView } from './testing/TestReportsView';
import { TestingSettingsView } from './testing/TestingSettingsView';
import { ReleasesView } from './releaseOps/ReleasesView';
import { DeploymentLogsView } from './releaseOps/DeploymentLogsView';
import { ChangelogView } from './releaseOps/ChangelogView';
import { CustomModuleWorkspace } from '../../components/customModule/entries/CustomModuleWorkspace';

export const SubmodulePlaceholderView: React.FC = () => {
  const { id, submoduleId, moduleId } = useParams<{ id: string; submoduleId?: string; moduleId?: string }>();
  const projectId = id ? parseInt(id, 10) : 1;
  const subId = submoduleId ? parseInt(submoduleId, 10) : 0;
  const modId = moduleId ? parseInt(moduleId, 10) : 0;

  const { accentColor, contrastTextColor } = useAccentTheme();
  const { exitProjectMode, activeProject, projectModules } = useNavigation();
  const navigate = useNavigate();
  const location = useLocation();
  const navState = location.state as { targetName?: string; targetModuleName?: string } | null;

  const [loading, setLoading] = useState(true);
  const [module, setModule] = useState<ProjectModule | null>(null);
  const [submodule, setSubmodule] = useState<ProjectSubmodule | null>(null);

  useEffect(() => {
    let isMounted = true;
    setModule(null);
    setSubmodule(null);
    const fetchSubmoduleData = async () => {
      try {
        setLoading(true);
        const res = await projectModuleService.getModules(projectId);
        if (isMounted && res.success && res.data) {
          for (const m of res.data) {
            if (modId && m.id === modId) {
              setModule(m);
              break;
            }
            const found = m.submodules?.find((s) => s.id === subId);
            if (found) {
              setModule(m);
              setSubmodule(found);
              break;
            }
          }
        }
      } catch (err) {
        console.error('Failed to load submodule placeholder info:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchSubmoduleData();
    return () => {
      isMounted = false;
    };
  }, [projectId, subId, modId]);

  const isIndependent = !!module && !submodule;
  const SubIcon = resolveModuleIcon(submodule?.icon || module?.icon, isIndependent ? FolderKanban : CircleDot);
  const ModIcon = resolveModuleIcon(module?.icon, FolderKanban);

  const effectiveSubmoduleId = useMemo(() => {
    if (!submodule?.config) return submodule?.id ?? 0;
    try {
      const cfg = JSON.parse(submodule.config);
      if (cfg.copyMode === 'clone' && cfg.targetSubmoduleId) {
        return cfg.targetSubmoduleId;
      }
    } catch {}
    return submodule?.id ?? 0;
  }, [submodule]);

  // Synchronize browser page title dynamically with submodule name
  useEffect(() => {
    if (submodule?.name && activeProject?.title) {
      document.title = `${submodule.name} · ${activeProject.title} · DevFlow`;
    } else if (module?.name && activeProject?.title) {
      document.title = `${module.name} · ${activeProject.title} · DevFlow`;
    }
  }, [submodule?.name, module?.name, activeProject?.title]);

  const loadingTargetName = useMemo(() => {
    if (submodule?.name) return submodule.name;
    if (module?.name) return module.name;
    if (navState?.targetName) return navState.targetName;
    for (const m of projectModules || []) {
      if (m.projectId && m.projectId !== projectId) continue;
      if (modId && m.id === modId) return m.name;
      const found = m.submodules?.find((s) => s.id === subId);
      if (found) return found.name;
    }
    return projectModuleService.getCachedTargetName(projectId, modId, subId);
  }, [submodule?.name, module?.name, navState?.targetName, projectModules, projectId, modId, subId]);

  if (loading) {
    return <TerminalModuleLoader name={loadingTargetName} accentColor={accentColor} />;
  }

  if (submodule && submodule.type === 'composite') {
    return <CompositeFeatureRenderer projectId={projectId} submodule={submodule} />;
  }

  if (submodule && submodule.builtInKey) {
    const key = submodule.builtInKey;
    let content = null;
    if (key === 'pulls' || key === 'git-pulls') {
      content = <GitMergeRequestsView projectId={projectId} />;
    } else if (key === 'git-commits' || key === 'commits') {
      content = <GitCommitsView projectId={projectId} />;
    } else if (key === 'git-code' || key === 'code') {
      content = <GitCodeBrowserView projectId={projectId} />;
    } else if (key === 'repositories') {
      content = <GitRepositoryList projectId={projectId} />;
    } else if (key === 'git-overview') {
      content = <GitOverview projectId={projectId} />;
    } else if (key === 'issues') {
      content = <GitIssuesView projectId={projectId} />;
    } else if (key === 'whiteboard') {
      return (
        <WhiteboardView
          submoduleId={effectiveSubmoduleId}
          submoduleName={submodule.name}
        />
      );
    } else if (key === 'docs' || key === 'documents' || key === 'documents.knowledge_base') {
      return (
        <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-6">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Link to={`/projects/${projectId}`} className="hover:text-white transition-colors">
              {activeProject?.title || 'Project'}
            </Link>
            <span>/</span>
            <span className="text-white font-medium">{submodule.name}</span>
          </div>
          <DocumentsKnowledgeBaseModule
            projectId={projectId}
            submoduleId={effectiveSubmoduleId}
            submoduleName={submodule.name}
          />
        </div>
      );
    } else if (key === 'testing-overview') {
      return <TestingOverviewView projectId={projectId} submoduleId={effectiveSubmoduleId} title={submodule.name} />;
    } else if (key === 'test-cases') {
      return <TestCasesView projectId={projectId} submoduleId={effectiveSubmoduleId} title={submodule.name} />;
    } else if (key === 'test-suites') {
      return <TestSuitesView projectId={projectId} submoduleId={effectiveSubmoduleId} title={submodule.name} />;
    } else if (key === 'test-plans') {
      return <TestPlansView projectId={projectId} submoduleId={effectiveSubmoduleId} title={submodule.name} />;
    } else if (key === 'test-runs') {
      return <TestRunsView projectId={projectId} submoduleId={effectiveSubmoduleId} title={submodule.name} />;
    } else if (key === 'defects') {
      return <DefectsView projectId={projectId} submoduleId={effectiveSubmoduleId} title={submodule.name} />;
    } else if (key === 'test-reports') {
      return <TestReportsView projectId={projectId} submoduleId={effectiveSubmoduleId} title={submodule.name} />;
    } else if (key === 'testing-settings') {
      return <TestingSettingsView projectId={projectId} submoduleId={effectiveSubmoduleId} title={submodule.name} />;
    } else if (key === 'releases') {
      return <ReleasesView projectId={projectId} submoduleId={effectiveSubmoduleId} title={submodule.name} />;
    } else if (key === 'deployment-log') {
      return <DeploymentLogsView projectId={projectId} submoduleId={effectiveSubmoduleId} title={submodule.name} />;
    } else if (key === 'changelog') {
      return <ChangelogView projectId={projectId} submoduleId={effectiveSubmoduleId} title={submodule.name} />;
    } else if (key === 'development' || key === 'development.management') {
      return (
        <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-6">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Link to={`/projects/${projectId}`} className="hover:text-white transition-colors">
              {activeProject?.title || 'Project'}
            </Link>
            <span>/</span>
            <span className="text-white font-medium">{submodule.name}</span>
          </div>
          <DevelopmentManagementModule
            projectId={projectId}
            submoduleName={submodule.name}
          />
        </div>
      );
    }

    if (content) {
      return (
        <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-6">
          {key !== 'git-overview' && (
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Link to={`/projects/${projectId}`} className="hover:text-white transition-colors">
                {activeProject?.title || 'Project'}
              </Link>
              <span>/</span>
              <span className="text-white font-medium">{submodule.name}</span>
            </div>
          )}
          {content}
        </div>
      );
    }
  }

  if (submodule && submodule.type === 'custom' && !submodule.builtInKey) {
    return (
      <CustomModuleWorkspace
        projectId={projectId}
        submodule={submodule}
        parentModule={module}
      />
    );
  }

  const displayName = isIndependent ? module?.name : submodule?.name;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Top Banner Navigation */}
      <div className="flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-zinc-400">
          <Link to={`/projects/${projectId}`} className="hover:text-white transition-colors">
            {activeProject?.title || 'Project'}
          </Link>
          <span>/</span>
          {module && !isIndependent && (
            <>
              <span className="flex items-center gap-1 text-zinc-300">
                <ModIcon size={12} style={{ color: accentColor }} />
                <span>{module.name}</span>
              </span>
              <span>/</span>
            </>
          )}
          <span className="text-white font-medium">{displayName || 'Feature'}</span>
        </div>

        <Link
          to={`/projects/${projectId}/settings/sidebar`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white bg-zinc-800/80 hover:bg-zinc-700 border border-zinc-700 transition-colors shadow-sm cursor-pointer"
        >
          <Settings size={12} className="text-zinc-400" />
          <span>Sidebar Settings</span>
        </Link>
      </div>

      {/* Main Structural Placeholder Card */}
      <div className="p-8 sm:p-12 rounded-2xl border border-[#27272A] bg-[#0E0F14] text-center flex flex-col items-center justify-center space-y-5 shadow-sm">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg border border-white/10"
          style={{ backgroundColor: `${accentColor}25` }}
        >
          <SubIcon size={30} style={{ color: accentColor }} />
        </div>

        <div className="space-y-2 max-w-md">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold tracking-wider uppercase bg-indigo-500/10 text-indigo-400 border border-indigo-500/25">
            {isIndependent ? 'Independent Module • Direct Link' : 'Custom Submodule • Structural Placeholder'}
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            {displayName || 'Feature Placeholder'}
          </h1>
          <p className="text-xs text-zinc-400 leading-relaxed">
            {isIndependent ? (
              <>
                This module <strong className="text-zinc-200">"{module?.name}"</strong> acts as an independent standalone navigation page in your project workspace.
              </>
            ) : (
              <>
                This submodule is currently a structural placeholder in your project workspace under module{' '}
                <strong className="text-zinc-200">"{module?.name || 'Custom Module'}"</strong>.
              </>
            )}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-zinc-800/80 bg-[#121319] max-w-lg text-left text-xs text-zinc-400 space-y-2">
          <div className="flex items-center gap-2 text-zinc-300 font-medium">
            <Info size={14} style={{ color: accentColor }} />
            <span>Project Navigation Info</span>
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-400">
            You can customize, reorder, or rename this submodule anytime, or adjust its sidebar visibility
            directly from the <strong className="text-zinc-300">Project Structure</strong> settings page.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 pt-2">
          <Link
            to={`/projects/${projectId}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 transition-colors shadow-sm"
          >
            <ArrowLeft size={13} />
            <span>Return to Project Overview</span>
          </Link>

          <Link
            to={`/projects/${projectId}/settings/structure`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold shadow-sm transition-all"
            style={{ backgroundColor: accentColor, color: contrastTextColor }}
          >
            <FolderTree size={13} />
            <span>Manage Project Structure</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

