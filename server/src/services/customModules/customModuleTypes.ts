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

export interface ResolvedReferenceMeta {
  value: string;
  label: string;
  sublabel?: string;
  color?: string;
  icon?: string;
  targetPath?: string | null;
  status: 'active' | 'archived' | 'deleted';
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

export const OPTION_CHOICE_FIELD_TYPES = new Set<CustomFieldType>([
  'dropdown',
  'multi_select',
  'radio',
  'checklist',
]);

export const ALL_CUSTOM_FIELD_TYPES = new Set<CustomFieldType>([
  'short_text',
  'long_text',
  'rich_text',
  'email',
  'url',
  'phone',
  'number',
  'currency',
  'percentage',
  'rating',
  'date',
  'datetime',
  'date_range',
  'duration',
  'dropdown',
  'multi_select',
  'radio',
  'checkbox',
  'checklist',
  'user_picker',
  'file_upload',
  'image',
  'module_link',
  'table_repeater',
  'code_block',
  'toggle_switch',
  'color_picker',
  'slider',
  'tags',
  'time',
  'secret',
  'auto_id',
  'created_by',
  'created_at',
  'updated_at',
  'section_heading',
  'divider',
  'info_text',
]);

export function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
