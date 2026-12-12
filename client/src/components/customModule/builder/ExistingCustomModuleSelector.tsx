import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Eye,
  FolderKanban,
  Link2Off,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { customModuleService } from '../../../services/customModule.service';
import type { CustomModuleTemplateItem } from '../../../types/customModule';
import { BuilderLivePreview } from './BuilderLivePreview';

interface ExistingCustomModuleSelectorProps {
  projectId: number;
  selectedTemplate: CustomModuleTemplateItem | null;
  onSelectTemplate: (tpl: CustomModuleTemplateItem | null, incompatibleError?: string | null) => void;
  accentColor: string;
}

export const ExistingCustomModuleSelector: React.FC<ExistingCustomModuleSelectorProps> = ({
  projectId,
  selectedTemplate,
  onSelectTemplate,
  accentColor,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<CustomModuleTemplateItem[]>([]);
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'current_project' | 'organization'>('all');
  const [previewItem, setPreviewItem] = useState<CustomModuleTemplateItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    customModuleService.getLibrary(projectId).then((res) => {
      if (cancelled) return;
      if (res.success && Array.isArray(res.data)) {
        setItems(res.data);
      } else {
        setError(res.error || 'Failed to load custom modules');
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (scopeFilter === 'current_project' && item.scope !== 'current_project') return false;
      if (scopeFilter === 'organization' && item.scope === 'current_project') return false;
      if (!q) return true;
      return (
        item.submoduleName.toLowerCase().includes(q) ||
        item.projectTitle.toLowerCase().includes(q) ||
        item.moduleName.toLowerCase().includes(q) ||
        item.entryPrefix.toLowerCase().includes(q)
      );
    });
  }, [items, search, scopeFilter]);

  if (loading) {
    return (
      <div className="p-6 rounded-xl border border-[#27272A] bg-[#0B0C10] flex items-center justify-center gap-2 text-xs text-zinc-400">
        <Loader2 size={14} className="animate-spin" style={{ color: accentColor }} />
        <span>Loading custom modules across project & organization...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-3 rounded-xl border border-red-500/25 bg-red-500/10 text-xs text-red-300 flex items-center gap-2">
        <AlertTriangle size={14} />
        <span>{error}</span>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Scope tabs + Search */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center bg-[#0B0C10] border border-[#27272A] rounded-lg p-0.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'current_project', label: 'This Project' },
              { id: 'organization', label: 'Org & Other Projects' },
            ] as const
          ).map((tab) => {
            const active = scopeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScopeFilter(tab.id)}
                className={`px-2 py-1 rounded-md text-[10.5px] font-medium transition-colors cursor-pointer ${
                  active ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative flex-1 min-w-[160px]">
          <Search
            size={12}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search built modules..."
            className="w-full pl-7 pr-3 py-1.5 rounded-lg bg-[#0B0C10] border border-[#27272A] text-xs text-white placeholder-zinc-500 outline-none focus:border-zinc-500"
          />
        </div>
      </div>

      {/* Template Cards */}
      <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin scrollbar-thumb-zinc-800">
        {filtered.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-[#27272A] text-center text-xs text-zinc-500">
            No built custom modules found in this scope.
          </div>
        ) : (
          filtered.map((item) => {
            const isSelected = selectedTemplate?.submoduleId === item.submoduleId;
            const blocked = !item.compatible;

            return (
              <div
                key={item.submoduleId}
                onClick={() => {
                  if (blocked) {
                    onSelectTemplate(
                      null,
                      item.incompatibleReason ||
                        `Cannot use "${item.submoduleName}": linked module missing in this project.`
                    );
                    return;
                  }
                  onSelectTemplate(item, null);
                }}
                className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2.5 cursor-pointer ${
                  blocked
                    ? 'bg-red-950/10 border-red-500/25 opacity-85 hover:border-red-500/45'
                    : isSelected
                    ? 'bg-[#171923]'
                    : 'bg-[#0D0E13] border-[#27272A] hover:border-zinc-600'
                }`}
                style={
                  !blocked && isSelected
                    ? {
                        borderColor: accentColor,
                        boxShadow: `0 0 0 1px ${accentColor}40`,
                      }
                    : undefined
                }
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border border-white/[0.08] bg-[#14161F]"
                    style={{ color: blocked ? '#F87171' : accentColor }}
                  >
                    {item.scope === 'current_project' ? (
                      <FolderKanban size={14} />
                    ) : (
                      <Building2 size={14} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-semibold text-white truncate">
                        {item.submoduleName}
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-white/[0.06] font-mono text-[9.5px] text-zinc-300">
                        {item.entryPrefix}
                      </span>
                      <span className="text-[10px] text-zinc-500">
                        • {item.fields.length} inputs
                      </span>
                      {blocked && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-red-500/15 text-red-300 text-[9.5px] font-medium">
                          <Link2Off size={9} /> Link missing in this project
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-zinc-400 truncate mt-0.5">
                      {item.projectTitle} &rsaquo; {item.moduleName}
                    </div>
                    {blocked && item.incompatibleReason && (
                      <p className="text-[10px] text-red-300/90 mt-1 leading-snug">
                        {item.incompatibleReason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewItem(item);
                    }}
                    className="p-1.5 rounded-lg border border-[#27272A] bg-[#14161F] hover:bg-white/10 text-zinc-300 hover:text-white cursor-pointer"
                    title="Preview form inputs"
                  >
                    <Eye size={13} />
                  </button>
                  {isSelected && !blocked && (
                    <CheckCircle2 size={15} style={{ color: accentColor }} />
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Inputs Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-[9995] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setPreviewItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-[#11131A] border border-[#27272A] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#27272A] bg-[#14161F]">
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-white truncate flex items-center gap-2">
                  <Eye size={14} style={{ color: accentColor }} />
                  <span>{previewItem.submoduleName} — Inputs Preview</span>
                </h4>
                <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                  From {previewItem.projectTitle} &rsaquo; {previewItem.moduleName} ({previewItem.fields.length} fields, {previewItem.summaryCards.length} summary cards)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {!previewItem.compatible && previewItem.incompatibleReason && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-300 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <span>{previewItem.incompatibleReason}</span>
                </div>
              )}

              <BuilderLivePreview
                projectId={previewItem.projectId}
                submoduleId={previewItem.submoduleId}
                fields={previewItem.fields}
                entryPrefix={previewItem.entryPrefix}
                projectUsers={[]}
                accentColor={accentColor}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
