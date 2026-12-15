import React from 'react';
import {
  AlignLeft,
  Calendar,
  CalendarClock,
  CalendarRange,
  CheckSquare,
  ChevronDownCircle,
  Clock,
  Code2,
  DollarSign,
  FileText,
  FileUp,
  Globe,
  Hash,
  Heading,
  Image as ImageIcon,
  Info,
  KeyRound,
  Link2,
  ListChecks,
  ListFilter,
  Mail,
  Minus,
  Palette,
  Percent,
  Phone,
  Radio,
  SlidersHorizontal,
  Star,
  Table2,
  Tag,
  ToggleLeft,
  Type,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type {
  CustomFieldConfig,
  CustomFieldSchema,
  CustomFieldType,
  CustomModuleEntryDTO,
  ProjectRepoLite,
  ProjectSubmoduleLite,
  ProjectUserLite,
  ResolvedReferenceMeta,
} from '../../../types/customModule';
import { validateCustomFieldValue } from './fieldValidators';
import { FieldDisplayValue } from './displays/FieldDisplays';
import { FieldSettingsPanel } from './settings/FieldSettingsPanels';
import {
  EmailInput,
  LongTextInput,
  PhoneInput,
  RichTextInput,
  ShortTextInput,
  UrlInput,
} from './inputs/TextInputs';
import {
  CurrencyInput,
  DurationInput,
  NumberInput,
  PercentageInput,
  RatingInput,
} from './inputs/NumberInputs';
import { DateInput, DateRangeInput, DateTimeInput } from './inputs/DateInputs';
import {
  CheckboxFieldInput,
  ChecklistFieldInput,
  DropdownFieldInput,
  MultiSelectFieldInput,
  RadioFieldInput,
} from './inputs/ChoiceInputs';
import { AttachmentFieldInput } from './inputs/AttachmentInputs';
import {
  AutoReadonlyInput,
  ModuleLinkInput,
  UserPickerInput,
} from './inputs/RelationalInputs';
import { CodeBlockInput, TableRepeaterInput } from './inputs/AdvancedInputs';
import {
  ColorPickerInput,
  SecretInput,
  SliderInput,
  TagsInput,
  TimeInput,
  ToggleSwitchInput,
} from './inputs/ExtraInputs';
import {
  DividerElement,
  InfoTextElement,
  SectionHeadingElement,
} from './inputs/LayoutElements';

export type FieldPaletteCategory =
  | 'Text'
  | 'Numbers & Metrics'
  | 'Date & Time'
  | 'Choices'
  | 'People & Relations'
  | 'Files & Advanced'
  | 'Auto Fields'
  | 'Layout Elements';

export interface FieldRenderInputContext {
  projectId: number;
  submoduleId: number;
  field: CustomFieldSchema;
  value: unknown;
  onChange: (val: unknown) => void;
  accentColor: string;
  disabled?: boolean;
  entry?: CustomModuleEntryDTO | null;
  entryPrefix?: string;
  projectUsers: ProjectUserLite[];
  resolvedMetaMap?: Record<string, ResolvedReferenceMeta>;
}

export interface FieldRenderDisplayContext {
  field: CustomFieldSchema;
  value: unknown;
  entry?: CustomModuleEntryDTO;
  resolvedRefs?: Record<string, Record<string, ResolvedReferenceMeta>>;
  projectUsers?: ProjectUserLite[];
  accentColor: string;
  mode?: 'table' | 'detail';
  onNavigateLink?: (targetPath: string) => void;
}

export interface FieldRenderSettingsContext {
  field: CustomFieldSchema;
  onChange: (updated: CustomFieldSchema) => void;
  projectSubmodules: ProjectSubmoduleLite[];
  projectRepos: ProjectRepoLite[];
  currentSubmoduleId: number;
  accentColor: string;
}

export interface FieldRegistryDefinition {
  type: CustomFieldType;
  category: FieldPaletteCategory;
  label: string;
  description: string;
  icon: LucideIcon;
  isLayout?: boolean;
  isReadOnly?: boolean;
  defaultLabel: string;
  defaultWidth?: 'full' | 'half';
  defaultConfig: () => CustomFieldConfig;
  renderInput: (ctx: FieldRenderInputContext) => React.ReactNode;
  renderDisplay: (ctx: FieldRenderDisplayContext) => React.ReactNode;
  renderSettings: (ctx: FieldRenderSettingsContext) => React.ReactNode;
  validate: (field: CustomFieldSchema, value: unknown) => string | null;
}

const defaultSettings = (ctx: FieldRenderSettingsContext) => (
  <FieldSettingsPanel
    field={ctx.field}
    onChange={ctx.onChange}
    projectSubmodules={ctx.projectSubmodules}
    projectRepos={ctx.projectRepos}
    currentSubmoduleId={ctx.currentSubmoduleId}
    accentColor={ctx.accentColor}
  />
);

const defaultDisplay = (ctx: FieldRenderDisplayContext) => (
  <FieldDisplayValue
    field={ctx.field}
    value={ctx.value}
    entry={ctx.entry}
    resolvedRefs={ctx.resolvedRefs}
    projectUsers={ctx.projectUsers}
    accentColor={ctx.accentColor}
    mode={ctx.mode}
    onNavigateLink={ctx.onNavigateLink}
  />
);

export const FIELD_REGISTRY: Record<CustomFieldType, FieldRegistryDefinition> = {
  short_text: {
    type: 'short_text',
    category: 'Text',
    label: 'Short Text',
    description: 'Single-line text input',
    icon: Type,
    defaultLabel: 'Short Text',
    defaultWidth: 'half',
    defaultConfig: () => ({ placeholder: '' }),
    renderInput: (c) => <ShortTextInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  long_text: {
    type: 'long_text',
    category: 'Text',
    label: 'Long Text',
    description: 'Multi-line notes or descriptions',
    icon: AlignLeft,
    defaultLabel: 'Description',
    defaultWidth: 'full',
    defaultConfig: () => ({ placeholder: '' }),
    renderInput: (c) => <LongTextInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  rich_text: {
    type: 'rich_text',
    category: 'Text',
    label: 'Rich Text',
    description: 'Formatted text with toolbar & preview',
    icon: FileText,
    defaultLabel: 'Details',
    defaultWidth: 'full',
    defaultConfig: () => ({ placeholder: '' }),
    renderInput: (c) => <RichTextInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  email: {
    type: 'email',
    category: 'Text',
    label: 'Email',
    description: 'Email address with format check',
    icon: Mail,
    defaultLabel: 'Email',
    defaultWidth: 'half',
    defaultConfig: () => ({ placeholder: 'name@company.com' }),
    renderInput: (c) => <EmailInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  url: {
    type: 'url',
    category: 'Text',
    label: 'URL',
    description: 'External web link',
    icon: Globe,
    defaultLabel: 'Website URL',
    defaultWidth: 'half',
    defaultConfig: () => ({ placeholder: 'https://...' }),
    renderInput: (c) => <UrlInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  phone: {
    type: 'phone',
    category: 'Text',
    label: 'Phone',
    description: 'Contact telephone number',
    icon: Phone,
    defaultLabel: 'Phone Number',
    defaultWidth: 'half',
    defaultConfig: () => ({ placeholder: '+1 555 000 0000' }),
    renderInput: (c) => <PhoneInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },

  number: {
    type: 'number',
    category: 'Numbers & Metrics',
    label: 'Number',
    description: 'Integer or decimal value',
    icon: Hash,
    defaultLabel: 'Quantity',
    defaultWidth: 'half',
    defaultConfig: () => ({}),
    renderInput: (c) => <NumberInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  currency: {
    type: 'currency',
    category: 'Numbers & Metrics',
    label: 'Currency',
    description: 'Monetary value with currency code',
    icon: DollarSign,
    defaultLabel: 'Amount',
    defaultWidth: 'half',
    defaultConfig: () => ({ currencyCode: 'USD' }),
    renderInput: (c) => <CurrencyInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  percentage: {
    type: 'percentage',
    category: 'Numbers & Metrics',
    label: 'Percentage',
    description: '0–100% slider and numeric value',
    icon: Percent,
    defaultLabel: 'Completion %',
    defaultWidth: 'half',
    defaultConfig: () => ({ min: 0, max: 100 }),
    renderInput: (c) => <PercentageInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  rating: {
    type: 'rating',
    category: 'Numbers & Metrics',
    label: 'Rating',
    description: 'Interactive star rating selector',
    icon: Star,
    defaultLabel: 'Rating',
    defaultWidth: 'half',
    defaultConfig: () => ({ ratingMax: 5 }),
    renderInput: (c) => <RatingInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  duration: {
    type: 'duration',
    category: 'Numbers & Metrics',
    label: 'Duration',
    description: 'Time estimate in minutes/hours/days',
    icon: Clock,
    defaultLabel: 'Duration',
    defaultWidth: 'half',
    defaultConfig: () => ({ durationUnit: 'hours' }),
    renderInput: (c) => <DurationInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },

  date: {
    type: 'date',
    category: 'Date & Time',
    label: 'Date',
    description: 'Calendar date picker',
    icon: Calendar,
    defaultLabel: 'Date',
    defaultWidth: 'half',
    defaultConfig: () => ({}),
    renderInput: (c) => <DateInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  datetime: {
    type: 'datetime',
    category: 'Date & Time',
    label: 'Date & Time',
    description: 'Date + timestamp selector',
    icon: CalendarClock,
    defaultLabel: 'Scheduled At',
    defaultWidth: 'half',
    defaultConfig: () => ({}),
    renderInput: (c) => <DateTimeInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  date_range: {
    type: 'date_range',
    category: 'Date & Time',
    label: 'Date Range',
    description: 'Start date to end date span',
    icon: CalendarRange,
    defaultLabel: 'Timeline',
    defaultWidth: 'full',
    defaultConfig: () => ({}),
    renderInput: (c) => <DateRangeInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },

  dropdown: {
    type: 'dropdown',
    category: 'Choices',
    label: 'Dropdown',
    description: 'Single-choice menu (custom or live source)',
    icon: ChevronDownCircle,
    defaultLabel: 'Select Option',
    defaultWidth: 'half',
    defaultConfig: () => ({
      optionSource: {
        kind: 'custom',
        customOptions: [
          { id: 'opt_1', label: 'Option 1', color: '#8B5CF6', position: 0 },
          { id: 'opt_2', label: 'Option 2', color: '#3B82F6', position: 1 },
        ],
      },
    }),
    renderInput: (c) => <DropdownFieldInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  multi_select: {
    type: 'multi_select',
    category: 'Choices',
    label: 'Multi-Select',
    description: 'Pick multiple tags or linked records',
    icon: ListFilter,
    defaultLabel: 'Tags',
    defaultWidth: 'half',
    defaultConfig: () => ({
      optionSource: {
        kind: 'custom',
        customOptions: [
          { id: 'tag_1', label: 'Tag A', color: '#10B981', position: 0 },
          { id: 'tag_2', label: 'Tag B', color: '#F59E0B', position: 1 },
        ],
      },
    }),
    renderInput: (c) => <MultiSelectFieldInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  radio: {
    type: 'radio',
    category: 'Choices',
    label: 'Radio Buttons',
    description: 'Single selection option pills',
    icon: Radio,
    defaultLabel: 'Choice',
    defaultWidth: 'full',
    defaultConfig: () => ({
      optionSource: {
        kind: 'custom',
        customOptions: [
          { id: 'rad_1', label: 'Yes', color: '#10B981', position: 0 },
          { id: 'rad_2', label: 'No', color: '#EF4444', position: 1 },
        ],
      },
    }),
    renderInput: (c) => <RadioFieldInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  checkbox: {
    type: 'checkbox',
    category: 'Choices',
    label: 'Checkbox',
    description: 'Boolean toggle / flag',
    icon: CheckSquare,
    defaultLabel: 'Confirmed',
    defaultWidth: 'half',
    defaultConfig: () => ({ placeholder: 'Yes' }),
    renderInput: (c) => <CheckboxFieldInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  checklist: {
    type: 'checklist',
    category: 'Choices',
    label: 'Checklist',
    description: 'Trackable sub-task check items',
    icon: ListChecks,
    defaultLabel: 'Checklist',
    defaultWidth: 'full',
    defaultConfig: () => ({
      optionSource: {
        kind: 'custom',
        customOptions: [
          { id: 'chk_1', label: 'First step', color: '#8B5CF6', position: 0 },
          { id: 'chk_2', label: 'Second step', color: '#10B981', position: 1 },
        ],
      },
    }),
    renderInput: (c) => <ChecklistFieldInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },

  user_picker: {
    type: 'user_picker',
    category: 'People & Relations',
    label: 'User Picker',
    description: 'Assign project members with avatars',
    icon: Users,
    defaultLabel: 'Owner',
    defaultWidth: 'half',
    defaultConfig: () => ({ allowMultipleUsers: false }),
    renderInput: (c) => <UserPickerInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  module_link: {
    type: 'module_link',
    category: 'People & Relations',
    label: 'Link to Module',
    description: 'Connect entries across project submodules',
    icon: Link2,
    defaultLabel: 'Related Items',
    defaultWidth: 'full',
    defaultConfig: () => ({ moduleLink: { targetSubmoduleId: null, allowMultiple: true } }),
    renderInput: (c) => <ModuleLinkInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },

  file_upload: {
    type: 'file_upload',
    category: 'Files & Advanced',
    label: 'File Upload',
    description: 'Attach documents or artifacts',
    icon: FileUp,
    defaultLabel: 'Attachments',
    defaultWidth: 'full',
    defaultConfig: () => ({ maxFiles: 5, maxFileSizeMb: 5 }),
    renderInput: (c) => <AttachmentFieldInput {...c} imagesOnly={false} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  image: {
    type: 'image',
    category: 'Files & Advanced',
    label: 'Image Gallery',
    description: 'Upload and preview images inline',
    icon: ImageIcon,
    defaultLabel: 'Images',
    defaultWidth: 'full',
    defaultConfig: () => ({ maxFiles: 5, maxFileSizeMb: 5 }),
    renderInput: (c) => <AttachmentFieldInput {...c} imagesOnly />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  table_repeater: {
    type: 'table_repeater',
    category: 'Files & Advanced',
    label: 'Table / Repeater',
    description: 'Multi-row structured sub-table',
    icon: Table2,
    defaultLabel: 'Line Items',
    defaultWidth: 'full',
    defaultConfig: () => ({
      repeaterColumns: [
        { key: 'name', label: 'Item Name', type: 'short_text', required: true },
        { key: 'amount', label: 'Value', type: 'number' },
      ],
    }),
    renderInput: (c) => <TableRepeaterInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  code_block: {
    type: 'code_block',
    category: 'Files & Advanced',
    label: 'Code Block',
    description: 'Monospace syntax snippet editor',
    icon: Code2,
    defaultLabel: 'Code Snippet',
    defaultWidth: 'full',
    defaultConfig: () => ({ codeLanguage: 'json' }),
    renderInput: (c) => <CodeBlockInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  toggle_switch: {
    type: 'toggle_switch',
    category: 'Choices',
    label: 'Toggle Switch',
    description: 'Interactive On/Off boolean pill switch',
    icon: ToggleLeft,
    defaultLabel: 'Enabled',
    defaultWidth: 'half',
    defaultConfig: () => ({ placeholder: 'Active' }),
    renderInput: (c) => <ToggleSwitchInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  color_picker: {
    type: 'color_picker',
    category: 'Files & Advanced',
    label: 'Color Picker',
    description: 'Hex color swatch & palette selector',
    icon: Palette,
    defaultLabel: 'Color',
    defaultWidth: 'half',
    defaultConfig: () => ({ placeholder: '#8B5CF6' }),
    renderInput: (c) => <ColorPickerInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  slider: {
    type: 'slider',
    category: 'Numbers & Metrics',
    label: 'Range Slider',
    description: 'Draggable min-to-max value slider',
    icon: SlidersHorizontal,
    defaultLabel: 'Score',
    defaultWidth: 'full',
    defaultConfig: () => ({ min: 0, max: 100, step: 1 }),
    renderInput: (c) => <SliderInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  tags: {
    type: 'tags',
    category: 'Choices',
    label: 'Tag Pills',
    description: 'Free-form tag chips (Enter to add)',
    icon: Tag,
    defaultLabel: 'Labels',
    defaultWidth: 'full',
    defaultConfig: () => ({ placeholder: 'Type tag and press Enter...' }),
    renderInput: (c) => <TagsInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  time: {
    type: 'time',
    category: 'Date & Time',
    label: 'Time Picker',
    description: 'Standalone time of day (HH:MM)',
    icon: Clock,
    defaultLabel: 'Time',
    defaultWidth: 'half',
    defaultConfig: () => ({}),
    renderInput: (c) => <TimeInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },
  secret: {
    type: 'secret',
    category: 'Text',
    label: 'Secret / API Key',
    description: 'Masked value with reveal & copy controls',
    icon: KeyRound,
    defaultLabel: 'Secret Key',
    defaultWidth: 'half',
    defaultConfig: () => ({ placeholder: 'Enter token or secret...' }),
    renderInput: (c) => <SecretInput {...c} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: validateCustomFieldValue,
  },

  auto_id: {
    type: 'auto_id',
    category: 'Auto Fields',
    label: 'Auto ID',
    description: 'Sequential record code (e.g. CM-001)',
    icon: Hash,
    isReadOnly: true,
    defaultLabel: 'Entry ID',
    defaultWidth: 'half',
    defaultConfig: () => ({}),
    renderInput: (c) => <AutoReadonlyInput field={c.field} entry={c.entry} entryPrefix={c.entryPrefix} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: () => null,
  },
  created_by: {
    type: 'created_by',
    category: 'Auto Fields',
    label: 'Created By',
    description: 'Author captured automatically on creation',
    icon: UserCheck,
    isReadOnly: true,
    defaultLabel: 'Created By',
    defaultWidth: 'half',
    defaultConfig: () => ({}),
    renderInput: (c) => <AutoReadonlyInput field={c.field} entry={c.entry} entryPrefix={c.entryPrefix} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: () => null,
  },
  created_at: {
    type: 'created_at',
    category: 'Auto Fields',
    label: 'Created At',
    description: 'Creation timestamp',
    icon: CalendarClock,
    isReadOnly: true,
    defaultLabel: 'Created At',
    defaultWidth: 'half',
    defaultConfig: () => ({}),
    renderInput: (c) => <AutoReadonlyInput field={c.field} entry={c.entry} entryPrefix={c.entryPrefix} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: () => null,
  },
  updated_at: {
    type: 'updated_at',
    category: 'Auto Fields',
    label: 'Updated At',
    description: 'Last modified timestamp',
    icon: CalendarClock,
    isReadOnly: true,
    defaultLabel: 'Updated At',
    defaultWidth: 'half',
    defaultConfig: () => ({}),
    renderInput: (c) => <AutoReadonlyInput field={c.field} entry={c.entry} entryPrefix={c.entryPrefix} />,
    renderDisplay: defaultDisplay,
    renderSettings: defaultSettings,
    validate: () => null,
  },

  section_heading: {
    type: 'section_heading',
    category: 'Layout Elements',
    label: 'Section Heading',
    description: 'Group fields under a titled header',
    icon: Heading,
    isLayout: true,
    defaultLabel: 'Section Title',
    defaultWidth: 'full',
    defaultConfig: () => ({ content: '' }),
    renderInput: (c) => <SectionHeadingElement field={c.field} accentColor={c.accentColor} />,
    renderDisplay: () => null,
    renderSettings: defaultSettings,
    validate: () => null,
  },
  divider: {
    type: 'divider',
    category: 'Layout Elements',
    label: 'Divider',
    description: 'Horizontal visual separator',
    icon: Minus,
    isLayout: true,
    defaultLabel: 'Divider',
    defaultWidth: 'full',
    defaultConfig: () => ({}),
    renderInput: () => <DividerElement />,
    renderDisplay: () => null,
    renderSettings: defaultSettings,
    validate: () => null,
  },
  info_text: {
    type: 'info_text',
    category: 'Layout Elements',
    label: 'Info Text',
    description: 'Callout banner with guidance or warnings',
    icon: Info,
    isLayout: true,
    defaultLabel: 'Note',
    defaultWidth: 'full',
    defaultConfig: () => ({ infoTone: 'info', content: 'Add helpful context for contributors here.' }),
    renderInput: (c) => <InfoTextElement field={c.field} />,
    renderDisplay: () => null,
    renderSettings: defaultSettings,
    validate: () => null,
  },
};

export const FIELD_CATEGORIES: Array<{
  name: FieldPaletteCategory;
  items: FieldRegistryDefinition[];
}> = (
  [
    'Text',
    'Numbers & Metrics',
    'Date & Time',
    'Choices',
    'People & Relations',
    'Files & Advanced',
    'Auto Fields',
    'Layout Elements',
  ] as FieldPaletteCategory[]
).map((cat) => ({
  name: cat,
  items: Object.values(FIELD_REGISTRY).filter((def) => def.category === cat),
}));

export function getFieldRegistryItem(type: CustomFieldType): FieldRegistryDefinition {
  return FIELD_REGISTRY[type] || FIELD_REGISTRY.short_text;
}
