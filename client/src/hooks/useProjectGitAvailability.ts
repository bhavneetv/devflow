import { useCallback, useEffect, useState } from 'react';
import { gitService } from '../services/git.service';
import type {
  GitProviderConnectionItem,
  GitRepositoryConnectionItem,
} from '../types/git';
import type { ProjectSubmodule } from '../types/module';

export const GIT_BUILT_IN_KEYS = new Set<string>([
  'git-overview',
  'repositories',
  'pulls',
  'git-commits',
  'git-code',
  'issues',
]);

export const STORAGE_BUILT_IN_KEYS = new Set<string>([
  'documents.knowledge_base',
  'docs',
]);

export function isGitSubmodule(sub: Pick<ProjectSubmodule, 'type' | 'builtInKey'>): boolean {
  return sub.type === 'built_in' && Boolean(sub.builtInKey && GIT_BUILT_IN_KEYS.has(sub.builtInKey));
}

export function isStorageSubmodule(sub: Pick<ProjectSubmodule, 'type' | 'builtInKey'>): boolean {
  return sub.type === 'built_in' && Boolean(sub.builtInKey && STORAGE_BUILT_IN_KEYS.has(sub.builtInKey));
}

export interface ProjectGitAvailability {
  loading: boolean;
  hasGitLogin: boolean;
  hasLinkedRepo: boolean;
  connections: GitProviderConnectionItem[];
  repositories: GitRepositoryConnectionItem[];
  refresh: () => Promise<void>;
}

interface CacheEntry {
  connections: GitProviderConnectionItem[];
  repositories: GitRepositoryConnectionItem[];
  fetchedAt: number;
}

const availabilityCache = new Map<number, CacheEntry>();
const CACHE_TTL_MS = 15_000;

export function notifyProjectGitUpdated() {
  availabilityCache.clear();
  window.dispatchEvent(new CustomEvent('devflow:git-updated'));
}

export function useProjectGitAvailability(projectId?: number | null): ProjectGitAvailability {
  const [loading, setLoading] = useState<boolean>(Boolean(projectId));
  const [connections, setConnections] = useState<GitProviderConnectionItem[]>(() =>
    projectId ? availabilityCache.get(projectId)?.connections ?? [] : []
  );
  const [repositories, setRepositories] = useState<GitRepositoryConnectionItem[]>(() =>
    projectId ? availabilityCache.get(projectId)?.repositories ?? [] : []
  );

  const load = useCallback(
    async (force = false) => {
      if (!projectId) {
        setConnections([]);
        setRepositories([]);
        setLoading(false);
        return;
      }

      const cached = availabilityCache.get(projectId);
      if (!force && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
        setConnections(cached.connections);
        setRepositories(cached.repositories);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const [connRes, repoRes] = await Promise.all([
          gitService.getConnections(projectId),
          gitService.getRepositories(projectId),
        ]);
        const nextConns = connRes.success && Array.isArray(connRes.data) ? connRes.data : [];
        const nextRepos = repoRes.success && Array.isArray(repoRes.data) ? repoRes.data : [];

        availabilityCache.set(projectId, {
          connections: nextConns,
          repositories: nextRepos,
          fetchedAt: Date.now(),
        });
        setConnections(nextConns);
        setRepositories(nextRepos);
      } catch {
        // Keep safe defaults on network failure
      } finally {
        setLoading(false);
      }
    },
    [projectId]
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    const handler = () => {
      void load(true);
    };
    window.addEventListener('devflow:git-updated', handler);
    return () => window.removeEventListener('devflow:git-updated', handler);
  }, [load]);

  const hasGitLogin =
    connections.some((c) => c.status === 'active') || connections.length > 0;
  const hasLinkedRepo = repositories.length > 0;

  return {
    loading,
    hasGitLogin,
    hasLinkedRepo,
    connections,
    repositories,
    refresh: () => load(true),
  };
}
