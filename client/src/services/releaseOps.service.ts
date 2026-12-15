import { apiUrl } from '../config/api';
import { authService } from './auth.service';
import type {
  ChangelogEntryItem,
  DeploymentLogItem,
  ProjectReleaseDetail,
  ProjectReleaseItem,
  ReleaseIncludedPr,
  ReleaseOpsMetaData,
} from '../types/releaseOps';

function authHeaders(): Record<string, string> {
  const token = authService.getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function apiFetch<T>(
  path: string,
  init?: RequestInit
): Promise<{ success: boolean; data?: T; error?: string }> {
  try {
    const res = await fetch(apiUrl(path), {
      ...init,
      headers: {
        ...authHeaders(),
        ...(init?.headers || {}),
      },
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network request failed' };
  }
}

export const releaseOpsService = {
  getMeta(projectId: number) {
    return apiFetch<{ canManage: boolean; meta: ReleaseOpsMetaData }>(
      `/projects/${projectId}/release-ops/meta`
    );
  },

  // ── Releases ───────────────────────────────────────────────────────────────
  listReleases(
    projectId: number,
    params?: {
      submoduleId?: number;
      search?: string;
      status?: string;
      releaseManagerId?: string | number;
      includeArchived?: boolean;
      sortBy?: string;
      sortDir?: 'asc' | 'desc';
    }
  ) {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v).trim() !== '' && v !== 'ALL' && v !== 'all') {
          qs.set(k, String(v));
        }
      });
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<{ canManage: boolean; items: ProjectReleaseItem[] }>(
      `/projects/${projectId}/release-ops/releases${suffix}`
    );
  },

  getReleaseDetail(projectId: number, releaseId: number) {
    return apiFetch<ProjectReleaseDetail>(`/projects/${projectId}/release-ops/releases/${releaseId}`);
  },

  createRelease(
    projectId: number,
    payload: {
      version: string;
      releaseDate?: string | null;
      status?: string;
      releaseNotes?: string | null;
      includedTaskIds?: number[];
      includedPrs?: ReleaseIncludedPr[];
      releaseManagerId?: number | null;
      projectSubmoduleId?: number | null;
    }
  ) {
    return apiFetch<ProjectReleaseDetail>(`/projects/${projectId}/release-ops/releases`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateRelease(projectId: number, releaseId: number, payload: Record<string, any>) {
    return apiFetch<ProjectReleaseDetail>(`/projects/${projectId}/release-ops/releases/${releaseId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  bulkReleases(
    projectId: number,
    payload: { ids: number[]; action: 'archive' | 'unarchive' | 'status'; status?: string }
  ) {
    return apiFetch<{ updatedCount: number }>(`/projects/${projectId}/release-ops/releases/bulk`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // ── Deployment Logs ────────────────────────────────────────────────────────
  listDeployments(
    projectId: number,
    params?: {
      submoduleId?: number;
      search?: string;
      environment?: string;
      status?: string;
      version?: string;
      deployedById?: string | number;
      includeArchived?: boolean;
      sortBy?: string;
      sortDir?: 'asc' | 'desc';
    }
  ) {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v).trim() !== '' && v !== 'ALL' && v !== 'all') {
          qs.set(k, String(v));
        }
      });
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<{ canManage: boolean; items: DeploymentLogItem[] }>(
      `/projects/${projectId}/release-ops/deployments${suffix}`
    );
  },

  getDeploymentDetail(projectId: number, deploymentId: number) {
    return apiFetch<DeploymentLogItem>(`/projects/${projectId}/release-ops/deployments/${deploymentId}`);
  },

  createDeployment(
    projectId: number,
    payload: {
      environment: string;
      version: string;
      releaseId?: number | null;
      deployedAt?: string | null;
      deployedById?: number | null;
      status?: string;
      notes?: string | null;
      rollbackLink?: string | null;
      projectSubmoduleId?: number | null;
    }
  ) {
    return apiFetch<DeploymentLogItem>(`/projects/${projectId}/release-ops/deployments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateDeployment(projectId: number, deploymentId: number, payload: Record<string, any>) {
    return apiFetch<DeploymentLogItem>(
      `/projects/${projectId}/release-ops/deployments/${deploymentId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },

  bulkDeployments(
    projectId: number,
    payload: { ids: number[]; action: 'archive' | 'unarchive' | 'status'; status?: string }
  ) {
    return apiFetch<{ updatedCount: number }>(`/projects/${projectId}/release-ops/deployments/bulk`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // ── Changelog Entries ──────────────────────────────────────────────────────
  listChangelog(
    projectId: number,
    params?: {
      submoduleId?: number;
      search?: string;
      changeType?: string;
      visibility?: string;
      version?: string;
      includeArchived?: boolean;
      sortBy?: string;
      sortDir?: 'asc' | 'desc';
    }
  ) {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v).trim() !== '' && v !== 'ALL' && v !== 'all') {
          qs.set(k, String(v));
        }
      });
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<{ canManage: boolean; items: ChangelogEntryItem[] }>(
      `/projects/${projectId}/release-ops/changelog${suffix}`
    );
  },

  getChangelogDetail(projectId: number, entryId: number) {
    return apiFetch<ChangelogEntryItem>(`/projects/${projectId}/release-ops/changelog/${entryId}`);
  },

  createChangelog(
    projectId: number,
    payload: {
      version: string;
      releaseId?: number | null;
      entryDate?: string | null;
      changeType: 'Added' | 'Fixed' | 'Changed';
      visibility?: 'Public' | 'Internal';
      description: string;
      projectSubmoduleId?: number | null;
    }
  ) {
    return apiFetch<ChangelogEntryItem>(`/projects/${projectId}/release-ops/changelog`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateChangelog(projectId: number, entryId: number, payload: Record<string, any>) {
    return apiFetch<ChangelogEntryItem>(`/projects/${projectId}/release-ops/changelog/${entryId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  bulkChangelog(
    projectId: number,
    payload: {
      ids: number[];
      action: 'archive' | 'unarchive' | 'type' | 'visibility';
      changeType?: string;
      visibility?: string;
    }
  ) {
    return apiFetch<{ updatedCount: number }>(`/projects/${projectId}/release-ops/changelog/bulk`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
