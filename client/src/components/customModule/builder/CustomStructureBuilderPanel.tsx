import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Columns3,
  Edit3,
  Eye,
  Layers,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { getFieldRegistryItem } from '../registry/fieldRegistry';
import { customModuleService } from '../../../services/customModule.service';
import type {
  CustomFieldSchema,
  CustomFieldType,
  CustomModuleViewConfig,
  CustomSummaryCard,
  ProjectRepoLite,
  ProjectSubmoduleLite,
  ProjectUserLite,
} from '../../../types/customModule';
import { FieldPaletteSidebar } from './FieldPaletteSidebar';
import { BuilderCanvas } from './BuilderCanvas';
import { BuilderLivePreview } from './BuilderLivePreview';
import { IndexOrderPanel } from './IndexOrderPanel';
import { SummaryCardModal } from '../entries/SummaryCardModal';
import { SUMMARY_ICON_MAP } from '../entries/SummaryCardsRow';

export const DEFAULT_CUSTOM_FIELDS: CustomFieldSchema[] = [
  {
    id: 'fld_auto_id',
    key: 'entry_id',
    label: 'Entry ID',
    type: 'auto_id',
    position: 0,
    width: 'half',
    isHidden: false,
    config: {},
  },
  {
    id: 'fld_title',
    key: 'title',
    label: 'Title',
    type: 'short_text',
    position: 1,
    width: 'half',
    isHidden: false,
    isTitleField: true,
    config: {
      required: true,
      placeholder: 'Enter a descriptive title...',
    },
  },
];

export const DEFAULT_CUSTOM_SUMMARY_CARDS: CustomSummaryCard[] = [
  {
    id: 'card_total',
    title: 'Total Entries',
    icon: 'layers',
    color: '#8B5CF6',
    position: 0,
    calculation: 'total_count',
    targetFieldKey: null,
    clickFilter: null,
  },
];

interface CustomStructureBuilderPanelProps {
  projectId: number;
  submoduleId: number; // 0 when creating a new submodule before save
  entryPrefix: string;
  fields: CustomFieldSchema[];
  summaryCards: CustomSummaryCard[];
  onChangePrefix: (prefix: string) => void;
  onChangeFields: (fields: CustomFieldSchema[]) => void;
  onChangeSummaryCards: (cards: CustomSummaryCard[]) => void;
  viewConfig?: CustomModuleViewConfig;
  onChangeViewConfig?: (cfg: CustomModuleViewConfig) => void;
  accentColor: string;
  projectSubmodulesOverride?: ProjectSubmoduleLite[];
  columnHeightClass?: string;
}

export const CustomStructureBuilderPanel: React.FC<CustomStructureBuilderPanelProps> = ({
  projectId,
  submoduleId,
  entryPrefix,
  fields,
  summaryCards,
  onChangePrefix,
  onChangeFields,
  onChangeSummaryCards,
  viewConfig = {},
  onChangeViewConfig,
  accentColor,
  projectSubmodulesOverride,
  columnHeightClass = 'h-[440px]',
}) => {
  const [tab, setTab] = useState<'fields' | 'index' | 'preview' | 'cards'>('fields');
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(
    fields[0]?.id ?? null
  );
  const [projectSubmodules, setProjectSubmodules] = useState<ProjectSubmoduleLite[]>(
    projectSubmodulesOverride || []
  );
  const [projectRepos, setProjectRepos] = useState<ProjectRepoLite[]>([]);
  const [projectUsers, setProjectUsers] = useState<ProjectUserLite[]>([]);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<CustomSummaryCard | null>(null);

  useEffect(() => {
    let cancelled = false;
    customModuleService.getProjectMeta(projectId).then((res) => {
      if (cancelled || !res.success || !res.data) return;
      setProjectSubmodules(res.data.projectSubmodules || []);
      setProjectRepos(res.data.projectRepos || []);
      setProjectUsers(res.data.projectUsers || []);
    });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  useEffect(() => {
    if (!selectedFieldId && fields.length > 0) {
      setSelectedFieldId(fields[0].id);
    }
  }, [fields, selectedFieldId]);

  const selectedField = fields.find((f) => f.id === selectedFieldId) || null;
  const selectedDef = selectedField ? getFieldRegistryItem(selectedField.type) : null;

  const generateUniqueKey = (base: string): string => {
    const clean =
      base
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .toLowerCase() || 'field';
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
    onChangeFields([...fields, newField]);
    setSelectedFieldId(uid);
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= fields.length) return;
    const copy = [...fields];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onChangeFields(copy.map((f, i) => ({ ...f, position: i })));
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
    onChangeFields(copy.map((f, i) => ({ ...f, position: i })));
    setSelectedFieldId(uid);
  };

  const handleToggleHidden = (idx: number) => {
    onChangeFields(
      fields.map((f, i) => (i === idx ? { ...f, isHidden: !f.isHidden } : f))
    );
  };

  const handleDelete = (idx: number) => {
    const removed = fields[idx];
    const next = fields.filter((_, i) => i !== idx).map((f, i) => ({ ...f, position: i }));
    onChangeFields(next);
    if (removed && removed.id === selectedFieldId) {
      setSelectedFieldId(next[Math.min(idx, next.length - 1)]?.id ?? null);
    }
  };

  const handleUpdateSelected = (updated: CustomFieldSchema) => {
    onChangeFields(
      fields.map((f) => {
        if (f.id === updated.id) return updated;
        if (updated.isTitleField && f.isTitleField) {
          return { ...f, isTitleField: false };
        }
        return f;
      })
    );
  };

  return (
    <div className="space-y-3">
      {/* Subheader bar: Entry Prefix + Builder View Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#0B0C10] border border-[#27272A]">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-zinc-400">Entry ID Prefix</span>
          <input
            type="text"
            maxLength={10}
            value={entryPrefix}
            onChange={(e) =>
              onChangePrefix(
                e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase()
              )
            }
            placeholder="CM"
            className="w-20 px-2 py-1 rounded-lg bg-[#14161D] border border-[#27272A] font-mono text-xs text-white uppercase outline-none focus:border-zinc-500"
          />
        </div>

        <div className="flex items-center bg-[#14161D] border border-[#27272A] rounded-lg p-0.5">
          {(
            [
              { id: 'fields', label: `Fields (${fields.length})`, icon: Layers },
              { id: 'index', label: 'Index Order', icon: Columns3 },
              { id: 'preview', label: 'Live Preview', icon: Eye },
              { id: 'cards', label: `Summary Cards (${summaryCards.length})`, icon: BarChart3 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon size={12} style={active ? { color: accentColor } : undefined} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: Field Library + Form Schema Canvas + Field Settings */}
      {tab === 'fields' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          {/* Palette */}
          <div className={`lg:col-span-4 ${columnHeightClass}`}>
            <FieldPaletteSidebar onAddField={handleAddField} accentColor={accentColor} />
          </div>

          {/* Canvas */}
          <div className={`lg:col-span-4 ${columnHeightClass} overflow-y-auto p-3 rounded-2xl bg-[#0D0E13] border border-[#27272A] space-y-2.5 scrollbar-thin scrollbar-thumb-zinc-800`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-white uppercase tracking-wider">
                Form Fields
              </span>
              <span className="text-[10px] text-zinc-500">Drag or arrows to reorder</span>
            </div>
            <BuilderCanvas
              fields={fields}
              selectedFieldId={selectedFieldId}
              onSelectField={setSelectedFieldId}
              onReorderFields={onChangeFields}
              onMoveField={handleMove}
              onDuplicateField={handleDuplicate}
              onToggleHidden={handleToggleHidden}
              onDeleteField={handleDelete}
              accentColor={accentColor}
            />
          </div>

          {/* Inspector */}
          <div className={`lg:col-span-4 ${columnHeightClass} overflow-y-auto p-3.5 rounded-2xl bg-[#101218] border border-[#27272A] space-y-3 scrollbar-thin scrollbar-thumb-zinc-800`}>
            <div className="flex items-center gap-1.5 pb-2 border-b border-white/[0.06]">
              <Settings2 size={13} style={{ color: accentColor }} />
              <span className="text-[11px] font-semibold text-white uppercase tracking-wider">
                {selectedDef ? `${selectedDef.label} Settings` : 'Field Settings'}
              </span>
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
              <p className="py-10 text-center text-xs text-zinc-500">
                Select a field from Form Fields to configure its properties.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Index Column Order & Default Sort/Group */}
      {tab === 'index' && (
        <IndexOrderPanel
          fields={fields}
          viewConfig={viewConfig}
          onChangeViewConfig={(next) => onChangeViewConfig?.(next)}
          accentColor={accentColor}
        />
      )}

      {/* Tab 3: Live Form Preview */}
      {tab === 'preview' && (
        <BuilderLivePreview
          projectId={projectId}
          submoduleId={submoduleId}
          fields={fields}
          entryPrefix={entryPrefix || 'CM'}
          projectUsers={projectUsers}
          accentColor={accentColor}
        />
      )}

      {/* Tab 3: Summary Cards Config */}
      {tab === 'cards' && (
        <div className="p-3.5 rounded-2xl bg-[#0D0E13] border border-[#27272A] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-semibold text-white">Summary Cards Configuration</h4>
              <p className="text-[11px] text-zinc-500">
                Metric cards appear at the top of this submodule and filter entries when clicked.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingCard(null);
                setCardModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/10 text-white cursor-pointer"
            >
              <Plus size={13} style={{ color: accentColor }} />
              <span>Add Card</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {summaryCards.map((card, idx) => {
              const IconComp = SUMMARY_ICON_MAP[card.icon] || Layers;
              return (
                <div
                  key={card.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#12141C] border border-[#27272A]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${card.color || accentColor}20`,
                        color: card.color || accentColor,
                      }}
                    >
                      <IconComp size={15} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {card.title}
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate">
                        {card.calculation.replace(/_/g, ' ')}
                        {card.targetFieldKey ? ` • ${card.targetFieldKey}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        const copy = [...summaryCards];
                        const [m] = copy.splice(idx, 1);
                        copy.splice(idx - 1, 0, m);
                        onChangeSummaryCards(copy.map((c, i) => ({ ...c, position: i })));
                      }}
                      className="p-1 text-zinc-500 hover:text-white disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowLeft size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === summaryCards.length - 1}
                      onClick={() => {
                        const copy = [...summaryCards];
                        const [m] = copy.splice(idx, 1);
                        copy.splice(idx + 1, 0, m);
                        onChangeSummaryCards(copy.map((c, i) => ({ ...c, position: i })));
                      }}
                      className="p-1 text-zinc-500 hover:text-white disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowRight size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCard(card);
                        setCardModalOpen(true);
                      }}
                      className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <Edit3 size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeSummaryCards(
                          summaryCards
                            .filter((c) => c.id !== card.id)
                            .map((c, i) => ({ ...c, position: i }))
                        )
                      }
                      className="p-1 text-zinc-400 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {cardModalOpen && (
        <SummaryCardModal
          initialCard={editingCard}
          fields={fields}
          accentColor={accentColor}
          onClose={() => {
            setCardModalOpen(false);
            setEditingCard(null);
          }}
          onSave={(card) => {
            setCardModalOpen(false);
            setEditingCard(null);
            const exists = summaryCards.some((c) => c.id === card.id);
            const nextList = exists
              ? summaryCards.map((c) => (c.id === card.id ? card : c))
              : [...summaryCards, { ...card, position: summaryCards.length }];
            onChangeSummaryCards(nextList);
          }}
        />
      )}
    </div>
  );
};
