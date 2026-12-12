import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Loader2, Save, Sliders, X } from 'lucide-react';
import { customModuleService } from '../../../services/customModule.service';
import { getAccentContrastColor } from '../../../services/accentTheme.service';
import { PageBranchLoader } from '../../common/TerminalModuleLoader';
import type { ProjectSubmodule } from '../../../types/module';
import type {
  CustomFieldSchema,
  CustomModuleViewConfig,
  CustomSummaryCard,
} from '../../../types/customModule';
import { CustomStructureBuilderPanel } from './CustomStructureBuilderPanel';

interface CustomInputsBuilderDrawerProps {
  projectId: number;
  submodule: ProjectSubmodule;
  accentColor: string;
  onClose: () => void;
  onSaved?: () => void;
}

export const CustomInputsBuilderDrawer: React.FC<CustomInputsBuilderDrawerProps> = ({
  projectId,
  submodule,
  accentColor,
  onClose,
  onSaved,
}) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [entryPrefix, setEntryPrefix] = useState('CM');
  const [fields, setFields] = useState<CustomFieldSchema[]>([]);
  const [summaryCards, setSummaryCards] = useState<CustomSummaryCard[]>([]);
  const [viewConfig, setViewConfig] = useState<CustomModuleViewConfig>({});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    customModuleService.getDefinition(projectId, submodule.id).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) {
        setEntryPrefix(res.data.definition.entryPrefix || 'CM');
        setFields(res.data.definition.fields || []);
        setSummaryCards(res.data.definition.summaryCards || []);
        setViewConfig(res.data.definition.viewConfig || {});
      } else {
        setError(res.error || 'Failed to load custom inputs definition');
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [projectId, submodule.id]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    const res = await customModuleService.saveDefinition(projectId, submodule.id, {
      entryPrefix: entryPrefix || undefined,
      fields,
      summaryCards,
      viewConfig,
    });
    setSaving(false);

    if (!res.success) {
      setError(res.error || 'Failed to save custom inputs');
      return;
    }

    onSaved?.();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <motion.div
        initial={{ x: '100%', opacity: 0.5 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: '100%', opacity: 0.5 }}
        transition={{ type: 'spring', damping: 28, stiffness: 280, mass: 0.85 }}
        className="relative w-full max-w-[1180px] h-full bg-[#0F1015] border-l border-[#27272A] shadow-2xl flex flex-col z-10"
      >
        {/* Minimal Focused Header: Submodule Title + Save + Close */}
        <div className="shrink-0 h-14 px-5 border-b border-[#27272A] flex items-center justify-between bg-[#121319]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
            >
              <Sliders size={14} />
            </div>
            <h2 className="text-sm font-semibold text-white truncate">
              {submodule.name}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={loading || saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold shadow-sm hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: accentColor,
                color: getAccentContrastColor(accentColor),
              }}
            >
              {saving ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save size={13} />
                  <span>Save Inputs</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-zinc-400 hover:text-white p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              title="Close (Esc)"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Spacious Inputs Studio Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-3 scrollbar-thin scrollbar-thumb-zinc-800">
          {error && (
            <div className="text-xs text-red-400 p-3 rounded-xl bg-red-500/10 border border-red-500/20 flex items-start gap-2">
              <AlertTriangle size={14} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="h-[60vh] flex items-center justify-center">
              <PageBranchLoader fullScreen={false} accentColor={accentColor} />
            </div>
          ) : (
            <CustomStructureBuilderPanel
              projectId={projectId}
              submoduleId={submodule.id}
              entryPrefix={entryPrefix}
              fields={fields}
              summaryCards={summaryCards}
              onChangePrefix={setEntryPrefix}
              onChangeFields={setFields}
              onChangeSummaryCards={setSummaryCards}
              viewConfig={viewConfig}
              onChangeViewConfig={setViewConfig}
              accentColor={accentColor}
              columnHeightClass="h-[calc(100vh-195px)] min-h-[480px]"
            />
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
