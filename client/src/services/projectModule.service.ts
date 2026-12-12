import { apiUrl } from '../config/api';
import { authService } from './auth.service';
import type {
  ProjectModule,
  ProjectSubmodule,
  CreateModuleInput,
  UpdateModuleInput,
  CreateSubmoduleInput,
  UpdateSubmoduleInput,
} from '../types/module';

function getAuthHeaders(): Record<string, string> {
  const token = authService.getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const modulesMemoryCache = new Map<number, ProjectModule[]>();

function cacheModulesForProject(projectId: number, modules: ProjectModule[]): void {
  modulesMemoryCache.set(projectId, modules);
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(`devflow_project_modules_${projectId}`, JSON.stringify(modules));
  } catch {
    // ignore storage quota errors
  }
}

function readCachedModulesForProject(projectId: number): ProjectModule[] {
  const mem = modulesMemoryCache.get(projectId);
  if (mem) return mem;
  if (typeof window === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(`devflow_project_modules_${projectId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      modulesMemoryCache.set(projectId, parsed);
      return parsed;
    }
  } catch {
    // ignore parse errors
  }
  return [];
}

export const projectModuleService = {
  // ─── Modules ─────────────────────────────────────────────────────────────

  getCachedTargetName(projectId: number, moduleId?: number, submoduleId?: number): string {
    const modules = readCachedModulesForProject(projectId);
    for (const m of modules) {
      if (moduleId && m.id === moduleId) return m.name;
      if (submoduleId) {
        const sub = m.submodules?.find((s) => s.id === submoduleId);
        if (sub?.name) return sub.name;
      }
    }
    return '';
  },

  async getModules(projectId: number): Promise<{ success: boolean; data?: ProjectModule[]; error?: string }> {
    try {
      const res = await fetch(apiUrl(`/projects/${projectId}/modules`), {
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        cacheModulesForProject(projectId, json.data);
      }
      return json;
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to fetch project modules' };
    }
  },

  async createModule(
    projectId: number,
    data: CreateModuleInput
  ): Promise<{ success: boolean; data?: ProjectModule; error?: string }> {
    try {
      const res = await fetch(apiUrl(`/projects/${projectId}/modules`), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to create module' };
    }
  },

  async updateModule(
    projectId: number,
    moduleId: number,
    data: UpdateModuleInput
  ): Promise<{ success: boolean; data?: ProjectModule; error?: string }> {
    try {
      const res = await fetch(apiUrl(`/projects/${projectId}/modules/${moduleId}`), {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to update module' };
    }
  },

  async deleteModule(
    projectId: number,
    moduleId: number,
    options?: { targetModuleId?: number; cascade?: boolean }
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      let query = '';
      if (options?.targetModuleId) {
        query = `?targetModuleId=${options.targetModuleId}`;
      } else if (options?.cascade) {
        query = `?cascade=true`;
      }
      const res = await fetch(apiUrl(`/projects/${projectId}/modules/${moduleId}${query}`), {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to delete module' };
    }
  },

  async reorderModules(
    projectId: number,
    moduleIds: number[]
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(apiUrl(`/projects/${projectId}/modules/reorder`), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ moduleIds }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to reorder modules' };
    }
  },

  // ─── Submodules ──────────────────────────────────────────────────────────

  async createSubmodule(
    projectId: number,
    moduleId: number,
    data: CreateSubmoduleInput
  ): Promise<{ success: boolean; data?: ProjectSubmodule; error?: string }> {
    try {
      const res = await fetch(apiUrl(`/projects/${projectId}/modules/${moduleId}/submodules`), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to create submodule' };
    }
  },

  async updateSubmodule(
    projectId: number,
    submoduleId: number,
    data: UpdateSubmoduleInput
  ): Promise<{ success: boolean; data?: ProjectSubmodule; error?: string }> {
    try {
      const res = await fetch(apiUrl(`/projects/${projectId}/submodules/${submoduleId}`), {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to update submodule' };
    }
  },

  async moveSubmodule(
    projectId: number,
    submoduleId: number,
    targetModuleId: number
  ): Promise<{ success: boolean; data?: ProjectSubmodule; error?: string }> {
    try {
      const res = await fetch(apiUrl(`/projects/${projectId}/submodules/${submoduleId}/move`), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ targetModuleId }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to move submodule' };
    }
  },

  async reorderSubmodules(
    projectId: number,
    moduleId: number,
    submoduleIds: number[]
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(apiUrl(`/projects/${projectId}/modules/${moduleId}/submodules/reorder`), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ submoduleIds }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to reorder submodules' };
    }
  },

  async deleteSubmodule(
    projectId: number,
    submoduleId: number
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(apiUrl(`/projects/${projectId}/submodules/${submoduleId}`), {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to delete submodule' };
    }
  },

  async ensureTestingQaModules(
    projectId: number
  ): Promise<{ success: boolean; data?: ProjectModule[]; error?: string }> {
    try {
      const res = await fetch(apiUrl(`/projects/${projectId}/modules/ensure-testing`), {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to provision Testing & QA modules' };
    }
  },

  async duplicateSubmodule(
    projectId: number,
    submoduleId: number,
    payload?: { name?: string; targetModuleId?: number; copyMode?: 'independent' | 'clone'; includeData?: boolean }
  ): Promise<{ success: boolean; data?: any; error?: string }> {
    try {
      const res = await fetch(apiUrl(`/projects/${projectId}/submodules/${submoduleId}/duplicate`), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload || {}),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to duplicate submodule' };
    }
  },

  async duplicateModule(
    projectId: number,
    moduleId: number,
    payload?: { name?: string; copyMode?: 'independent' | 'clone'; includeData?: boolean }
  ): Promise<{ success: boolean; data?: any; error?: string }> {
    try {
      const res = await fetch(apiUrl(`/projects/${projectId}/modules/${moduleId}/duplicate`), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload || {}),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to duplicate module' };
    }
  },
};

