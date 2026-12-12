import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Globe, History, Loader2, Lock, Plus, RefreshCw, Wrench, X } from 'lucide-react';
import { releaseOpsService } from '../../../services/releaseOps.service';
import { useAccentTheme } from '../../../services/accentTheme.service';
import { useToast } from '../../../context/ToastContext';
import { AnimatedSelect, type SelectOption } from '../../../components/settings/AnimatedSelect';
import { toDateInputValue } from './ReleaseOpsBadges';
import type { ChangelogEntryItem, ReleaseOpsMetaData } from '../../../types/releaseOps';

interface ChangelogModalProps {
  projectId: number;
  projectSubmoduleId?: number;
  isOpen: boolean;
  editingEntry?: ChangelogEntryItem | null;
  meta: ReleaseOpsMetaData;
  onClose: () => void;
  onSaved: (saved: ChangelogEntryItem) => void;
}

export const ChangelogModal: React.FC<ChangelogModalProps> = ({
  projectId,
  projectSubmoduleId,
  isOpen,
  editingEntry,
  meta,
  onClose,
  onSaved,
}) => {
  const { accentColor, contrastTextColor } = useAccentTheme();
  const { toast } = useToast();

  const [version, setVersion] = useState('');
  const [releaseId, setReleaseId] = useState('');
  const [entryDate, setEntryDate] = useState('');
  const [changeType, setChangeType] = useState<'Added' | 'Fixed' | 'Changed'>('Added');
  const [visibility, setVisibility] = useState<'Public' | 'Internal'>('Public');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    if (editingEntry) {
      setVersion(editingEntry.version || '');
      setReleaseId(editingEntry.releaseId ? String(editingEntry.releaseId) : '');
      setEntryDate(toDateInputValue(editingEntry.entryDate));
      setChangeType(editingEntry.changeType || 'Added');
      setVisibility(editingEntry.visibility || 'Public');
      setDescription(editingEntry.description || '');
    } else {
      setVersion(meta.releases[0]?.version || '');
      setReleaseId(meta.releases[0] ? String(meta.releases[0].id) : '');
      setEntryDate(toDateInputValue(new Date().toISOString()));
      setChangeType('Added');
      setVisibility('Public');
      setDescription('');
    }
  }, [isOpen, editingEntry, meta.releases]);

  const releasePickerOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: 'Custom / Unlinked Version', sublabel: 'Type version below' },
      ...meta.releases.map((r) => ({
        value: String(r.id),
        label: `${r.version} (${r.releaseKey})`,
        sublabel: r.status,
      })),
    ],
    [meta.releases]
  );

  const handleReleasePick = (val: string) => {
    setReleaseId(val);
    if (val) {
      const found = meta.releases.find((r) => String(r.id) === val);
      if (found) setVersion(found.version);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!version.trim() || !description.trim()) {
      toast.error('Version and Description are required');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        version: version.trim(),
        releaseId: releaseId ? Number(releaseId) : null,
        entryDate: entryDate ? new Date(`${entryDate}T00:00:00`).toISOString() : new Date().toISOString(),
        changeType,
        visibility,
        description: description.trim(),
        ...(editingEntry ? {} : { projectSubmoduleId: projectSubmoduleId ?? null }),
      };

      const res = editingEntry
        ? await releaseOpsService.updateChangelog(projectId, editingEntry.id, payload)
        : await releaseOpsService.createChangelog(projectId, payload);

      if (res.success && res.data) {
        toast.success(
          editingEntry ? `Updated ${res.data.entryKey}` : `Added changelog entry ${res.data.entryKey}`
        );
        onSaved(res.data);
        onClose();
      } else {
        toast.error(res.error || 'Failed to save changelog entry');
      }
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[75] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm cursor-pointer"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="fixed inset-y-0 right-0 z-[75] w-full max-w-xl bg-[#0F1117] border-l border-[#27272A] shadow-2xl flex flex-col h-full overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#27272A] bg-[#13151D] shrink-0">
              <div className="min-w-0 pr-3">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-4 rounded-full shrink-0" style={{ backgroundColor: accentColor }} />
                  <h2 className="text-sm sm:text-base font-bold text-white truncate">
                    {editingEntry ? `Edit ${editingEntry.entryKey}` : 'Add Changelog Entry'}
                  </h2>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                  Document a public or internal Added, Fixed, or Changed item for a release version.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-mono text-zinc-400 bg-white/[0.05] border border-white/10">
                  ESC
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <form
              id="changelog-form"
              onSubmit={(e) => void handleSubmit(e)}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-5 scrollbar-thin scrollbar-thumb-zinc-700"
            >
              {meta.releases.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-200">Link Release (optional)</label>
                  <AnimatedSelect
                    options={releasePickerOptions}
                    value={releaseId}
                    onChange={handleReleasePick}
                    accentColor={accentColor}
                    dropdownMinWidth="w-full"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-200">
                    Version <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder="e.g. v1.4.0"
                    className="w-full bg-[#14161F] border border-[#27272A] rounded-xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-200">Date</label>
                  <input
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full bg-[#14161F] border border-[#27272A] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-zinc-500"
                  />
                </div>
              </div>

              {/* Type Selector (Added / Fixed / Changed) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-200">
                  Change Type <span className="text-red-400">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {([
                    { key: 'Added', desc: 'New features', icon: Plus, color: '#10B981' },
                    { key: 'Fixed', desc: 'Bug fixes', icon: Wrench, color: '#F43F5E' },
                    { key: 'Changed', desc: 'Updates & tweaks', icon: RefreshCw, color: '#06B6D4' },
                  ] as const).map((item) => {
                    const active = changeType === item.key;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setChangeType(item.key)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'text-white shadow-sm'
                            : 'bg-[#14161F] border-[#27272A] text-zinc-400 hover:text-zinc-200'
                        }`}
                        style={
                          active
                            ? { backgroundColor: `${item.color}18`, borderColor: `${item.color}65` }
                            : undefined
                        }
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-xs">
                          <Icon className="w-3.5 h-3.5" style={{ color: item.color }} />
                          <span>{item.key}</span>
                        </div>
                        <div className="text-[10px] text-zinc-400 mt-0.5">{item.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Audience / Visibility */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-200">Visibility</label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setVisibility('Public')}
                    className={`p-3 rounded-xl border flex items-center gap-2.5 text-left cursor-pointer transition-all ${
                      visibility === 'Public'
                        ? 'bg-indigo-500/15 border-indigo-500/45 text-white'
                        : 'bg-[#14161F] border-[#27272A] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Globe className="w-4 h-4 text-indigo-400 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold">Public</div>
                      <div className="text-[10px] text-zinc-400">Customer-facing release changelog</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibility('Internal')}
                    className={`p-3 rounded-xl border flex items-center gap-2.5 text-left cursor-pointer transition-all ${
                      visibility === 'Internal'
                        ? 'bg-zinc-700/30 border-zinc-500 text-white'
                        : 'bg-[#14161F] border-[#27272A] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Lock className="w-4 h-4 text-zinc-300 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold">Internal</div>
                      <div className="text-[10px] text-zinc-400">Team-only technical notes</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-200">
                  Description <span className="text-red-400">*</span>
                </label>
                <textarea
                  rows={5}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what was added, fixed, or changed in this version..."
                  className="w-full bg-[#14161F] border border-[#27272A] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500 resize-y"
                />
              </div>
            </form>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#27272A] bg-[#13151D] flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="changelog-form"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold shadow-md hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: accentColor, color: contrastTextColor }}
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <History className="w-3.5 h-3.5" />}
                <span>{saving ? 'Saving...' : editingEntry ? 'Update Entry' : 'Save Changelog Entry'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
