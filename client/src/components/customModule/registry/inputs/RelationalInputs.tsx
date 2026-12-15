import React, { useMemo } from 'react';
import { Calendar, Hash, Link2, User as UserIcon } from 'lucide-react';
import { AnimatedSelect, AnimatedMultiSelect, SelectOption } from '../../../settings/AnimatedSelect';
import { UserAvatar } from '../../../common/UserAvatar';
import { useOptionSource } from '../../../../hooks/useOptionSource';
import type {
  CustomFieldSchema,
  CustomModuleEntryDTO,
  ProjectUserLite,
  ResolvedReferenceMeta,
} from '../../../../types/customModule';
import { LiveMultiSelect, LiveSingleSelect } from './LiveOptionPickers';

interface RelationalInputProps {
  projectId: number;
  submoduleId: number;
  field: CustomFieldSchema;
  value: unknown;
  onChange: (val: unknown) => void;
  accentColor: string;
  disabled?: boolean;
  projectUsers: ProjectUserLite[];
  resolvedMetaMap?: Record<string, ResolvedReferenceMeta>;
}

export const UserPickerInput: React.FC<RelationalInputProps> = ({
  field,
  value,
  onChange,
  accentColor,
  disabled,
  projectUsers,
}) => {
  const allowMultiple = Boolean(field.config?.allowMultipleUsers);

  const options = useMemo<SelectOption[]>(
    () =>
      projectUsers.map((u) => ({
        value: String(u.id),
        label: u.name,
        sublabel: u.roleLabel,
        icon: <UserAvatar user={u} size="xs" />,
      })),
    [projectUsers]
  );

  if (allowMultiple) {
    const vals = Array.isArray(value)
      ? value.map(String)
      : value
      ? [String(value)]
      : [];
    return (
      <AnimatedMultiSelect
        values={vals}
        onChange={(next) => onChange(next)}
        options={options}
        placeholder={field.config?.placeholder || 'Select team members...'}
        accentColor={accentColor}
        disabled={disabled}
      />
    );
  }

  return (
    <AnimatedSelect
      value={value ? String(value) : ''}
      onChange={(next) => onChange(next || null)}
      options={options}
      placeholder={field.config?.placeholder || 'Select user...'}
      accentColor={accentColor}
      disabled={disabled}
    />
  );
};

export const ModuleLinkInput: React.FC<RelationalInputProps> = ({
  projectId,
  submoduleId,
  field,
  value,
  onChange,
  accentColor,
  disabled,
  resolvedMetaMap,
}) => {
  const targetSubmoduleId = field.config?.moduleLink?.targetSubmoduleId ?? null;
  const allowMultiple = Boolean(field.config?.moduleLink?.allowMultiple);

  const live = useOptionSource({
    projectId,
    submoduleId,
    targetSubmoduleIdOverride: targetSubmoduleId,
    enabled: !disabled && Boolean(targetSubmoduleId),
  });

  if (!targetSubmoduleId) {
    return (
      <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-[#27272A] bg-[#111216] text-xs text-zinc-500">
        <Link2 size={13} />
        <span>Choose a target module in Field Settings to enable linking.</span>
      </div>
    );
  }

  if (allowMultiple) {
    const values = Array.isArray(value)
      ? value.map(String)
      : value
      ? [String(value)]
      : [];
    return (
      <LiveMultiSelect
        values={values}
        onChange={(next) => onChange(next)}
        items={live.items}
        loading={live.loading}
        loadingMore={live.loadingMore}
        hasMore={live.hasMore}
        error={live.error}
        query={live.query}
        onQueryChange={live.setQuery}
        onLoadMore={live.loadMore}
        onRefresh={live.refresh}
        accentColor={accentColor}
        placeholder={field.config?.placeholder || 'Link items from target module...'}
        emptyText="No items found in linked module"
        disabled={disabled}
        resolvedMetaMap={resolvedMetaMap}
      />
    );
  }

  const singleVal = Array.isArray(value)
    ? value[0]
      ? String(value[0])
      : ''
    : value
    ? String(value)
    : '';

  return (
    <LiveSingleSelect
      value={singleVal}
      onChange={(next) => onChange(next || null)}
      items={live.items}
      loading={live.loading}
      loadingMore={live.loadingMore}
      hasMore={live.hasMore}
      error={live.error}
      query={live.query}
      onQueryChange={live.setQuery}
      onLoadMore={live.loadMore}
      onRefresh={live.refresh}
      accentColor={accentColor}
      placeholder={field.config?.placeholder || 'Select linked item...'}
      emptyText="No items found in linked module"
      disabled={disabled}
      resolvedMetaMap={resolvedMetaMap}
    />
  );
};

export const AutoReadonlyInput: React.FC<{
  field: CustomFieldSchema;
  entry?: CustomModuleEntryDTO | null;
  entryPrefix?: string;
}> = ({ field, entry, entryPrefix = 'CM' }) => {
  if (field.type === 'auto_id') {
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0E0F14] border border-[#27272A]/80 text-xs font-mono text-zinc-300">
        <Hash size={13} className="text-zinc-500" />
        <span>{entry?.entryKey || `${entryPrefix}-XXX (Auto-assigned on save)`}</span>
      </div>
    );
  }

  if (field.type === 'created_by') {
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0E0F14] border border-[#27272A]/80 text-xs text-zinc-300">
        {entry?.createdBy ? (
          <>
            <UserAvatar user={entry.createdBy} size="xs" />
            <span>{entry.createdBy.name}</span>
          </>
        ) : (
          <>
            <UserIcon size={13} className="text-zinc-500" />
            <span className="text-zinc-400">Current user (auto-recorded)</span>
          </>
        )}
      </div>
    );
  }

  const ts = field.type === 'created_at' ? entry?.createdAt : entry?.updatedAt;
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0E0F14] border border-[#27272A]/80 text-xs text-zinc-300">
      <Calendar size={13} className="text-zinc-500" />
      <span>
        {ts ? new Date(ts).toLocaleString() : 'Auto-stamped on save'}
      </span>
    </div>
  );
};
