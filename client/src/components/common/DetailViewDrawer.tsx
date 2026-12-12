import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Archive,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleDot,
  Edit3,
  FileText,
  GitBranch,
  GitCommit,
  GripHorizontal,
  Loader2,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getAccentContrastColor, useAccentTheme } from '../../services/accentTheme.service';

export interface DetailStatusOption {
  value: string;
  label: string;
  color?: string;
  icon?: LucideIcon;
}

export interface DetailAuditLogItem {
  id: string | number;
  action: string;
  actorName?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  timestamp: string;
}

export interface DetailStatusWorkflow {
  statuses: DetailStatusOption[];
  currentStatus: string;
  onChangeStatus: (nextStatus: string) => Promise<void> | void;
  updating?: boolean;
  disabled?: boolean;
  labelPrefix?: string;
  onGoToNextStep?: () => Promise<void> | void;
  nextStepLabel?: string;
}

interface StatusPhaseSliderProps {
  workflow: DetailStatusWorkflow;
  accentColor: string;
}

const DEFAULT_PHASE_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];

const StatusPhaseSlider: React.FC<StatusPhaseSliderProps> = ({
  workflow,
  accentColor,
}) => {
  const { statuses, currentStatus, onChangeStatus, updating, disabled, labelPrefix = 'phase' } =
    workflow;
  const railRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const hoverIdxRef = useRef<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const normalized = statuses.map((s, idx) => ({
    ...s,
    color: s.color || (idx === statuses.length - 1 ? '#10B981' : DEFAULT_PHASE_COLORS[idx % DEFAULT_PHASE_COLORS.length]) || accentColor,
    icon: s.icon || CircleDot,
  }));

  const currentIdxRaw = normalized.findIndex(
    (s) => s.value.toLowerCase() === currentStatus.toLowerCase()
  );
  const currentIdx = currentIdxRaw >= 0 ? currentIdxRaw : 0;
  const activeIdx = isDragging && hoverIdx !== null ? hoverIdx : currentIdx;
  const activePhase = normalized[activeIdx] || normalized[0];
  const phaseColor = activePhase?.color || accentColor;

  const restPercent =
    normalized.length > 1 ? (currentIdx / (normalized.length - 1)) * 100 : 100;

  const nextPhase =
    currentIdx >= 0 && currentIdx < normalized.length - 1
      ? normalized[currentIdx + 1]
      : null;

  const computeFromClientX = (clientX: number) => {
    if (!railRef.current || normalized.length === 0) return null;
    const rect = railRef.current.getBoundingClientRect();
    const width = Math.max(rect.width, 1);
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / width));
    const idx =
      normalized.length > 1
        ? Math.min(normalized.length - 1, Math.max(0, Math.round(ratio * (normalized.length - 1))))
        : 0;
    return { percent: ratio * 100, idx };
  };

  const applyDomPosition = (percent: number, color: string) => {
    if (fillRef.current) {
      fillRef.current.style.width = `${percent}%`;
      fillRef.current.style.backgroundColor = color;
    }
    if (handleRef.current) {
      handleRef.current.style.left = `${percent}%`;
      handleRef.current.style.backgroundColor = color;
      handleRef.current.style.boxShadow = `0 0 14px ${color}99`;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || updating || normalized.length === 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    setIsDragging(true);
    const res = computeFromClientX(e.clientX);
    if (res) {
      const targetColor = normalized[res.idx]?.color || accentColor;
      applyDomPosition(res.percent, targetColor);
      hoverIdxRef.current = res.idx;
      setHoverIdx(res.idx);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const res = computeFromClientX(e.clientX);
    if (!res) return;
    const targetColor = normalized[res.idx]?.color || accentColor;
    applyDomPosition(res.percent, targetColor);
    if (res.idx !== hoverIdxRef.current) {
      hoverIdxRef.current = res.idx;
      setHoverIdx(res.idx);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const res = computeFromClientX(e.clientX);
    const targetIdx = res ? res.idx : hoverIdxRef.current;

    isDraggingRef.current = false;
    hoverIdxRef.current = null;
    setIsDragging(false);
    setHoverIdx(null);

    if (targetIdx !== null && targetIdx !== undefined && normalized[targetIdx]) {
      const targetPhase = normalized[targetIdx];
      const snappedPercent =
        normalized.length > 1 ? (targetIdx / (normalized.length - 1)) * 100 : 100;
      applyDomPosition(snappedPercent, targetPhase.color || accentColor);
      if (targetPhase.value.toLowerCase() !== currentStatus.toLowerCase()) {
        void onChangeStatus(targetPhase.value);
      }
    } else {
      applyDomPosition(restPercent, phaseColor);
    }
  };

  const NextIcon = nextPhase ? nextPhase.icon : CheckCircle2;

  return (
    <div className="space-y-2.5">
      {/* Click to Advance Phase / Go to Next Step Card */}
      <button
        type="button"
        disabled={disabled || updating || (!nextPhase && !workflow.onGoToNextStep)}
        onClick={() => {
          if (workflow.onGoToNextStep) {
            void workflow.onGoToNextStep();
          } else if (nextPhase) {
            void onChangeStatus(nextPhase.value);
          }
        }}
        className="w-full group relative overflow-hidden rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 border transition-all cursor-pointer disabled:opacity-65 disabled:cursor-default"
        style={{
          backgroundColor: nextPhase ? `${nextPhase.color}18` : 'rgba(16, 185, 129, 0.12)',
          borderColor: nextPhase ? `${nextPhase.color}55` : 'rgba(16, 185, 129, 0.45)',
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{
              backgroundColor: nextPhase ? `${nextPhase.color}28` : 'rgba(16, 185, 129, 0.25)',
              color: nextPhase ? nextPhase.color : '#34D399',
            }}
          >
            {updating ? <Loader2 size={15} className="animate-spin" /> : <NextIcon size={15} />}
          </span>
          <div className="text-left min-w-0">
            <span className="block text-[9.5px] font-mono uppercase tracking-wider text-zinc-400">
              {nextPhase ? 'Click to Advance Phase' : 'Current Phase'}
            </span>
            <span className="block text-xs font-semibold text-white truncate">
              {nextPhase ? `Move to ${nextPhase.label}` : `Completed (${activePhase?.label || currentStatus})`}
            </span>
          </div>
        </div>
        {nextPhase && (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-transform group-hover:translate-x-0.5"
            style={{
              backgroundColor: nextPhase.color,
              color: getAccentContrastColor(nextPhase.color),
            }}
          >
            <span>{workflow.nextStepLabel || 'Next Step'}</span>
            {updating ? <Loader2 size={12} className="animate-spin" /> : <ArrowRight size={12} />}
          </span>
        )}
      </button>

      {/* Drag Slider Rail */}
      <div className="rounded-xl bg-[#0D0E14] border border-[#232531] px-3.5 py-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-mono">
          <span className="text-zinc-400 flex items-center gap-1.5">
            <GripHorizontal size={12} style={{ color: phaseColor }} />
            <span>
              {updating
                ? `Updating ${labelPrefix}...`
                : isDragging && activePhase
                ? `Drop onto "${activePhase.label}"`
                : `Drag slider to change ${labelPrefix}`}
            </span>
          </span>
          <span className="font-semibold flex items-center gap-1" style={{ color: phaseColor }}>
            {updating && <Loader2 size={10} className="animate-spin" />}
            {activePhase?.label || currentStatus}
          </span>
        </div>

        <div className="px-2 pt-1.5 pb-0.5 select-none">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`relative py-2 touch-none ${
              disabled || updating ? 'opacity-55 pointer-events-none' : 'cursor-grab active:cursor-grabbing'
            }`}
          >
            <div ref={railRef} className="relative h-2.5 rounded-full bg-[#1C1E28]">
              <div
                ref={fillRef}
                className={`absolute inset-y-0 left-0 rounded-full ${
                  isDragging ? '' : 'transition-[width] duration-150 ease-out'
                }`}
                style={{
                  width: `${restPercent}%`,
                  backgroundColor: phaseColor,
                }}
              />

              {/* Stop dots */}
              <div className="absolute inset-0 flex items-center justify-between pointer-events-none">
                {normalized.map((phase, idx) => {
                  const isReached = idx <= activeIdx;
                  const isTarget = isDragging && hoverIdx === idx;
                  const isCurrent = idx === currentIdx && !isDragging;
                  return (
                    <div
                      key={phase.value}
                      className={`relative w-4 h-4 -mx-2 rounded-full border-2 flex items-center justify-center transition-transform ${
                        isTarget || isCurrent ? 'scale-125' : ''
                      }`}
                      style={{
                        backgroundColor: isReached ? phase.color : '#12141B',
                        borderColor: isReached ? '#0A0B10' : '#3F3F46',
                        boxShadow: isTarget ? `0 0 0 4px ${phase.color}40` : undefined,
                      }}
                    >
                      {idx < currentIdx && !isDragging && (
                        <Check size={8} className="text-[#0A0B10] stroke-[3]" />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Thumb Handle */}
              <div
                ref={handleRef}
                className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full border-2 border-white shadow-lg flex items-center justify-center pointer-events-none ${
                  isDragging ? 'scale-125' : 'transition-[left] duration-150 ease-out'
                }`}
                style={{
                  left: `${restPercent}%`,
                  backgroundColor: phaseColor,
                  boxShadow: `0 0 12px ${phaseColor}88`,
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#0A0B10]" />
              </div>
            </div>
          </div>

          {/* Clickable Phase Labels */}
          <div className="mt-1.5 flex items-center justify-between gap-1 overflow-x-auto">
            {normalized.map((phase, idx) => {
              const isSelected = idx === activeIdx;
              const PhaseIcon = phase.icon;
              return (
                <button
                  key={phase.value}
                  type="button"
                  disabled={disabled || updating}
                  onClick={() =>
                    phase.value.toLowerCase() !== currentStatus.toLowerCase() &&
                    void onChangeStatus(phase.value)
                  }
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors truncate cursor-pointer ${
                    isSelected
                      ? 'text-white bg-[#1B1D27] border border-[#2F3242]'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <PhaseIcon
                    size={10}
                    style={{ color: isSelected ? phase.color : '#71717A' }}
                  />
                  <span className="truncate">{phase.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export interface DetailViewDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  itemKey?: string;
  title: string;
  badges?: React.ReactNode;
  loading?: boolean;
  isArchived?: boolean;
  onEdit?: () => void;
  onArchive?: () => void;
  onDelete?: () => void;
  statusWorkflow?: DetailStatusWorkflow;
  detailsContent: React.ReactNode;
  auditLogs?: DetailAuditLogItem[];
  emptyAuditMessage?: string;
}

export const DetailViewDrawer: React.FC<DetailViewDrawerProps> = ({
  isOpen,
  onClose,
  itemKey,
  title,
  badges,
  loading = false,
  isArchived = false,
  onEdit,
  onArchive,
  onDelete,
  statusWorkflow,
  detailsContent,
  auditLogs = [],
  emptyAuditMessage = 'No audit log entries recorded yet.',
}) => {
  const { accentColor } = useAccentTheme();
  const [activeTab, setActiveTab] = useState<'details' | 'audit'>('details');

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('details');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-[#0F1117] border-l border-[#27272A] h-full flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#27272A] bg-[#12141B] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  {itemKey && (
                    <span
                      className="text-xs font-mono font-semibold"
                      style={{ color: accentColor }}
                    >
                      {itemKey}
                    </span>
                  )}
                  {badges}
                  {isArchived && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-zinc-500/20 text-zinc-300 border border-zinc-500/30">
                      Archived
                    </span>
                  )}
                </div>
                <h2 className="text-base font-bold text-white truncate mt-1">
                  {loading ? 'Loading...' : title}
                </h2>
              </div>

              {/* Icon-Only Action Buttons */}
              <div className="flex items-center gap-1.5 shrink-0">
                {!loading && onEdit && (
                  <button
                    type="button"
                    onClick={onEdit}
                    title="Edit"
                    aria-label="Edit"
                    className="w-8 h-8 rounded-xl bg-[#181A22] border border-[#27272A] text-zinc-300 hover:text-white hover:border-zinc-500 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
                {!loading && onArchive && (
                  <button
                    type="button"
                    onClick={onArchive}
                    title={isArchived ? 'Restore' : 'Archive'}
                    aria-label={isArchived ? 'Restore' : 'Archive'}
                    className="w-8 h-8 rounded-xl bg-[#181A22] border border-[#27272A] text-amber-300/90 hover:text-amber-200 hover:border-amber-500/50 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    {isArchived ? (
                      <RotateCcw className="w-3.5 h-3.5" />
                    ) : (
                      <Archive className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
                {!loading && onDelete && (
                  <button
                    type="button"
                    onClick={onDelete}
                    title="Delete"
                    aria-label="Delete"
                    className="w-8 h-8 rounded-xl bg-[#181A22] border border-[#27272A] text-red-400 hover:text-red-300 hover:border-red-500/50 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  title="Close"
                  aria-label="Close"
                  className="w-8 h-8 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Defect-style Drag Phase Slider + Advance Phase Card */}
            {!loading && statusWorkflow && statusWorkflow.statuses.length > 0 && (
              <div className="px-5 py-3 border-b border-[#27272A]/80 bg-[#101218] shrink-0">
                <StatusPhaseSlider workflow={statusWorkflow} accentColor={accentColor} />
              </div>
            )}

            {/* 2-Tab Bar: Details | Audit Log */}
            <div className="px-5 pt-2.5 border-b border-[#27272A] bg-[#11131A] flex items-center gap-2 shrink-0">
              {(
                [
                  { key: 'details', label: 'Details', icon: FileText },
                  {
                    key: 'audit',
                    label: `Audit Log${auditLogs.length > 0 ? ` (${auditLogs.length})` : ''}`,
                    icon: GitBranch,
                  },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.key;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`relative pb-2.5 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Icon
                      className="w-3.5 h-3.5"
                      style={active ? { color: accentColor } : undefined}
                    />
                    <span>{tab.label}</span>
                    {active && (
                      <motion.span
                        layoutId="detailViewTabUnderline"
                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        className="absolute left-0 right-0 bottom-0 h-0.5 rounded-full"
                        style={{ backgroundColor: accentColor }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {loading ? (
                <div className="space-y-3">
                  <div className="h-20 rounded-xl bg-[#13161B] animate-pulse" />
                  <div className="h-36 rounded-xl bg-[#13161B] animate-pulse" />
                </div>
              ) : activeTab === 'details' ? (
                <motion.div
                  key="details-tab"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16 }}
                  className="space-y-4"
                >
                  {detailsContent}
                </motion.div>
              ) : (
                <motion.div
                  key="audit-tab"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16 }}
                >
                  {auditLogs.length === 0 ? (
                    <div className="py-12 text-center space-y-2 rounded-xl border border-dashed border-[#27272A] bg-[#12141B]">
                      <GitBranch className="w-6 h-6 text-zinc-600 mx-auto" />
                      <p className="text-xs text-zinc-400">{emptyAuditMessage}</p>
                    </div>
                  ) : (
                    <div className="relative pl-6 space-y-4">
                      {/* Git-branch vertical trunk line */}
                      <div
                        className="absolute left-[11px] top-2 bottom-2 w-0.5 rounded-full"
                        style={{ backgroundColor: `${accentColor}35` }}
                      />
                      {auditLogs.map((log, idx) => (
                        <motion.div
                          key={log.id}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.16, delay: idx * 0.03 }}
                          className="relative"
                        >
                          {/* Branch Node Dot */}
                          <span
                            className="absolute -left-6 top-1.5 w-[22px] h-[22px] rounded-full border-2 bg-[#0F1117] flex items-center justify-center"
                            style={{ borderColor: accentColor }}
                          >
                            <GitCommit className="w-3 h-3" style={{ color: accentColor }} />
                          </span>

                          <div className="rounded-xl bg-[#13161D] border border-[#27272A] p-3 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-white truncate">
                                {log.actorName || 'System'}
                              </span>
                              <span className="text-[10.5px] font-mono text-zinc-500 shrink-0">
                                {log.timestamp}
                              </span>
                            </div>

                            <div className="text-xs text-zinc-300">{log.action}</div>

                            {(log.oldValue || log.newValue) && (
                              <div className="flex items-center gap-1.5 flex-wrap pt-0.5 text-[11px] font-mono">
                                {log.oldValue && (
                                  <span className="px-2 py-0.5 rounded bg-red-500/10 text-red-300 border border-red-500/20">
                                    {log.oldValue}
                                  </span>
                                )}
                                {log.oldValue && log.newValue && (
                                  <ArrowRight className="w-3 h-3 text-zinc-500" />
                                )}
                                {log.newValue && (
                                  <span
                                    className="px-2 py-0.5 rounded border"
                                    style={{
                                      backgroundColor: `${accentColor}18`,
                                      borderColor: `${accentColor}40`,
                                      color: accentColor,
                                    }}
                                  >
                                    {log.newValue}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
