import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Link2, Loader2, UploadCloud, X } from 'lucide-react';
import { releaseOpsService } from '../../../services/releaseOps.service';
import { useAccentTheme } from '../../../services/accentTheme.service';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { AnimatedSelect, type SelectOption } from '../../../components/settings/AnimatedSelect';
import { UserAvatar } from '../../../components/common/UserAvatar';
import { toDateTimeLocalValue } from './ReleaseOpsBadges';
import type { DeploymentLogItem, ReleaseOpsMetaData } from '../../../types/releaseOps';

interface DeploymentModalProps {
  projectId: number;
  projectSubmoduleId?: number;
  isOpen: boolean;
  editingDeployment?: DeploymentLogItem | null;
  meta: ReleaseOpsMetaData;
  onClose: () => void;
  onSaved: (saved: DeploymentLogItem) => void;
}

const DEPLOYMENT_STATUS_OPTIONS: SelectOption[] = [
  { value: 'Pending', label: 'Pending', sublabel: 'Queued for deployment' },
  { value: 'In Progress', label: 'In Progress', sublabel: 'Pipeline running' },
  { value: 'Success', label: 'Success', sublabel: 'Deployed & verified healthy' },
  { value: 'Failed', label: 'Failed', sublabel: 'Deployment aborted or errored' },
  { value: 'Rolled Back', label: 'Rolled Back', sublabel: 'Reverted to previous stable build' },
];

export const DeploymentModal: React.FC<DeploymentModalProps> = ({
  projectId,
  projectSubmoduleId,
  isOpen,
  editingDeployment,
  meta,
  onClose,
  onSaved,
}) => {
  const { accentColor, contrastTextColor } = useAccentTheme();
  const { user } = useAuth();
  const { toast } = useToast();

  const [environment, setEnvironment] = useState('Staging');
  const [customEnvs, setCustomEnvs] = useState<string[]>([]);
  const [version, setVersion] = useState('');
  const [releaseId, setReleaseId] = useState('');
  const [deployedAt, setDeployedAt] = useState('');
  const [deployedById, setDeployedById] = useState('');
  const [status, setStatus] = useState('Success');
  const [rollbackLink, setRollbackLink] = useState('');
  const [notes, setNotes] = useState('');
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
    if (editingDeployment) {
      setEnvironment(editingDeployment.environment || 'Staging');
      setVersion(editingDeployment.version || '');
      setReleaseId(editingDeployment.releaseId ? String(editingDeployment.releaseId) : '');
      setDeployedAt(toDateTimeLocalValue(editingDeployment.deployedAt));
      setDeployedById(editingDeployment.deployedById ? String(editingDeployment.deployedById) : '');
      setStatus(editingDeployment.status || 'Success');
      setRollbackLink(editingDeployment.rollbackLink || '');
      setNotes(editingDeployment.notes || '');
    } else {
      setEnvironment('Staging');
      setVersion(meta.releases[0]?.version || '');
      setReleaseId(meta.releases[0] ? String(meta.releases[0].id) : '');
      setDeployedAt(toDateTimeLocalValue(new Date().toISOString()));
      setDeployedById(user?.id ? String(user.id) : '');
      setStatus('Success');
      setRollbackLink('');
      setNotes('');
    }
  }, [isOpen, editingDeployment, meta.releases, user?.id]);

  const environmentOptions: SelectOption[] = useMemo(() => {
    const defaults = ['Production', 'Staging', 'QA', 'UAT', 'Dev', 'Local'];
    const merged = Array.from(
      new Set([
        ...defaults,
        ...meta.environments.map((e) => e.name),
        ...customEnvs,
        ...(environment ? [environment] : []),
      ])
    );
    return merged.map((name) => ({ value: name, label: name }));
  }, [meta.environments, customEnvs, environment]);

  const releasePickerOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: 'Custom / Manual Version', sublabel: 'Enter version string below' },
      ...meta.releases.map((r) => ({
        value: String(r.id),
        label: `${r.version} (${r.releaseKey})`,
        sublabel: r.status,
      })),
    ],
    [meta.releases]
  );

  const memberOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: 'Unassigned', sublabel: 'Automated / system deploy' },
      ...meta.members.map((m) => ({
        value: String(m.id),
        label: m.name || m.email || `User #${m.id}`,
        sublabel: m.email || undefined,
        icon: <UserAvatar user={m} size="xs" />,
      })),
    ],
    [meta.members]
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
    if (!environment.trim() || !version.trim()) {
      toast.error('Environment and Version are required');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        environment: environment.trim(),
        version: version.trim(),
        releaseId: releaseId ? Number(releaseId) : null,
        deployedAt: deployedAt ? new Date(deployedAt).toISOString() : new Date().toISOString(),
        deployedById: deployedById ? Number(deployedById) : null,
        status,
        rollbackLink: rollbackLink.trim() || null,
        notes: notes.trim() || null,
        ...(editingDeployment ? {} : { projectSubmoduleId: projectSubmoduleId ?? null }),
      };

      const res = editingDeployment
        ? await releaseOpsService.updateDeployment(projectId, editingDeployment.id, payload)
        : await releaseOpsService.createDeployment(projectId, payload);

      if (res.success && res.data) {
        toast.success(
          editingDeployment ? `Updated ${res.data.deployKey}` : `Logged deployment ${res.data.deployKey}`
        );
        onSaved(res.data);
        onClose();
      } else {
        toast.error(res.error || 'Failed to save deployment log');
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
                    {editingDeployment ? `Edit ${editingDeployment.deployKey}` : 'Log Deployment'}
                  </h2>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                  Record what version was deployed, target environment, operator, status, and rollback reference.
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

            {/* Form Body */}
            <form
              id="deployment-form"
              onSubmit={(e) => void handleSubmit(e)}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-5 scrollbar-thin scrollbar-thumb-zinc-700"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-200">
                    Environment <span className="text-red-400">*</span>
                  </label>
                  <AnimatedSelect
                    options={environmentOptions}
                    value={environment}
                    onChange={setEnvironment}
                    accentColor={accentColor}
                    dropdownMinWidth="w-full"
                    onCreateOption={(name) => {
                      const clean = name.trim();
                      if (!clean) return;
                      setCustomEnvs((prev) => [...prev, clean]);
                      setEnvironment(clean);
                    }}
                    createOptionLabel={(name) => `Add environment "${name}"`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-200">Status</label>
                  <AnimatedSelect
                    options={DEPLOYMENT_STATUS_OPTIONS}
                    value={status}
                    onChange={setStatus}
                    accentColor={accentColor}
                    dropdownMinWidth="w-full"
                    dropdownAlign="right"
                  />
                </div>
              </div>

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
                    placeholder="e.g. v1.4.0 or build-842"
                    className="w-full bg-[#14161F] border border-[#27272A] rounded-xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-zinc-500 transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-200">Deployment Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    value={deployedAt}
                    onChange={(e) => setDeployedAt(e.target.value)}
                    className="w-full bg-[#14161F] border border-[#27272A] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-zinc-500 transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-200">Deployed By</label>
                <AnimatedSelect
                  options={memberOptions}
                  value={deployedById}
                  onChange={setDeployedById}
                  placeholder="Select operator"
                  accentColor={accentColor}
                  dropdownMinWidth="w-full"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-200 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Rollback Link</span>
                </label>
                <input
                  type="text"
                  value={rollbackLink}
                  onChange={(e) => setRollbackLink(e.target.value)}
                  placeholder="https://github.com/org/repo/actions/runs/... or previous tag v1.3.9"
                  className="w-full bg-[#14161F] border border-[#27272A] rounded-xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-zinc-500 transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-200">Notes</label>
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Deployment notes, infrastructure changes, DB migration status, or smoke-check results..."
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
                form="deployment-form"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold shadow-md hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: accentColor, color: contrastTextColor }}
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                <span>{saving ? 'Saving...' : editingDeployment ? 'Update Deployment' : 'Save Deployment Log'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
