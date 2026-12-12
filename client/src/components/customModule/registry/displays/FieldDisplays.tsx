import React from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  ExternalLink,
  FileText,
  GitBranch,
  GitCommit,
  GitPullRequest,
  Link2,
  Star,
} from 'lucide-react';
import { UserAvatar } from '../../../common/UserAvatar';
import type {
  ChecklistItemValue,
  CurrencyValue,
  CustomFieldSchema,
  CustomModuleEntryDTO,
  DateRangeValue,
  ProjectUserLite,
  ResolvedReferenceMeta,
  UploadedAttachmentRef,
} from '../../../../types/customModule';

interface DisplayProps {
  field: CustomFieldSchema;
  value: unknown;
  entry?: CustomModuleEntryDTO;
  resolvedRefs?: Record<string, Record<string, ResolvedReferenceMeta>>;
  projectUsers?: ProjectUserLite[];
  accentColor: string;
  mode?: 'table' | 'detail';
  onNavigateLink?: (targetPath: string) => void;
}

export const FieldDisplayValue: React.FC<DisplayProps> = ({
  field,
  value,
  entry,
  resolvedRefs,
  projectUsers = [],
  accentColor,
  mode = 'table',
  onNavigateLink,
}) => {
  // Handle auto fields from entry envelope first
  if (field.type === 'auto_id') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 font-mono text-[11px] font-semibold text-zinc-200">
        {entry?.entryKey || '—'}
      </span>
    );
  }
  if (field.type === 'created_by') {
    if (!entry?.createdBy) return <span className="text-zinc-500 text-xs">—</span>;
    return (
      <div className="inline-flex items-center gap-1.5 text-xs text-zinc-200">
        <UserAvatar user={entry.createdBy} size="xs" />
        <span className="truncate max-w-[140px]">{entry.createdBy.name}</span>
      </div>
    );
  }
  if (field.type === 'created_at' || field.type === 'updated_at') {
    const rawTs = field.type === 'created_at' ? entry?.createdAt : entry?.updatedAt;
    if (!rawTs) return <span className="text-zinc-500 text-xs">—</span>;
    const d = new Date(rawTs);
    return (
      <span className="text-xs text-zinc-300 font-mono">
        {mode === 'table' ? d.toLocaleDateString() : d.toLocaleString()}
      </span>
    );
  }

  const fieldRefMap = resolvedRefs?.[field.key] || {};
  const empty =
    value === undefined ||
    value === null ||
    value === '' ||
    (Array.isArray(value) && value.length === 0);

  if (empty && field.type !== 'checkbox') {
    return <span className="text-zinc-500 text-xs">—</span>;
  }

  switch (field.type) {
    case 'short_text':
      return (
        <span
          className={`text-xs ${
            field.isTitleField ? 'font-semibold text-white' : 'text-zinc-200'
          } ${mode === 'table' ? 'line-clamp-1 max-w-[260px]' : 'whitespace-pre-wrap'}`}
        >
          {String(value)}
        </span>
      );

    case 'long_text':
    case 'rich_text':
      return (
        <div
          className={`text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed ${
            mode === 'table' ? 'line-clamp-2 max-w-[280px]' : ''
          }`}
        >
          {String(value)}
        </div>
      );

    case 'email':
      return (
        <a
          href={`mailto:${String(value)}`}
          onClick={(e) => e.stopPropagation()}
          className="text-xs underline decoration-white/20 hover:decoration-current truncate"
          style={{ color: accentColor }}
        >
          {String(value)}
        </a>
      );

    case 'url':
      return (
        <a
          href={String(value)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 text-xs underline decoration-white/20 hover:decoration-current max-w-[240px]"
          style={{ color: accentColor }}
        >
          <span className="truncate">{String(value)}</span>
          <ExternalLink size={11} className="shrink-0" />
        </a>
      );

    case 'phone':
      return <span className="text-xs font-mono text-zinc-200">{String(value)}</span>;

    case 'number':
      return (
        <span className="text-xs font-mono text-zinc-200">
          {Number(value).toLocaleString()}
        </span>
      );

    case 'currency': {
      const obj: CurrencyValue =
        typeof value === 'object' && value !== null
          ? (value as CurrencyValue)
          : { amount: Number(value), currency: field.config?.currencyCode || 'USD' };
      const amt = Number(obj.amount);
      return (
        <span className="text-xs font-mono text-emerald-300 font-medium">
          {obj.currency || field.config?.currencyCode || 'USD'}{' '}
          {Number.isFinite(amt) ? amt.toLocaleString(undefined, { maximumFractionDigits: 2 }) : obj.amount}
        </span>
      );
    }

    case 'percentage': {
      const pct = Math.min(100, Math.max(0, Number(value) || 0));
      return (
        <div className="inline-flex items-center gap-2 min-w-[90px]">
          <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden min-w-[48px]">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${pct}%`, backgroundColor: accentColor }}
            />
          </div>
          <span className="text-[11px] font-mono text-zinc-300">{pct}%</span>
        </div>
      );
    }

    case 'rating': {
      const max = field.config?.ratingMax || 5;
      const score = Number(value) || 0;
      return (
        <div className="inline-flex items-center gap-0.5">
          {Array.from({ length: max }).map((_, idx) => (
            <Star
              key={idx}
              size={12}
              fill={idx + 1 <= score ? accentColor : 'transparent'}
              style={{ color: idx + 1 <= score ? accentColor : '#3F3F46' }}
            />
          ))}
          <span className="ml-1 text-[11px] font-mono text-zinc-400">
            {score}/{max}
          </span>
        </div>
      );
    }

    case 'duration':
      return (
        <span className="text-xs font-mono text-zinc-200">
          {Number(value)} {field.config?.durationUnit || 'hours'}
        </span>
      );

    case 'date': {
      const d = new Date(String(value));
      return (
        <span className="text-xs font-mono text-zinc-300">
          {Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString()}
        </span>
      );
    }

    case 'datetime': {
      const d = new Date(String(value));
      return (
        <span className="text-xs font-mono text-zinc-300">
          {Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString()}
        </span>
      );
    }

    case 'date_range': {
      const r = value as DateRangeValue;
      return (
        <span className="text-xs font-mono text-zinc-300">
          {r?.start || '?'} → {r?.end || '?'}
        </span>
      );
    }

    case 'checkbox':
      return (
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
            value === true
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              : 'bg-white/[0.04] text-zinc-500 border border-white/10'
          }`}
        >
          {value === true ? <Check size={11} /> : null}
          {value === true ? 'Yes' : 'No'}
        </span>
      );

    case 'dropdown':
    case 'radio': {
      const rawStr = String(value);
      const customOpt = field.config?.optionSource?.customOptions?.find((o) => o.id === rawStr);
      const refMeta = fieldRefMap[rawStr];
      const label = refMeta?.label || customOpt?.label || rawStr;
      const color = refMeta?.color || customOpt?.color || accentColor;
      const srcKind = field.config?.optionSource?.kind;
      const SourceIcon =
        srcKind === 'git_merge'
          ? GitPullRequest
          : srcKind === 'git_commit'
          ? GitCommit
          : srcKind === 'git_branch'
          ? GitBranch
          : null;

      return (
        <span
          onClick={(e) => {
            if (refMeta?.targetPath && onNavigateLink) {
              e.stopPropagation();
              onNavigateLink(refMeta.targetPath);
            }
          }}
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border max-w-[220px] ${
            refMeta?.targetPath ? 'cursor-pointer hover:brightness-110' : ''
          }`}
          style={{
            backgroundColor:
              refMeta?.status === 'deleted' ? 'rgba(239,68,68,0.12)' : `${color}1C`,
            borderColor:
              refMeta?.status === 'deleted' ? 'rgba(239,68,68,0.35)' : `${color}45`,
            color: refMeta?.status === 'deleted' ? '#FCA5A5' : '#F4F4F5',
          }}
        >
          {SourceIcon ? (
            <SourceIcon size={11} style={{ color }} className="shrink-0" />
          ) : (
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
          )}
          <span className="truncate">{label}</span>
          {refMeta?.status === 'archived' && <Archive size={10} className="text-amber-400 shrink-0" />}
        </span>
      );
    }

    case 'multi_select': {
      const arr = Array.isArray(value) ? value.map(String) : [String(value)];
      const visible = mode === 'table' ? arr.slice(0, 3) : arr;
      return (
        <div className="flex flex-wrap items-center gap-1">
          {visible.map((v) => {
            const customOpt = field.config?.optionSource?.customOptions?.find((o) => o.id === v);
            const refMeta = fieldRefMap[v];
            const label = refMeta?.label || customOpt?.label || v;
            const color = refMeta?.color || customOpt?.color || accentColor;
            return (
              <span
                key={v}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border max-w-[180px]"
                style={{
                  backgroundColor: `${color}1C`,
                  borderColor: `${color}40`,
                  color: '#F4F4F5',
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <span className="truncate">{label}</span>
              </span>
            );
          })}
          {mode === 'table' && arr.length > 3 && (
            <span className="text-[10px] font-mono text-zinc-400">+{arr.length - 3}</span>
          )}
        </div>
      );
    }

    case 'checklist': {
      const list = Array.isArray(value) ? (value as ChecklistItemValue[]) : [];
      const done = list.filter((i) => i && i.checked).length;
      if (mode === 'table') {
        return (
          <span className="text-xs font-mono text-zinc-300">
            {done}/{list.length} checked
          </span>
        );
      }
      return (
        <div className="space-y-1">
          {list.map((i, idx) => (
            <div key={i.id || idx} className="flex items-center gap-2 text-xs">
              <span
                className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                  i.checked ? 'text-black' : 'border-zinc-600 text-transparent'
                }`}
                style={i.checked ? { backgroundColor: accentColor, borderColor: accentColor } : undefined}
              >
                <Check size={10} />
              </span>
              <span className={i.checked ? 'line-through text-zinc-500' : 'text-zinc-200'}>
                {i.label}
              </span>
            </div>
          ))}
        </div>
      );
    }

    case 'user_picker': {
      const ids = Array.isArray(value) ? value.map(String) : [String(value)];
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          {ids.map((uid) => {
            const u = projectUsers.find((usr) => String(usr.id) === uid);
            return (
              <div
                key={uid}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10 text-[11px] text-zinc-200"
              >
                <UserAvatar user={u || { name: `User #${uid}` }} size="xs" />
                <span className="truncate max-w-[120px]">{u?.name || `User #${uid}`}</span>
              </div>
            );
          })}
        </div>
      );
    }

    case 'module_link': {
      const ids = Array.isArray(value) ? value.map(String) : [String(value)];
      const visible = mode === 'table' ? ids.slice(0, 2) : ids;
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          {visible.map((id) => {
            const meta = fieldRefMap[id];
            const isDeleted = meta?.status === 'deleted';
            const isArchived = meta?.status === 'archived';
            const color = isDeleted ? '#EF4444' : meta?.color || accentColor;

            return (
              <button
                key={id}
                type="button"
                disabled={isDeleted || !meta?.targetPath}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isDeleted && meta?.targetPath && onNavigateLink) {
                    onNavigateLink(meta.targetPath);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-medium border max-w-[230px] transition-all ${
                  !isDeleted && meta?.targetPath
                    ? 'cursor-pointer hover:brightness-125'
                    : 'cursor-default opacity-80'
                }`}
                style={{
                  backgroundColor: `${color}18`,
                  borderColor: `${color}45`,
                  color: isDeleted ? '#FCA5A5' : '#F4F4F5',
                }}
                title={meta?.sublabel || meta?.label}
              >
                {isDeleted ? (
                  <AlertTriangle size={11} className="text-red-400 shrink-0" />
                ) : isArchived ? (
                  <Archive size={11} className="text-amber-400 shrink-0" />
                ) : (
                  <Link2 size={11} style={{ color }} className="shrink-0" />
                )}
                <span className="truncate">{meta?.label || `#${id}`}</span>
                {!isDeleted && meta?.targetPath && (
                  <ExternalLink size={10} className="text-zinc-400 shrink-0" />
                )}
              </button>
            );
          })}
          {mode === 'table' && ids.length > 2 && (
            <span className="text-[10px] font-mono text-zinc-400">+{ids.length - 2}</span>
          )}
        </div>
      );
    }

    case 'file_upload':
    case 'image': {
      const files: UploadedAttachmentRef[] = Array.isArray(value) ? value : [];
      if (mode === 'table') {
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-zinc-300">
            <FileText size={12} style={{ color: accentColor }} />
            <span>
              {files.length} {field.type === 'image' ? 'image' : 'file'}
              {files.length === 1 ? '' : 's'}
            </span>
          </span>
        );
      }
      return (
        <div className={field.type === 'image' ? 'grid grid-cols-2 sm:grid-cols-3 gap-2' : 'space-y-1.5'}>
          {files.map((f) =>
            field.type === 'image' || f.isImage ? (
              <a
                key={f.id}
                href={f.url}
                target="_blank"
                rel="noopener noreferrer"
                download={f.name}
                className="block rounded-lg overflow-hidden border border-[#27272A] hover:border-zinc-500 transition-colors bg-[#0D0E12]"
              >
                <img src={f.url} alt={f.name} className="w-full h-24 object-cover" />
                <div className="px-2 py-1 text-[10px] text-zinc-300 truncate">{f.name}</div>
              </a>
            ) : (
              <a
                key={f.id}
                href={f.url}
                download={f.name}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#27272A] hover:border-zinc-500 bg-[#0D0E12] text-xs text-zinc-200"
              >
                <span className="flex items-center gap-2 truncate">
                  <FileText size={13} style={{ color: accentColor }} />
                  <span className="truncate">{f.name}</span>
                </span>
                <span className="text-[10px] font-mono text-zinc-500 shrink-0">Download</span>
              </a>
            )
          )}
        </div>
      );
    }

    case 'table_repeater': {
      const rows = Array.isArray(value) ? (value as Array<Record<string, unknown>>) : [];
      if (mode === 'table') {
        return (
          <span className="text-xs font-mono text-zinc-300">
            {rows.length} {rows.length === 1 ? 'row' : 'rows'}
          </span>
        );
      }
      const cols = field.config?.repeaterColumns || [];
      return (
        <div className="rounded-lg border border-[#27272A] overflow-x-auto bg-[#0D0E12]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#15171E] border-b border-[#27272A] text-zinc-400">
              <tr>
                {cols.map((c) => (
                  <th key={c.key} className="px-2.5 py-1.5 font-medium">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {rows.map((r, i) => (
                <tr key={i}>
                  {cols.map((c) => (
                    <td key={c.key} className="px-2.5 py-1.5 text-zinc-200">
                      {c.type === 'checkbox'
                        ? r[c.key]
                          ? 'Yes'
                          : 'No'
                        : String(r[c.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    case 'code_block':
      return mode === 'table' ? (
        <code className="px-1.5 py-0.5 rounded bg-black/50 border border-white/10 font-mono text-[11px] text-zinc-300 line-clamp-1 max-w-[200px]">
          {String(value)}
        </code>
      ) : (
        <pre className="p-3 rounded-xl bg-[#0A0B0E] border border-[#27272A] font-mono text-xs text-zinc-100 overflow-x-auto leading-relaxed">
          {String(value)}
        </pre>
      );

    case 'toggle_switch':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
            value === true
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              : 'bg-white/[0.04] text-zinc-400 border-white/10'
          }`}
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: value === true ? '#10B981' : '#71717A' }}
          />
          {value === true ? 'Enabled' : 'Disabled'}
        </span>
      );

    case 'color_picker':
      return (
        <span className="inline-flex items-center gap-2 text-xs font-mono text-zinc-200">
          <span
            className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
            style={{ backgroundColor: String(value) }}
          />
          <span>{String(value)}</span>
        </span>
      );

    case 'slider':
      return (
        <span className="text-xs font-mono text-zinc-200">
          {Number(value)} {field.config?.unitLabel || ''}
        </span>
      );

    case 'tags': {
      const list = Array.isArray(value) ? value.map(String) : [];
      const shown = mode === 'table' ? list.slice(0, 3) : list;
      return (
        <div className="flex flex-wrap items-center gap-1">
          {shown.map((t) => (
            <span
              key={t}
              className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border"
              style={{
                backgroundColor: `${accentColor}1C`,
                borderColor: `${accentColor}40`,
                color: '#F4F4F5',
              }}
            >
              {t}
            </span>
          ))}
          {mode === 'table' && list.length > 3 && (
            <span className="text-[10px] font-mono text-zinc-400">+{list.length - 3}</span>
          )}
        </div>
      );
    }

    case 'time':
      return <span className="text-xs font-mono text-zinc-200">{String(value)}</span>;

    case 'secret':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white/[0.05] border border-white/10 font-mono text-[11px] text-zinc-400">
          {'••••••••'}
        </span>
      );

    default:
      return <span className="text-xs text-zinc-300">{String(value)}</span>;
  }
};
