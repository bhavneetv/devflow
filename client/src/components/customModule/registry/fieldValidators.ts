import {
  AUTO_READONLY_FIELD_TYPES,
  CustomFieldSchema,
  LAYOUT_FIELD_TYPES,
} from '../../../types/customModule';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[\d\s().-]{5,25}$/;

export function isFieldValueEmpty(type: CustomFieldSchema['type'], val: unknown): boolean {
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

export function validateCustomFieldValue(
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
  const empty = isFieldValueEmpty(field.type, value);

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
      const rawAmount = typeof value === 'object' && value !== null ? (value as any).amount : value;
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

export function validateCustomEntryForm(
  fields: CustomFieldSchema[],
  data: Record<string, unknown>
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const err = validateCustomFieldValue(field, data[field.key]);
    if (err) errors[field.key] = err;
  }
  return errors;
}
