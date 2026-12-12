export type CustomInputFieldType =
  | 'short_text'
  | 'long_text'
  | 'rich_text'
  | 'email'
  | 'url'
  | 'phone'
  | 'number'
  | 'currency'
  | 'percentage'
  | 'rating'
  | 'date'
  | 'datetime'
  | 'date_range'
  | 'duration'
  | 'dropdown'
  | 'multi_select'
  | 'radio'
  | 'checkbox'
  | 'checklist'
  | 'user_picker'
  | 'file_upload'
  | 'image'
  | 'module_link'
  | 'table_repeater'
  | 'code_block'
  | 'toggle_switch'
  | 'color_picker'
  | 'slider'
  | 'tags'
  | 'time'
  | 'secret'
  | 'auto_id'
  | 'created_by'
  | 'created_at'
  | 'updated_at';

export type CustomLayoutElementType = 'section_heading' | 'divider' | 'info_text';

export type CustomFieldType = CustomInputFieldType | CustomLayoutElementType;

export type OptionSourceKind =
  | 'custom'
  | 'project_status'
  | 'project_priority'
  | 'git_merge'
  | 'git_commit'
  | 'git_branch'
  | 'submodule_items';

export interface CustomStaticOption {
  id: string;
  label: string;
  color?: string;
  position: number;
}

export interface OptionSourceConfig {
  kind: OptionSourceKind;
  customOptions?: CustomStaticOption[];
  targetSubmoduleId?: number | null;
  targetRepoId?: number | null;
}

export interface RepeaterColumnSchema {
  key: string;
  label: string;
  type: 'short_text' | 'number' | 'currency' | 'date' | 'dropdown' | 'checkbox';
  width?: string;
  required?: boolean;
  options?: CustomStaticOption[];
}

export interface CustomFieldConfig {
  placeholder?: string;
  helpText?: string;
  defaultValue?: unknown;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
  currencyCode?: string;
  ratingMax?: number;
  durationUnit?: 'minutes' | 'hours' | 'days';
  codeLanguage?: string;
  unitLabel?: string;
  allowMultipleUsers?: boolean;
  maxFiles?: number;
  maxFileSizeMb?: number;
  optionSource?: OptionSourceConfig;
  moduleLink?: {
    targetSubmoduleId: number | null;
    allowMultiple: boolean;
  };
  repeaterColumns?: RepeaterColumnSchema[];
  infoTone?: 'neutral' | 'info' | 'warning' | 'success';
  content?: string;
}

export interface CustomFieldSchema {
  id: string;
  key: string;
  label: string;
  type: CustomFieldType;
  position: number;
  width?: 'full' | 'half';
  isHidden?: boolean;
  isTitleField?: boolean;
  config: CustomFieldConfig;
}

export type SummaryCalculationType =
  | 'total_count'
  | 'field_equals_count'
  | 'number_sum'
  | 'number_avg'
  | 'number_min'
  | 'number_max'
  | 'recent_days_count'
  | 'overdue_count'
  | 'condition_percentage'
  | 'select_breakdown';

export interface SummaryCardFilterRule {
  fieldKey: string;
  operator: 'eq' | 'neq' | 'contains' | 'gt' | 'lt' | 'in' | 'not_empty' | 'overdue' | 'last_days';
  value?: unknown;
}

export interface CustomSummaryCard {
  id: string;
  title: string;
  icon: string;
  color: string;
  position: number;
  calculation: SummaryCalculationType;
  targetFieldKey?: string | null;
  compareValue?: unknown;
  daysWindow?: 7 | 30;
  clickFilter?: SummaryCardFilterRule | null;
}

export interface CustomModuleViewConfig {
  visibleColumns?: string[];
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  groupBy?: string;
}

export interface CustomModuleDefinitionDTO {
  id: number;
  projectId: number;
  submoduleId: number;
  entryPrefix: string;
  nextSequence: number;
  fields: CustomFieldSchema[];
  summaryCards: CustomSummaryCard[];
  viewConfig: CustomModuleViewConfig;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSubmoduleLite {
  id: number;
  name: string;
  moduleId: number;
  moduleName: string;
  type: string;
  builtInKey?: string | null;
  icon?: string | null;
  color?: string | null;
}

export interface ProjectRepoLite {
  id: number;
  name: string;
  fullName: string;
  defaultBranch?: string | null;
}

export interface ProjectUserLite {
  id: number;
  name: string;
  email: string;
  avatarUrl?: string | null;
  avatarColor?: string | null;
  roleLabel: string;
}

export interface CustomModuleEntryDTO {
  id: number;
  projectId: number;
  submoduleId: number;
  definitionId: number;
  entryKey: string;
  sequenceNumber: number;
  title?: string | null;
  data: Record<string, unknown>;
  isArchived: boolean;
  archivedAt?: string | null;
  createdBy?: {
    id: number;
    name: string;
    email: string;
    avatarUrl?: string | null;
    avatarColor?: string | null;
  } | null;
  updatedBy?: {
    id: number;
    name: string;
    email: string;
    avatarUrl?: string | null;
    avatarColor?: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResolvedOptionItem {
  value: string;
  label: string;
  sublabel?: string;
  color?: string;
  icon?: string;
  status?: 'active' | 'archived' | 'deleted';
  targetPath?: string | null;
}

export interface ResolvedReferenceMeta {
  value: string;
  label: string;
  sublabel?: string;
  color?: string;
  icon?: string;
  targetPath?: string | null;
  status: 'active' | 'archived' | 'deleted';
}

export interface SummaryBreakdownSlice {
  value: string;
  label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface SummaryCardResult {
  cardId: string;
  title: string;
  icon: string;
  color: string;
  calculation: SummaryCalculationType;
  value: number | string;
  formattedValue: string;
  subtext?: string;
  breakdown?: SummaryBreakdownSlice[];
  clickFilter?: SummaryCardFilterRule | null;
}

export interface UploadedAttachmentRef {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  isImage: boolean;
  uploadedAt: string;
}

export interface ChecklistItemValue {
  id: string;
  label: string;
  checked: boolean;
}

export interface DateRangeValue {
  start?: string;
  end?: string;
}

export interface CurrencyValue {
  amount: number | string;
  currency?: string;
}

export const LAYOUT_FIELD_TYPES = new Set<CustomFieldType>([
  'section_heading',
  'divider',
  'info_text',
]);

export const AUTO_READONLY_FIELD_TYPES = new Set<CustomFieldType>([
  'auto_id',
  'created_by',
  'created_at',
  'updated_at',
]);

export interface CustomModuleTemplateItem {
  definitionId: number;
  submoduleId: number;
  submoduleName: string;
  submoduleIcon?: string | null;
  moduleId: number;
  moduleName: string;
  projectId: number;
  projectTitle: string;
  scope: 'current_project' | 'organization' | 'other_project';
  entryPrefix: string;
  fields: CustomFieldSchema[];
  summaryCards: CustomSummaryCard[];
  entryCount: number;
  compatible: boolean;
  incompatibleReason: string | null;
  linkedDependencies: Array<{
    fieldKey: string;
    fieldLabel: string;
    targetSubmoduleId: number;
    targetSubmoduleName: string;
    targetSubmoduleType: string;
    targetBuiltInKey?: string | null;
  }>;
}

export const OPTION_CHOICE_FIELD_TYPES = new Set<CustomFieldType>([
  'dropdown',
  'multi_select',
  'radio',
  'checklist',
]);
