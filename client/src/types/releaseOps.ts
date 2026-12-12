export interface ReleaseOpsUserLite {
  id: number;
  name: string;
  username?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  avatarColor?: string | null;
  avatarType?: string | null;
  avatarId?: string | null;
  jobTitle?: string | null;
}

export interface ReleaseOpsTaskLite {
  id: number;
  taskKey: string;
  title: string;
  status: string;
  priority: string;
}

export interface ReleaseIncludedPr {
  id: string | number;
  number?: number | null;
  title: string;
  url?: string | null;
  repositoryName?: string | null;
  state?: string | null;
  provider?: string | null;
}

export interface ProjectReleaseItem {
  id: number;
  projectId: number;
  projectSubmoduleId?: number | null;
  releaseKey: string;
  sequenceNumber: number;
  version: string;
  releaseDate: string | null;
  status: string;
  releaseNotes?: string | null;
  includedPrs: ReleaseIncludedPr[];
  includedTasks: ReleaseOpsTaskLite[];
  releaseManagerId?: number | null;
  releaseManager?: ReleaseOpsUserLite | null;
  createdById?: number | null;
  createdBy?: ReleaseOpsUserLite | null;
  deploymentsCount: number;
  changelogCount: number;
  isArchived: boolean;
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectReleaseDetail extends ProjectReleaseItem {
  deployments?: DeploymentLogItem[];
  changelogEntries?: ChangelogEntryItem[];
}

export interface DeploymentLogItem {
  id: number;
  projectId: number;
  projectSubmoduleId?: number | null;
  deployKey: string;
  sequenceNumber: number;
  environment: string;
  version: string;
  releaseId?: number | null;
  release?: {
    id: number;
    releaseKey: string;
    version: string;
    status: string;
  } | null;
  deployedAt: string;
  deployedById?: number | null;
  deployedBy?: ReleaseOpsUserLite | null;
  status: string;
  notes?: string | null;
  rollbackLink?: string | null;
  createdById?: number | null;
  createdBy?: ReleaseOpsUserLite | null;
  isArchived: boolean;
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChangelogEntryItem {
  id: number;
  projectId: number;
  projectSubmoduleId?: number | null;
  entryKey: string;
  sequenceNumber: number;
  version: string;
  releaseId?: number | null;
  release?: {
    id: number;
    releaseKey: string;
    version: string;
    status: string;
  } | null;
  entryDate: string;
  changeType: 'Added' | 'Fixed' | 'Changed';
  visibility: 'Public' | 'Internal';
  description: string;
  createdById?: number | null;
  createdBy?: ReleaseOpsUserLite | null;
  isArchived: boolean;
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReleaseOpsMetaData {
  members: ReleaseOpsUserLite[];
  devTasks: ReleaseOpsTaskLite[];
  releases: Array<{
    id: number;
    releaseKey: string;
    version: string;
    status: string;
    releaseDate: string | null;
  }>;
  gitRepositories: Array<{
    id: number;
    name: string;
    fullName: string;
    webUrl: string;
    defaultBranch: string;
  }>;
  environments: Array<{ name: string; color: string }>;
}
