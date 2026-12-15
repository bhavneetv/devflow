import { apiUrl } from '../config/api';
import { authService } from './auth.service';
import type {
  CustomFieldSchema,
  CustomModuleDefinitionDTO,
  CustomModuleEntryDTO,
  CustomModuleTemplateItem,
  CustomModuleViewConfig,
  CustomSummaryCard,
  OptionSourceKind,
  ProjectRepoLite,
  ProjectSubmoduleLite,
  ProjectUserLite,
  ResolvedOptionItem,
  ResolvedReferenceMeta,
  SummaryCardFilterRule,
  SummaryCardResult,
  UploadedAttachmentRef,
} from '../types/customModule';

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
): Promise<{ success: boolean; data?: T; error?: string; fieldErrors?: Record<string, string> }> {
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

export interface DefinitionBootstrapResponse {
  definition: CustomModuleDefinitionDTO;
  submodule: {
    id: number;
    name: string;
    moduleId: number;
    moduleName?: string;
    type: string;
  };
  projectSubmodules: ProjectSubmoduleLite[];
  projectRepos: ProjectRepoLite[];
  projectUsers: ProjectUserLite[];
}

export interface EntryListResponse {
  items: CustomModuleEntryDTO[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  resolvedRefs: Record<string, Record<string, ResolvedReferenceMeta>>;
}

export interface OptionSourceResponse {
  items: ResolvedOptionItem[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
  sourceKind: OptionSourceKind;
  error?: string;
}

export const customModuleService = {
  getLibrary(projectId: number) {
    return apiFetch<CustomModuleTemplateItem[]>(
      `/projects/${projectId}/custom-modules/library`
    );
  },

  importTemplate(projectId: number, submoduleId: number, sourceSubmoduleId: number) {
    return apiFetch<CustomModuleDefinitionDTO>(
      `/projects/${projectId}/custom-modules/${submoduleId}/import-template`,
      {
        method: 'POST',
        body: JSON.stringify({ sourceSubmoduleId }),
      }
    );
  },

  getProjectMeta(projectId: number) {
    return apiFetch<{
      projectSubmodules: ProjectSubmoduleLite[];
      projectRepos: ProjectRepoLite[];
      projectUsers: ProjectUserLite[];
    }>(`/projects/${projectId}/custom-modules/meta`);
  },

  getDefinition(projectId: number, submoduleId: number) {
    return apiFetch<DefinitionBootstrapResponse>(
      `/projects/${projectId}/custom-modules/${submoduleId}/definition`
    );
  },

  saveDefinition(
    projectId: number,
    submoduleId: number,
    payload: {
      entryPrefix?: string;
      fields?: CustomFieldSchema[];
      summaryCards?: CustomSummaryCard[];
      viewConfig?: CustomModuleViewConfig;
    }
  ) {
    return apiFetch<CustomModuleDefinitionDTO>(
      `/projects/${projectId}/custom-modules/${submoduleId}/definition`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );
  },

  updateSummaryCards(projectId: number, submoduleId: number, summaryCards: CustomSummaryCard[]) {
    return apiFetch<{ summaryCards: CustomSummaryCard[]; results: SummaryCardResult[] }>(
      `/projects/${projectId}/custom-modules/${submoduleId}/summary-cards`,
      {
        method: 'PUT',
        body: JSON.stringify({ summaryCards }),
      }
    );
  },

  getSummary(projectId: number, submoduleId: number) {
    return apiFetch<{ cards: CustomSummaryCard[]; results: SummaryCardResult[] }>(
      `/projects/${projectId}/custom-modules/${submoduleId}/summary`
    );
  },

  listEntries(
    projectId: number,
    submoduleId: number,
    params?: {
      search?: string;
      includeArchived?: boolean;
      sortBy?: string;
      sortDir?: 'asc' | 'desc';
      page?: number;
      limit?: number;
      filters?: SummaryCardFilterRule[];
    }
  ) {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.includeArchived) qs.set('includeArchived', 'true');
    if (params?.sortBy) qs.set('sortBy', params.sortBy);
    if (params?.sortDir) qs.set('sortDir', params.sortDir);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.filters && params.filters.length > 0) {
      qs.set('filters', JSON.stringify(params.filters));
    }
    const query = qs.toString();
    return apiFetch<EntryListResponse>(
      `/projects/${projectId}/custom-modules/${submoduleId}/entries${query ? `?${query}` : ''}`
    );
  },

  getEntry(projectId: number, submoduleId: number, entryId: number) {
    return apiFetch<{
      entry: CustomModuleEntryDTO;
      resolvedRefs: Record<string, Record<string, ResolvedReferenceMeta>>;
    }>(`/projects/${projectId}/custom-modules/${submoduleId}/entries/${entryId}`);
  },

  createEntry(projectId: number, submoduleId: number, data: Record<string, unknown>) {
    return apiFetch<{
      entry: CustomModuleEntryDTO;
      resolvedRefs: Record<string, Record<string, ResolvedReferenceMeta>>;
    }>(`/projects/${projectId}/custom-modules/${submoduleId}/entries`, {
      method: 'POST',
      body: JSON.stringify({ data }),
    });
  },

  updateEntry(
    projectId: number,
    submoduleId: number,
    entryId: number,
    payload: { data?: Record<string, unknown>; isArchived?: boolean }
  ) {
    return apiFetch<{
      entry: CustomModuleEntryDTO;
      resolvedRefs: Record<string, Record<string, ResolvedReferenceMeta>>;
    }>(`/projects/${projectId}/custom-modules/${submoduleId}/entries/${entryId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteEntry(projectId: number, submoduleId: number, entryId: number) {
    return apiFetch<void>(
      `/projects/${projectId}/custom-modules/${submoduleId}/entries/${entryId}`,
      { method: 'DELETE' }
    );
  },

  fetchOptionSource(
    projectId: number,
    submoduleId: number,
    params: {
      kind: OptionSourceKind;
      targetSubmoduleId?: number | null;
      targetRepoId?: number | null;
      fieldKey?: string;
      q?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const qs = new URLSearchParams();
    qs.set('kind', params.kind);
    if (params.targetSubmoduleId) qs.set('targetSubmoduleId', String(params.targetSubmoduleId));
    if (params.targetRepoId) qs.set('targetRepoId', String(params.targetRepoId));
    if (params.fieldKey) qs.set('fieldKey', params.fieldKey);
    if (params.q) qs.set('q', params.q);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return apiFetch<OptionSourceResponse>(
      `/projects/${projectId}/custom-modules/${submoduleId}/option-sources?${qs.toString()}`
    );
  },

  resolveRefs(
    projectId: number,
    submoduleId: number,
    requests: Array<{
      fieldKey: string;
      kind: OptionSourceKind;
      targetSubmoduleId?: number | null;
      targetRepoId?: number | null;
      customOptions?: any[];
      values: string[];
    }>
  ) {
    return apiFetch<Record<string, Record<string, ResolvedReferenceMeta>>>(
      `/projects/${projectId}/custom-modules/${submoduleId}/resolve-refs`,
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      }
    );
  },

  uploadFiles(
    projectId: number,
    submoduleId: number,
    files: Array<{ name: string; mimeType: string; base64: string }>
  ) {
    return apiFetch<UploadedAttachmentRef[]>(
      `/projects/${projectId}/custom-modules/${submoduleId}/upload`,
      {
        method: 'POST',
        body: JSON.stringify({ files }),
      }
    );
  },
};
