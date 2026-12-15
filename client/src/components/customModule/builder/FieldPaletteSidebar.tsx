import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { FIELD_CATEGORIES, FieldRegistryDefinition } from '../registry/fieldRegistry';
import type { CustomFieldType } from '../../../types/customModule';

interface FieldPaletteSidebarProps {
  onAddField: (type: CustomFieldType) => void;
  accentColor: string;
}

export const FieldPaletteSidebar: React.FC<FieldPaletteSidebarProps> = ({
  onAddField,
  accentColor,
}) => {
  const [search, setSearch] = useState('');

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return FIELD_CATEGORIES;
    return FIELD_CATEGORIES.map((cat) => ({
      ...cat,
      items: cat.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      ),
    })).filter((cat) => cat.items.length > 0);
  }, [search]);

  return (
    <div className="flex flex-col h-full bg-[#101218] border border-[#27272A] rounded-2xl overflow-hidden">
      <div className="p-3 border-b border-[#27272A] space-y-2.5 bg-[#12141C]">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
            Field Library
          </h3>
          <span className="text-[10px] font-mono text-zinc-500">38 components</span>
        </div>
        <div className="relative">
          <Search
            size={13}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a field type..."
            className="w-full pl-8 pr-3 py-1.5 bg-[#0B0C10] border border-[#27272A] rounded-lg text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-zinc-500"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-4 scrollbar-thin scrollbar-thumb-zinc-800">
        {filteredCategories.map((cat) => (
          <div key={cat.name} className="space-y-1.5">
            <div className="px-1.5 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              {cat.name}
            </div>
            <div className="space-y-1">
              {cat.items.map((def: FieldRegistryDefinition) => {
                const Icon = def.icon;
                return (
                  <button
                    key={def.type}
                    type="button"
                    onClick={() => onAddField(def.type)}
                    className="group w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-transparent hover:border-[#27272A] bg-white/[0.02] hover:bg-white/[0.05] text-left transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border border-white/[0.07] bg-[#161822]"
                        style={{ color: accentColor }}
                      >
                        <Icon size={14} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-zinc-100 truncate">
                          {def.label}
                        </div>
                        <div className="text-[10px] text-zinc-500 truncate">
                          {def.description}
                        </div>
                      </div>
                    </div>
                    <Plus
                      size={13}
                      className="text-zinc-600 group-hover:text-white shrink-0 transition-colors"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
