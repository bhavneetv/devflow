import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Save, X } from 'lucide-react';
import { getFieldRegistryItem } from '../registry/fieldRegistry';
import { validateCustomEntryForm } from '../registry/fieldValidators';
import { customModuleService } from '../../../services/customModule.service';
import { getAccentContrastColor } from '../../../services/accentTheme.service';
import {
  CustomFieldSchema,
  CustomModuleEntryDTO,
  LAYOUT_FIELD_TYPES,
  ProjectUserLite,
  ResolvedReferenceMeta,
} from '../../../types/customModule';

interface DynamicEntryModalProps {
  projectId: number;
  submoduleId: number;
  entryPrefix: string;
  fields: CustomFieldSchema[];
  projectUsers: ProjectUserLite[];
  initialEntry?: CustomModuleEntryDTO | null;
  initialResolvedRefs?: Record<string, Record<string, ResolvedReferenceMeta>>;
  accentColor: string;
  onClose: () => void;
  onSaved: (saved: CustomModuleEntryDTO) => void;
}

export const DynamicEntryModal: React.FC<DynamicEntryModalProps> = ({
  projectId,
  submoduleId,
  entryPrefix,
  fields,
  projectUsers,
  initialEntry,
  initialResolvedRefs,
  accentColor,
  onClose,
  onSaved,
}) => {
  const [formData, setFormData] = useState<Record<string, unknown>>(() => ({
    ...(initialEntry?.data || {}),
  }));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const visibleFields = [...fields]
    .filter((f) => !f.isHidden)
    .sort((a, b) => a.position - b.position);

  const handleFieldChange = (field: CustomFieldSchema, nextVal: unknown) => {
    setFormData((prev) => ({ ...prev, [field.key]: nextVal }));
    if (fieldErrors[field.key]) {
      const def = getFieldRegistryItem(field.type);
      const err = def.validate(field, nextVal);
      setFieldErrors((prev) => {
        const copy = { ...prev };
        if (err) copy[field.key] = err;
        else delete copy[field.key];
        return copy;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateCustomEntryForm(visibleFields, formData);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitError('Please review the highlighted validation errors.');
      return;
    }

    setSaving(true);
    setSubmitError(null);
    const res = initialEntry
      ? await customModuleService.updateEntry(projectId, submoduleId, initialEntry.id, {
          data: formData,
        })
      : await customModuleService.createEntry(projectId, submoduleId, formData);

    setSaving(false);

    if (!res.success || !res.data) {
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      setSubmitError(res.error || 'Failed to save entry');
      return;
    }

    onSaved(res.data.entry);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="fixed inset-0 z-[9900] flex justify-end bg-black/65 backdrop-blur-xs"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <motion.div
        initial={{ x: '100%', opacity: 0.5 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: '100%', opacity: 0.5 }}
        transition={{ type: 'spring', damping: 28, stiffness: 280, mass: 0.85 }}
        className="relative w-full max-w-2xl h-full flex flex-col bg-[#101218] border-l border-[#27272A] shadow-2xl z-10 overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-[#27272A] bg-[#14161F]">
          <div>
            <h3 className="text-sm font-semibold text-white">
              {initialEntry ? `Edit ${initialEntry.entryKey}` : 'Create New Entry'}
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              {initialEntry
                ? initialEntry.title || 'Update fields below'
                : 'Fill out the schema-defined fields for this record'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {submitError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-300">
                {submitError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleFields.map((field) => {
                const def = getFieldRegistryItem(field.type);
                const isLayout = LAYOUT_FIELD_TYPES.has(field.type);
                const spanFull = isLayout || (field.width || 'full') === 'full';
                const err = fieldErrors[field.key];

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
                      value: formData[field.key],
                      onChange: (val) => handleFieldChange(field, val),
                      accentColor,
                      entry: initialEntry,
                      entryPrefix,
                      projectUsers,
                      resolvedMetaMap: initialResolvedRefs?.[field.key],
                    })}

                    {err ? (
                      <p className="text-[11px] text-red-400 mt-1">{err}</p>
                    ) : (
                      !isLayout &&
                      field.config?.helpText && (
                        <p className="text-[11px] text-zinc-500 mt-1">
                          {field.config.helpText}
                        </p>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="shrink-0 px-5 py-3.5 border-t border-[#27272A] bg-[#14161F] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#27272A] text-xs font-medium text-zinc-300 hover:bg-white/[0.06] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold hover:brightness-110 cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: accentColor,
                color: getAccentContrastColor(accentColor),
              }}
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{saving ? 'Saving...' : initialEntry ? 'Save Changes' : 'Create Entry'}</span>
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};
