import {
  ALL_CUSTOM_FIELD_TYPES,
  AUTO_READONLY_FIELD_TYPES,
  CustomFieldSchema,
  CustomSummaryCard,
  CustomModuleViewConfig,
  LAYOUT_FIELD_TYPES,
} from './customModuleTypes.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[\d\s().-]{5,25}$/;

const VALID_SUMMARY_CALCS = new Set([
  'total_count',
  'field_equals_count',
  'number_sum',
  'number_avg',
  'number_min',
  'number_max',
  'recent_days_count',
  'overdue_count',
  'condition_percentage',
  'select_breakdown',
]);

export function sanitizeFieldSchemas(raw: unknown): {
  valid: boolean;
  fields: CustomFieldSchema[];
  error?: string;
} {
  if (!Array.isArray(raw)) {
    return { valid: false, fields: [], error: 'Fields schema must be an array' };
  }

  const seenKeys = new Set<string>();
  const normalized: CustomFieldSchema[] = [];

  for (let idx = 0; idx < raw.length; idx++) {
    const item = raw[idx] as Partial<CustomFieldSchema>;
    if (!item || typeof item !== 'object') {
      return { valid: false, fields: [], error: `Invalid field at index ${idx}` };
    }
    if (!item.type || !ALL_CUSTOM_FIELD_TYPES.has(item.type)) {
      return { valid: false, fields: [], error: `Unsupported field type at index ${idx}` };
    }
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `fld_${idx}_${Date.now()}`;
    const key = typeof item.key === 'string' && item.key.trim() ? item.key.trim() : id;
    if (seenKeys.has(key)) {
      return { valid: false, fields: [], error: `Duplicate field key "${key}"` };
    }
    seenKeys.add(key);

    const label =
      typeof item.label === 'string' && item.label.trim()
        ? item.label.trim().slice(0, 120)
        : item.type === 'divider'
        ? 'Divider'
        : 'Untitled Field';

    normalized.push({
      id,
      key,
      label,
      type: item.type,
      position: idx,
      width: item.width === 'half' ? 'half' : 'full',
      isHidden: Boolean(item.isHidden),
      isTitleField: Boolean(item.isTitleField),
      config: item.config && typeof item.config === 'object' ? item.config : {},
    });
  }

  return { valid: true, fields: normalized };
}

export function sanitizeSummaryCards(raw: unknown): {
  valid: boolean;
  cards: CustomSummaryCard[];
  error?: string;
} {
  if (!Array.isArray(raw)) {
    return { valid: false, cards: [], error: 'Summary cards must be an array' };
  }

  const normalized: CustomSummaryCard[] = [];
  for (let idx = 0; idx < raw.length; idx++) {
    const c = raw[idx] as Partial<CustomSummaryCard>;
    if (!c || typeof c !== 'object') {
      return { valid: false, cards: [], error: `Invalid summary card at index ${idx}` };
    }
    if (!c.calculation || !VALID_SUMMARY_CALCS.has(c.calculation)) {
      return { valid: false, cards: [], error: `Invalid calculation "${c.calculation}"` };
    }
    const title = typeof c.title === 'string' && c.title.trim() ? c.title.trim().slice(0, 80) : 'Metric';
    normalized.push({
      id: typeof c.id === 'string' && c.id.trim() ? c.id.trim() : `card_${idx}_${Date.now()}`,
      title,
      icon: typeof c.icon === 'string' && c.icon.trim() ? c.icon.trim() : 'sparkles',
      color: typeof c.color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c.color.trim()) ? c.color.trim() : '#8B5CF6',
      position: idx,
      calculation: c.calculation,
      targetFieldKey: c.targetFieldKey ?? null,
      compareValue: c.compareValue,
      daysWindow: c.daysWindow === 30 ? 30 : 7,
      clickFilter: c.clickFilter ?? null,
    });
  }

  return { valid: true, cards: normalized };
}

export function sanitizeViewConfig(raw: unknown): CustomModuleViewConfig {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  return {
    visibleColumns: Array.isArray(obj.visibleColumns)
      ? obj.visibleColumns.map((v) => String(v)).filter(Boolean)
      : undefined,
    pageSize:
      typeof obj.pageSize === 'number' && obj.pageSize >= 5 && obj.pageSize <= 100
        ? Math.floor(obj.pageSize)
        : 20,
    sortBy: typeof obj.sortBy === 'string' ? obj.sortBy : 'createdAt',
    sortDir: obj.sortDir === 'asc' ? 'asc' : 'desc',
    groupBy: typeof obj.groupBy === 'string' ? obj.groupBy : 'none',
  };
}

function isValueEmpty(type: CustomFieldSchema['type'], val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === 'string') return val.trim().length === 0;
  if (Array.isArray(val)) return val.length === 0;
  if (type === 'checkbox' || type === 'toggle_switch') return val !== true;
  if (type === 'date_range') {
    const obj = val as { start?: string; end?: string };
    return !obj?.start && !obj?.end;
  }
  if (type === 'currency') {
    const obj = val as { amount?: unknown };
    return obj?.amount === undefined || obj?.amount === null || obj?.amount === '';
  }
  return false;
}

export function validateFieldValue(
  field: CustomFieldSchema,
  value: unknown
): string | null {
  if (LAYOUT_FIELD_TYPES.has(field.type) || AUTO_READONLY_FIELD_TYPES.has(field.type)) {
    return null;
  }
  if (field.isHidden) {
    return null;
  }

  const cfg = field.config || {};
  const empty = isValueEmpty(field.type, value);

  if (cfg.required && empty) {
    return `${field.label} is required`;
  }
  if (empty) {
    return null;
  }

  switch (field.type) {
    case 'short_text':
    case 'long_text':
    case 'rich_text':
    case 'code_block':
    case 'secret': {
      const str = String(value);
      if (typeof cfg.minLength === 'number' && str.trim().length < cfg.minLength) {
        return `${field.label} must be at least ${cfg.minLength} characters`;
      }
      if (typeof cfg.maxLength === 'number' && str.length > cfg.maxLength) {
        return `${field.label} must be at most ${cfg.maxLength} characters`;
      }
      return null;
    }

    case 'email': {
      const str = String(value).trim();
      if (!EMAIL_REGEX.test(str)) {
        return `${field.label} must be a valid email address`;
      }
      return null;
    }

    case 'url': {
      const str = String(value).trim();
      if (!/^https?:\/\/.+/i.test(str) && !str.startsWith('/')) {
        return `${field.label} must be a valid URL starting with http:// or https://`;
      }
      return null;
    }

    case 'phone': {
      const str = String(value).trim();
      if (!PHONE_REGEX.test(str)) {
        return `${field.label} must be a valid phone number`;
      }
      return null;
    }

    case 'number':
    case 'percentage':
    case 'rating':
    case 'duration':
    case 'slider': {
      const num = typeof value === 'number' ? value : Number(value);
      if (!Number.isFinite(num)) {
        return `${field.label} must be a valid number`;
      }
      if (field.type === 'percentage' && (num < 0 || num > 100)) {
        return `${field.label} must be between 0 and 100`;
      }
      if (field.type === 'rating') {
        const maxRating = cfg.ratingMax || 5;
        if (num < 0 || num > maxRating) {
          return `${field.label} must be between 0 and ${maxRating}`;
        }
      }
      if (typeof cfg.min === 'number' && num < cfg.min) {
        return `${field.label} must be at least ${cfg.min}`;
      }
      if (typeof cfg.max === 'number' && num > cfg.max) {
        return `${field.label} must be at most ${cfg.max}`;
      }
      return null;
    }

    case 'currency': {
      const rawAmount =
        typeof value === 'object' && value !== null ? (value as any).amount : value;
      const num = typeof rawAmount === 'number' ? rawAmount : Number(rawAmount);
      if (!Number.isFinite(num)) {
        return `${field.label} must be a valid amount`;
      }
      if (typeof cfg.min === 'number' && num < cfg.min) {
        return `${field.label} must be at least ${cfg.min}`;
      }
      if (typeof cfg.max === 'number' && num > cfg.max) {
        return `${field.label} must be at most ${cfg.max}`;
      }
      return null;
    }

    case 'date':
    case 'datetime': {
      const d = new Date(String(value));
      if (Number.isNaN(d.getTime())) {
        return `${field.label} must be a valid date`;
      }
      return null;
    }

    case 'date_range': {
      const obj = value as { start?: string; end?: string };
      if (!obj || typeof obj !== 'object') {
        return `${field.label} must have start and end dates`;
      }
      if (obj.start && Number.isNaN(new Date(obj.start).getTime())) {
        return `${field.label} start date is invalid`;
      }
      if (obj.end && Number.isNaN(new Date(obj.end).getTime())) {
        return `${field.label} end date is invalid`;
      }
      if (obj.start && obj.end && new Date(obj.start) > new Date(obj.end)) {
        return `${field.label} end date cannot be before start date`;
      }
      return null;
    }

    case 'color_picker': {
      const str = String(value).trim();
      if (!/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(str)) {
        return `${field.label} must be a valid hex color (e.g. #8B5CF6)`;
      }
      return null;
    }

    case 'time': {
      const str = String(value).trim();
      if (!/^\d{2}:\d{2}(:\d{2})?$/.test(str)) {
        return `${field.label} must be a valid time (HH:MM)`;
      }
      return null;
    }

    case 'tags': {
      if (!Array.isArray(value)) {
        return `${field.label} must be a list of tags`;
      }
      return null;
    }

    case 'table_repeater': {
      if (!Array.isArray(value)) {
        return `${field.label} rows must be an array`;
      }
      const cols = cfg.repeaterColumns || [];
      for (let rIdx = 0; rIdx < value.length; rIdx++) {
        const row = value[rIdx] as Record<string, unknown>;
        if (!row || typeof row !== 'object') {
          return `${field.label} row ${rIdx + 1} is invalid`;
        }
        for (const col of cols) {
          if (col.required) {
            const cell = row[col.key];
            if (cell === undefined || cell === null || String(cell).trim() === '') {
              return `${field.label} row ${rIdx + 1}: "${col.label}" is required`;
            }
          }
        }
      }
      return null;
    }

    default:
      return null;
  }
}

export function validateAndMergeEntryData(
  fields: CustomFieldSchema[],
  incomingData: Record<string, unknown>,
  existingData: Record<string, unknown> = {}
): {
  valid: boolean;
  mergedData: Record<string, unknown>;
  fieldErrors: Record<string, string>;
} {
  // Preserve every historical key (even if a field was deleted or hidden)
  const mergedData: Record<string, unknown> = { ...existingData };
  const fieldErrors: Record<string, string> = {};

  for (const field of fields) {
    if (LAYOUT_FIELD_TYPES.has(field.type) || AUTO_READONLY_FIELD_TYPES.has(field.type)) {
      continue;
    }

    const hasIncoming = Object.prototype.hasOwnProperty.call(incomingData, field.key);
    const effectiveValue = hasIncoming ? incomingData[field.key] : mergedData[field.key];

    const err = validateFieldValue(field, effectiveValue);
    if (err) {
      fieldErrors[field.key] = err;
    }

    if (hasIncoming) {
      mergedData[field.key] = incomingData[field.key];
    }
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    mergedData,
    fieldErrors,
  };
}

export function extractEntryTitle(
  fields: CustomFieldSchema[],
  data: Record<string, unknown>,
  fallbackKey: string
): string {
  const ordered = [...fields]
    .filter((f) => !LAYOUT_FIELD_TYPES.has(f.type) && !AUTO_READONLY_FIELD_TYPES.has(f.type))
    .sort((a, b) => a.position - b.position);

  const titleField = ordered.find((f) => f.isTitleField);
  if (titleField) {
    const val = data[titleField.key];
    if (typeof val === 'string' && val.trim()) return val.trim().slice(0, 200);
  }

  const firstText = ordered.find((f) =>
    ['short_text', 'email', 'url', 'long_text'].includes(f.type)
  );
  if (firstText) {
    const val = data[firstText.key];
    if (typeof val === 'string' && val.trim()) return val.trim().slice(0, 200);
  }

  return fallbackKey;
}
