import React, { useState } from 'react';
import { getFieldRegistryItem } from '../registry/fieldRegistry';
import {
  CustomFieldSchema,
  LAYOUT_FIELD_TYPES,
  ProjectUserLite,
} from '../../../types/customModule';

interface BuilderLivePreviewProps {
  projectId: number;
  submoduleId: number;
  fields: CustomFieldSchema[];
  entryPrefix: string;
  projectUsers: ProjectUserLite[];
  accentColor: string;
}

export const BuilderLivePreview: React.FC<BuilderLivePreviewProps> = ({
  projectId,
  submoduleId,
  fields,
  entryPrefix,
  projectUsers,
  accentColor,
}) => {
  const [previewData, setPreviewData] = useState<Record<string, unknown>>({});
  const visibleFields = [...fields]
    .filter((f) => !f.isHidden)
    .sort((a, b) => a.position - b.position);

  return (
    <div className="p-4 rounded-2xl border border-[#27272A] bg-[#0E0F14] space-y-4">
      <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
        <div>
          <h4 className="text-xs font-semibold text-white uppercase tracking-wider">
            Live Entry Form Preview
          </h4>
          <p className="text-[11px] text-zinc-500 mt-0.5">
            Interactive preview reflecting your current field order & option sources
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPreviewData({})}
          className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-[11px] text-zinc-300 cursor-pointer"
        >
          Reset Sample
        </button>
      </div>

      {visibleFields.length === 0 ? (
        <p className="py-6 text-center text-xs text-zinc-500">
          Add or unhide fields to preview the entry form.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {visibleFields.map((field) => {
            const def = getFieldRegistryItem(field.type);
            const isLayout = LAYOUT_FIELD_TYPES.has(field.type);
            const spanFull = isLayout || (field.width || 'full') === 'full';

            return (
              <div
                key={field.id}
                className={spanFull ? 'md:col-span-2' : 'md:col-span-1'}
              >
                {!isLayout && (
                  <label className="block text-xs font-medium text-zinc-200 mb-1.5">
                    {field.label}
                    {field.config?.required && <span className="text-red-400 ml-1">*</span>}
                  </label>
                )}

                {def.renderInput({
                  projectId,
                  submoduleId,
                  field,
                  value: previewData[field.key],
                  onChange: (val) =>
                    setPreviewData((prev) => ({ ...prev, [field.key]: val })),
                  accentColor,
                  entryPrefix,
                  projectUsers,
                })}

                {!isLayout && field.config?.helpText && (
                  <p className="text-[11px] text-zinc-500 mt-1">{field.config.helpText}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
