import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { AnimatedSelect, SelectOption } from '../../../settings/AnimatedSelect';
import { ThemeColorPicker } from '../../../settings/ThemeColorPicker';
import type {
  CustomStaticOption,
  OptionSourceConfig,
  OptionSourceKind,
  ProjectRepoLite,
  ProjectSubmoduleLite,
} from '../../../../types/customModule';

interface OptionSourceEditorProps {
  value: OptionSourceConfig | undefined;
  onChange: (next: OptionSourceConfig) => void;
  projectSubmodules: ProjectSubmoduleLite[];
  projectRepos: ProjectRepoLite[];
  currentSubmoduleId: number;
  accentColor: string;
}

const SOURCE_OPTIONS: SelectOption[] = [
  { value: 'custom', label: 'Custom Options', sublabel: 'Define static options & colors' },
  { value: 'project_status', label: 'Project Status', sublabel: 'Live project workflow statuses' },
  { value: 'project_priority', label: 'Project Priority', sublabel: 'Live project priority levels' },
  { value: 'git_merge', label: 'Git Pull Requests / Merges', sublabel: 'PR # and title from repo' },
  { value: 'git_commit', label: 'Git Commits', sublabel: 'Short SHA and commit message' },
  { value: 'git_branch', label: 'Git Branches', sublabel: 'Live repository branches' },
  { value: 'submodule_items', label: 'Another Project Submodule', sublabel: 'Defects, Tasks, Custom...' },
];

const OPTION_COLORS = [
  '#8B5CF6',
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#EC4899',
  '#06B6D4',
  '#71717A',
];

export const OptionSourceEditor: React.FC<OptionSourceEditorProps> = ({
  value,
  onChange,
  projectSubmodules,
  projectRepos,
  currentSubmoduleId,
  accentColor,
}) => {
  const [editingColorIdx, setEditingColorIdx] = useState<number | null>(null);
  const source: OptionSourceConfig = value || { kind: 'custom', customOptions: [] };
  const customOptions: CustomStaticOption[] = source.customOptions || [];

  const updateKind = (kind: OptionSourceKind) => {
    onChange({
      kind,
      customOptions: kind === 'custom' ? customOptions : source.customOptions,
      targetSubmoduleId: kind === 'submodule_items' ? source.targetSubmoduleId ?? null : null,
      targetRepoId:
        kind === 'git_merge' || kind === 'git_commit' || kind === 'git_branch'
          ? source.targetRepoId ?? null
          : null,
    });
  };

  const addCustomOption = () => {
    const idx = customOptions.length;
    const next: CustomStaticOption = {
      id: `opt_${Date.now()}_${idx}`,
      label: `Option ${idx + 1}`,
      color: OPTION_COLORS[idx % OPTION_COLORS.length],
      position: idx,
    };
    onChange({
      ...source,
      kind: 'custom',
      customOptions: [...customOptions, next],
    });
  };

  const updateCustomOption = (idx: number, patch: Partial<CustomStaticOption>) => {
    const next = customOptions.map((o, i) => (i === idx ? { ...o, ...patch } : o));
    onChange({ ...source, kind: 'custom', customOptions: next });
  };

  const moveOption = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= customOptions.length) return;
    const copy = [...customOptions];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onChange({
      ...source,
      kind: 'custom',
      customOptions: copy.map((o, i) => ({ ...o, position: i })),
    });
  };

  const removeOption = (idx: number) => {
    onChange({
      ...source,
      kind: 'custom',
      customOptions: customOptions
        .filter((_, i) => i !== idx)
        .map((o, i) => ({ ...o, position: i })),
    });
  };

  const submoduleOptions: SelectOption[] = projectSubmodules
    .filter((s) => s.id !== currentSubmoduleId)
    .map((s) => ({
      value: String(s.id),
      label: s.name,
      sublabel: s.moduleName,
      group: s.moduleName,
    }));

  const repoOptions: SelectOption[] = [
    { value: '', label: 'All connected repositories', sublabel: 'Combine all project repos' },
    ...projectRepos.map((r) => ({
      value: String(r.id),
      label: r.name,
      sublabel: r.fullName,
    })),
  ];

  const hasLinkedRepo = projectRepos.length > 0;
  const computedSourceOptions: SelectOption[] = SOURCE_OPTIONS.map((opt) => {
    const isGitSource =
      opt.value === 'git_merge' || opt.value === 'git_commit' || opt.value === 'git_branch';
    if (isGitSource && !hasLinkedRepo) {
      return {
        ...opt,
        disabled: true,
        sublabel: 'Disabled — link a Git repository first',
      };
    }
    return opt;
  });

  return (
    <div className="space-y-3 pt-2 border-t border-white/[0.06]">
      <div>
        <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
          Option Source
        </label>
        <AnimatedSelect
          value={source.kind}
          onChange={(k) => updateKind(k as OptionSourceKind)}
          options={computedSourceOptions}
          accentColor={accentColor}
          dropdownMinWidth="w-full"
        />
        {!hasLinkedRepo &&
          (source.kind === 'git_merge' ||
            source.kind === 'git_commit' ||
            source.kind === 'git_branch') && (
            <p className="mt-1.5 text-[11px] text-amber-400">
              Git options are disabled because this project has no linked Git repository.
            </p>
          )}
      </div>

      {source.kind === 'custom' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-zinc-400">
              Custom Choices ({customOptions.length})
            </span>
            <button
              type="button"
              onClick={addCustomOption}
              className="inline-flex items-center gap-1 text-[11px] font-medium hover:brightness-125 cursor-pointer"
              style={{ color: accentColor }}
            >
              <Plus size={12} />
              <span>Add Option</span>
            </button>
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {customOptions.length === 0 ? (
              <div className="p-3 rounded-lg border border-dashed border-[#27272A] text-center text-[11px] text-zinc-500">
                No custom options yet. Click "Add Option" above.
              </div>
            ) : (
              customOptions.map((opt, idx) => (
                <div
                  key={opt.id}
                  className="flex items-center gap-1.5 p-1.5 rounded-lg bg-[#0D0E12] border border-[#27272A]"
                >
                  <button
                    type="button"
                    onClick={() => setEditingColorIdx(idx)}
                    className="w-6 h-6 rounded-md border border-white/20 hover:scale-105 transition-transform cursor-pointer shrink-0"
                    style={{ backgroundColor: opt.color || '#8B5CF6' }}
                    title="Pick option color"
                  />
                  <input
                    type="text"
                    value={opt.label}
                    onChange={(e) => updateCustomOption(idx, { label: e.target.value })}
                    placeholder="Option label"
                    className="flex-1 min-w-0 px-2 py-1 bg-[#14161D] border border-[#27272A] rounded text-xs text-zinc-100 outline-none focus:border-zinc-500"
                  />
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveOption(idx, -1)}
                    className="p-1 text-zinc-500 hover:text-white disabled:opacity-30 cursor-pointer"
                    title="Move up"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === customOptions.length - 1}
                    onClick={() => moveOption(idx, 1)}
                    className="p-1 text-zinc-500 hover:text-white disabled:opacity-30 cursor-pointer"
                    title="Move down"
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeOption(idx)}
                    className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                    title="Remove"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {(source.kind === 'git_merge' ||
        source.kind === 'git_commit' ||
        source.kind === 'git_branch') && (
        <div>
          <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
            Repository Scope
          </label>
          <AnimatedSelect
            value={source.targetRepoId ? String(source.targetRepoId) : ''}
            onChange={(val) =>
              onChange({ ...source, targetRepoId: val ? Number(val) : null })
            }
            options={repoOptions}
            accentColor={accentColor}
            dropdownMinWidth="w-full"
          />
        </div>
      )}

      {source.kind === 'submodule_items' && (
        <div>
          <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
            Source Submodule
          </label>
          <AnimatedSelect
            value={source.targetSubmoduleId ? String(source.targetSubmoduleId) : ''}
            onChange={(val) =>
              onChange({ ...source, targetSubmoduleId: val ? Number(val) : null })
            }
            options={submoduleOptions}
            placeholder="Pick a project submodule..."
            accentColor={accentColor}
            dropdownMinWidth="w-full"
          />
          <p className="text-[11px] text-zinc-500 mt-1">
            Entries from this submodule will load live with stable IDs and current names.
          </p>
        </div>
      )}

      {editingColorIdx !== null && customOptions[editingColorIdx] && (
        <div
          className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
          onClick={() => setEditingColorIdx(null)}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm">
            <ThemeColorPicker
              initialHex={customOptions[editingColorIdx].color || '#8B5CF6'}
              initialName={customOptions[editingColorIdx].label}
              onConfirm={({ hex }) => {
                updateCustomOption(editingColorIdx, { color: hex });
                setEditingColorIdx(null);
              }}
              onCancel={() => setEditingColorIdx(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
