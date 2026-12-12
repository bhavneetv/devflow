import React, { useState } from 'react';
import { Eye, Layers, Save, Settings2, SplitSquareHorizontal } from 'lucide-react';
import { getFieldRegistryItem } from '../registry/fieldRegistry';
import { getAccentContrastColor } from '../../../services/accentTheme.service';
import type {
  CustomFieldSchema,
  CustomFieldType,
  ProjectRepoLite,
  ProjectSubmoduleLite,
  ProjectUserLite,
} from '../../../types/customModule';
import { FieldPaletteSidebar } from './FieldPaletteSidebar';
import { BuilderCanvas } from './BuilderCanvas';
import { BuilderLivePreview } from './BuilderLivePreview';

interface CustomModuleBuilderProps {
  projectId: number;
  submoduleId: number;
  initialPrefix: string;
  initialFields: CustomFieldSchema[];
  projectSubmodules: ProjectSubmoduleLite[];
  projectRepos: ProjectRepoLite[];
  projectUsers: ProjectUserLite[];
  accentColor: string;
  saving: boolean;
  onSaveSchema: (prefix: string, fields: CustomFieldSchema[]) => Promise<void>;
  onCloseBuilder?: () => void;
}

export const CustomModuleBuilder: React.FC<CustomModuleBuilderProps> = ({
  projectId,
  submoduleId,
  initialPrefix,
  initialFields,
  projectSubmodules,
  projectRepos,
  projectUsers,
  accentColor,
  saving,
  onSaveSchema,
  onCloseBuilder,
}) => {
  const [prefix, setPrefix] = useState(initialPrefix || 'CM');
  const [fields, setFields] = useState<CustomFieldSchema[]>(
    () => [...initialFields].sort((a, b) => a.position - b.position)
  );
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(
    initialFields[0]?.id ?? null
  );
  const [mode, setMode] = useState<'split' | 'canvas' | 'preview'>('split');

  const selectedField = fields.find((f) => f.id === selectedFieldId) || null;

  const generateUniqueKey = (base: string): string => {
    const clean = base.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase() || 'field';
    const existing = new Set(fields.map((f) => f.key));
    if (!existing.has(clean)) return clean;
    let i = 2;
    while (existing.has(`${clean}_${i}`)) i++;
    return `${clean}_${i}`;
  };

  const handleAddField = (type: CustomFieldType) => {
    const def = getFieldRegistryItem(type);
    const uid = `fld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newField: CustomFieldSchema = {
      id: uid,
      key: generateUniqueKey(def.type),
      label: def.defaultLabel,
      type,
      position: fields.length,
      width: def.defaultWidth || 'full',
      isHidden: false,
      config: def.defaultConfig(),
    };
    setFields((prev) => [...prev, newField]);
    setSelectedFieldId(uid);
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= fields.length) return;
    const copy = [...fields];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setFields(copy.map((f, i) => ({ ...f, position: i })));
  };

  const handleDuplicate = (idx: number) => {
    const src = fields[idx];
    if (!src) return;
    const uid = `fld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const clone: CustomFieldSchema = {
      ...JSON.parse(JSON.stringify(src)),
      id: uid,
      key: generateUniqueKey(`${src.key}_copy`),
      label: `${src.label} Copy`,
      isTitleField: false,
    };
    const copy = [...fields];
    copy.splice(idx + 1, 0, clone);
    setFields(copy.map((f, i) => ({ ...f, position: i })));
    setSelectedFieldId(uid);
  };

  const handleToggleHidden = (idx: number) => {
    setFields((prev) =>
      prev.map((f, i) => (i === idx ? { ...f, isHidden: !f.isHidden } : f))
    );
  };

  const handleDelete = (idx: number) => {
    const removed = fields[idx];
    const next = fields.filter((_, i) => i !== idx).map((f, i) => ({ ...f, position: i }));
    setFields(next);
    if (removed && removed.id === selectedFieldId) {
      setSelectedFieldId(next[Math.min(idx, next.length - 1)]?.id ?? null);
    }
  };

  const handleUpdateSelected = (updated: CustomFieldSchema) => {
    setFields((prev) =>
      prev.map((f) => {
        if (f.id === updated.id) return updated;
        // Ensure at most one field holds isTitleField if user enabled it
        if (updated.isTitleField && f.isTitleField) {
          return { ...f, isTitleField: false };
        }
        return f;
      })
    );
  };

  const selectedDef = selectedField ? getFieldRegistryItem(selectedField.type) : null;

  return (
    <div className="space-y-4">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#101218] border border-[#27272A]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-zinc-400">Entry ID Prefix</span>
            <input
              type="text"
              maxLength={10}
              value={prefix}
              onChange={(e) =>
                setPrefix(e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase())
              }
              className="w-24 px-2.5 py-1 rounded-lg bg-[#0B0C10] border border-[#27272A] font-mono text-xs text-white uppercase outline-none focus:border-zinc-500"
            />
          </div>

          <div className="h-5 w-px bg-[#27272A] hidden sm:block" />

          <div className="flex items-center bg-[#0B0C10] border border-[#27272A] rounded-xl p-0.5">
            {(
              [
                { id: 'split', label: 'Split View', icon: SplitSquareHorizontal },
                { id: 'canvas', label: 'Schema Only', icon: Layers },
                { id: 'preview', label: 'Preview Only', icon: Eye },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    active ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon size={13} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onCloseBuilder && (
            <button
              type="button"
              onClick={onCloseBuilder}
              className="px-3.5 py-2 rounded-xl border border-[#27272A] bg-[#14161D] hover:bg-white/[0.06] text-xs font-medium text-zinc-200 cursor-pointer"
            >
              Back to Entries
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => onSaveSchema(prefix || 'CM', fields)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: accentColor,
              color: getAccentContrastColor(accentColor),
            }}
          >
            <Save size={14} />
            <span>{saving ? 'Saving Schema...' : 'Save Schema'}</span>
          </button>
        </div>
      </div>

      {/* Main 3-Pane Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Field Library */}
        <div className="lg:col-span-3 lg:h-[calc(100vh-280px)] lg:min-h-[540px]">
          <FieldPaletteSidebar onAddField={handleAddField} accentColor={accentColor} />
        </div>

        {/* Center: Canvas & Live Preview */}
        <div className="lg:col-span-5 space-y-4">
          {mode !== 'preview' && (
            <div className="p-3.5 rounded-2xl bg-[#101218] border border-[#27272A] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                  Form Schema ({fields.length} {fields.length === 1 ? 'field' : 'fields'})
                </h3>
                <span className="text-[11px] text-zinc-500">
                  Drag handle or arrows to reorder • Deleting keeps past entry data
                </span>
              </div>
              <BuilderCanvas
                fields={fields}
                selectedFieldId={selectedFieldId}
                onSelectField={setSelectedFieldId}
                onReorderFields={setFields}
                onMoveField={handleMove}
                onDuplicateField={handleDuplicate}
                onToggleHidden={handleToggleHidden}
                onDeleteField={handleDelete}
                accentColor={accentColor}
              />
            </div>
          )}

          {mode !== 'canvas' && (
            <BuilderLivePreview
              projectId={projectId}
              submoduleId={submoduleId}
              fields={fields}
              entryPrefix={prefix || 'CM'}
              projectUsers={projectUsers}
              accentColor={accentColor}
            />
          )}
        </div>

        {/* Right: Selected Field Settings */}
        <div className="lg:col-span-4">
          <div className="p-4 rounded-2xl bg-[#101218] border border-[#27272A] space-y-4">
            <div className="flex items-center gap-2 pb-2.5 border-b border-white/[0.06]">
              <Settings2 size={14} style={{ color: accentColor }} />
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                {selectedDef ? `${selectedDef.label} Settings` : 'Field Settings'}
              </h3>
            </div>

            {selectedField && selectedDef ? (
              selectedDef.renderSettings({
                field: selectedField,
                onChange: handleUpdateSelected,
                projectSubmodules,
                projectRepos,
                currentSubmoduleId: submoduleId,
                accentColor,
              })
            ) : (
              <div className="py-12 text-center text-xs text-zinc-500">
                Select any field in the Form Schema to customize its label, validation, options, or layout.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
