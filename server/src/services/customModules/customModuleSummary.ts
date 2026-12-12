import {
  CustomFieldSchema,
  CustomSummaryCard,
  parseJsonSafe,
} from './customModuleTypes.js';
import { resolveOptionSource } from './optionSourceResolver.js';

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
  calculation: CustomSummaryCard['calculation'];
  value: number | string;
  formattedValue: string;
  subtext?: string;
  breakdown?: SummaryBreakdownSlice[];
  clickFilter?: CustomSummaryCard['clickFilter'];
}

export interface RawCustomEntryRow {
  id: number;
  entryKey: string;
  dataJson: string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

function getNumericFieldValue(field: CustomFieldSchema | undefined, raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (field?.type === 'currency' && typeof raw === 'object') {
    const amt = Number((raw as any).amount);
    return Number.isFinite(amt) ? amt : null;
  }
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) ? n : null;
}

function entryFieldMatches(raw: unknown, compareValue: unknown): boolean {
  if (raw === undefined || raw === null) return false;
  const target = String(compareValue ?? '').trim().toLowerCase();
  if (!target) return false;

  if (typeof raw === 'boolean') {
    return String(raw).toLowerCase() === target;
  }
  if (Array.isArray(raw)) {
    return raw.some((item) => {
      if (item && typeof item === 'object') {
        const val = (item as any).id ?? (item as any).value ?? (item as any).label;
        if (val !== undefined && String(val).trim().toLowerCase() === target) return true;
        if ('checked' in item && target === 'checked') return Boolean((item as any).checked);
      }
      return String(item).trim().toLowerCase() === target;
    });
  }
  if (typeof raw === 'object') {
    const val = (raw as any).value ?? (raw as any).id ?? (raw as any).amount;
    if (val !== undefined) return String(val).trim().toLowerCase() === target;
  }
  return String(raw).trim().toLowerCase() === target;
}

function extractBreakdownKeys(field: CustomFieldSchema | undefined, raw: unknown): string[] {
  if (raw === undefined || raw === null || raw === '') return [];
  if (field?.type === 'checkbox') {
    return [raw === true ? 'true' : 'false'];
  }
  if (Array.isArray(raw)) {
    const out: string[] = [];
    for (const item of raw) {
      if (item && typeof item === 'object') {
        if (field?.type === 'checklist') {
          if ((item as any).label) {
            out.push((item as any).checked ? 'Completed' : 'Pending');
          }
        } else {
          const val = (item as any).id ?? (item as any).value ?? (item as any).label;
          if (val !== undefined) out.push(String(val));
        }
      } else if (item !== null && item !== undefined && String(item).trim() !== '') {
        out.push(String(item));
      }
    }
    return out;
  }
  if (typeof raw === 'object') {
    const val = (raw as any).value ?? (raw as any).id;
    return val !== undefined ? [String(val)] : [];
  }
  return [String(raw)];
}

function formatNumberCompact(n: number, field?: CustomFieldSchema): string {
  if (!Number.isFinite(n)) return '0';
  const isInt = Math.abs(n - Math.round(n)) < 1e-6;
  const formatted = isInt
    ? Math.round(n).toLocaleString()
    : Number(n.toFixed(2)).toLocaleString(undefined, { maximumFractionDigits: 2 });

  if (field?.type === 'currency') {
    const code = field.config?.currencyCode || 'USD';
    return `${code} ${formatted}`;
  }
  if (field?.type === 'percentage') {
    return `${formatted}%`;
  }
  if (field?.type === 'duration') {
    return `${formatted} ${field.config?.durationUnit || 'hours'}`;
  }
  if (field?.type === 'rating') {
    return `${formatted} / ${field.config?.ratingMax || 5}`;
  }
  return formatted;
}

const FALLBACK_PALETTE = [
  '#8B5CF6',
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#EC4899',
  '#06B6D4',
  '#6366F1',
];

export async function evaluateSummaryCards(
  cards: CustomSummaryCard[],
  entries: RawCustomEntryRow[],
  projectId: number,
  fields: CustomFieldSchema[]
): Promise<SummaryCardResult[]> {
  const fieldByKey = new Map<string, CustomFieldSchema>(fields.map((f) => [f.key, f]));
  const parsedEntries = entries.map((e) => ({
    row: e,
    data: parseJsonSafe<Record<string, unknown>>(e.dataJson, {}),
  }));

  const totalCount = parsedEntries.length;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  const optionLabelCache = new Map<string, Map<string, { label: string; color?: string }>>();

  const getFieldOptionMeta = async (field: CustomFieldSchema | undefined) => {
    if (!field) return new Map<string, { label: string; color?: string }>();
    if (optionLabelCache.has(field.key)) return optionLabelCache.get(field.key)!;

    const map = new Map<string, { label: string; color?: string }>();
    if (field.type === 'checkbox') {
      map.set('true', { label: 'Checked', color: '#10B981' });
      map.set('false', { label: 'Unchecked', color: '#71717A' });
      optionLabelCache.set(field.key, map);
      return map;
    }

    const src = field.config?.optionSource;
    const kind =
      field.type === 'module_link'
        ? 'submodule_items'
        : src?.kind || 'custom';
    const targetSubmoduleId =
      field.type === 'module_link'
        ? field.config?.moduleLink?.targetSubmoduleId
        : src?.targetSubmoduleId;

    const resolved = await resolveOptionSource({
      projectId,
      kind,
      targetSubmoduleId,
      targetRepoId: src?.targetRepoId,
      customOptions: src?.customOptions,
      page: 1,
      limit: 100,
    });

    for (const item of resolved.items) {
      map.set(item.value, { label: item.label, color: item.color });
    }
    optionLabelCache.set(field.key, map);
    return map;
  };

  const results: SummaryCardResult[] = [];

  for (const card of [...cards].sort((a, b) => a.position - b.position)) {
    const field = card.targetFieldKey ? fieldByKey.get(card.targetFieldKey) : undefined;
    const defaultClickFilter =
      card.clickFilter ??
      (card.calculation === 'field_equals_count' && card.targetFieldKey
        ? {
            fieldKey: card.targetFieldKey,
            operator: 'eq',
            value: card.compareValue,
          }
        : card.calculation === 'overdue_count' && card.targetFieldKey
        ? {
            fieldKey: card.targetFieldKey,
            operator: 'overdue',
          }
        : card.calculation === 'recent_days_count'
        ? {
            fieldKey: card.targetFieldKey || '__createdAt',
            operator: 'last_days',
            value: card.daysWindow === 30 ? 30 : 7,
          }
        : null);

    switch (card.calculation) {
      case 'total_count': {
        results.push({
          cardId: card.id,
          title: card.title,
          icon: card.icon,
          color: card.color,
          calculation: card.calculation,
          value: totalCount,
          formattedValue: totalCount.toLocaleString(),
          subtext: `Total records`,
          clickFilter: defaultClickFilter,
        });
        break;
      }

      case 'field_equals_count': {
        const count = card.targetFieldKey
          ? parsedEntries.filter((e) =>
              entryFieldMatches(e.data[card.targetFieldKey!], card.compareValue)
            ).length
          : 0;
        const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
        results.push({
          cardId: card.id,
          title: card.title,
          icon: card.icon,
          color: card.color,
          calculation: card.calculation,
          value: count,
          formattedValue: count.toLocaleString(),
          subtext: `${pct}% of ${totalCount}`,
          clickFilter: defaultClickFilter,
        });
        break;
      }

      case 'condition_percentage': {
        const count = card.targetFieldKey
          ? parsedEntries.filter((e) =>
              entryFieldMatches(e.data[card.targetFieldKey!], card.compareValue)
            ).length
          : 0;
        const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
        results.push({
          cardId: card.id,
          title: card.title,
          icon: card.icon,
          color: card.color,
          calculation: card.calculation,
          value: pct,
          formattedValue: `${pct}%`,
          subtext: `${count} of ${totalCount} entries`,
          clickFilter: defaultClickFilter,
        });
        break;
      }

      case 'number_sum':
      case 'number_avg':
      case 'number_min':
      case 'number_max': {
        const nums: number[] = [];
        if (card.targetFieldKey) {
          for (const e of parsedEntries) {
            const val = getNumericFieldValue(field, e.data[card.targetFieldKey]);
            if (val !== null) nums.push(val);
          }
        }
        let val = 0;
        if (nums.length > 0) {
          if (card.calculation === 'number_sum') {
            val = nums.reduce((acc, n) => acc + n, 0);
          } else if (card.calculation === 'number_avg') {
            val = nums.reduce((acc, n) => acc + n, 0) / nums.length;
          } else if (card.calculation === 'number_min') {
            val = Math.min(...nums);
          } else {
            val = Math.max(...nums);
          }
        }
        results.push({
          cardId: card.id,
          title: card.title,
          icon: card.icon,
          color: card.color,
          calculation: card.calculation,
          value: val,
          formattedValue: nums.length > 0 ? formatNumberCompact(val, field) : '—',
          subtext: `Across ${nums.length} ${nums.length === 1 ? 'entry' : 'entries'}`,
          clickFilter: defaultClickFilter,
        });
        break;
      }

      case 'recent_days_count': {
        const days = card.daysWindow === 30 ? 30 : 7;
        const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
        const count = parsedEntries.filter((e) => {
          const rawDate =
            card.targetFieldKey && card.targetFieldKey !== '__createdAt'
              ? e.data[card.targetFieldKey]
              : e.row.createdAt;
          if (!rawDate) return false;
          const ts = new Date(String(rawDate)).getTime();
          return Number.isFinite(ts) && ts >= cutoff;
        }).length;
        results.push({
          cardId: card.id,
          title: card.title,
          icon: card.icon,
          color: card.color,
          calculation: card.calculation,
          value: count,
          formattedValue: count.toLocaleString(),
          subtext: `Last ${days} days`,
          clickFilter: defaultClickFilter,
        });
        break;
      }

      case 'overdue_count': {
        const count = card.targetFieldKey
          ? parsedEntries.filter((e) => {
              const raw = e.data[card.targetFieldKey!];
              if (!raw) return false;
              const dateVal =
                typeof raw === 'object' && raw !== null
                  ? (raw as any).end || (raw as any).start
                  : raw;
              if (!dateVal) return false;
              const ts = new Date(String(dateVal)).getTime();
              return Number.isFinite(ts) && ts < startOfToday;
            }).length
          : 0;
        results.push({
          cardId: card.id,
          title: card.title,
          icon: card.icon,
          color: card.color,
          calculation: card.calculation,
          value: count,
          formattedValue: count.toLocaleString(),
          subtext: count === 0 ? 'All on schedule' : `${count} past due date`,
          clickFilter: defaultClickFilter,
        });
        break;
      }

      case 'select_breakdown': {
        const counts = new Map<string, number>();
        if (card.targetFieldKey) {
          for (const e of parsedEntries) {
            const keys = extractBreakdownKeys(field, e.data[card.targetFieldKey]);
            for (const key of keys) {
              counts.set(key, (counts.get(key) || 0) + 1);
            }
          }
        }
        const metaMap = await getFieldOptionMeta(field);
        const breakdown: SummaryBreakdownSlice[] = Array.from(counts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([val, cnt], idx) => {
            const meta = metaMap.get(val);
            return {
              value: val,
              label: meta?.label || val,
              count: cnt,
              percentage: totalCount > 0 ? Math.round((cnt / totalCount) * 100) : 0,
              color: meta?.color || FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length],
            };
          });

        results.push({
          cardId: card.id,
          title: card.title,
          icon: card.icon,
          color: card.color,
          calculation: card.calculation,
          value: breakdown.length,
          formattedValue: `${totalCount}`,
          subtext: `${breakdown.length} ${breakdown.length === 1 ? 'group' : 'groups'}`,
          breakdown,
          clickFilter: defaultClickFilter,
        });
        break;
      }
    }
  }

  return results;
}
