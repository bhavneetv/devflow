import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Globe,
  GripHorizontal,
  Lock,
  Plus,
  RotateCcw,
  Sparkles,
  Wrench,
  XCircle,
  ArrowRight,
  Rocket,
  UploadCloud,
  RefreshCw,
} from 'lucide-react';

export function formatReleaseDate(date?: string | null): string {
  if (!date) return '—';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatReleaseDateTime(date?: string | null): string {
  if (!date) return '—';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function toDateInputValue(date?: string | null): string {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toDateTimeLocalValue(date?: string | null): string {
  const d = date ? new Date(date) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const ReleaseStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const styles: Record<string, string> = {
    Planned: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
    'In Progress': 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    'Ready for Release': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Released: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    'Rolled Back': 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    Cancelled: 'bg-zinc-600/15 text-zinc-400 border-zinc-600/30',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${
        styles[status] || styles.Planned
      }`}
    >
      {status}
    </span>
  );
};

export const DeploymentStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const styles: Record<string, string> = {
    Pending: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
    'In Progress': 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    Success: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    Failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    'Rolled Back': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${
        styles[status] || styles.Pending
      }`}
    >
      {status}
    </span>
  );
};

export const EnvironmentBadge: React.FC<{ environment: string }> = ({ environment }) => {
  const lower = environment.toLowerCase();
  const cls = lower.includes('prod')
    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
    : lower.includes('stag')
    ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
    : lower.includes('qa')
    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
    : lower.includes('uat')
    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
    : 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30';

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${cls}`}
    >
      {environment}
    </span>
  );
};

export const ChangelogTypeBadge: React.FC<{ type: string }> = ({ type }) => {
  const map: Record<string, { cls: string; icon: React.ReactNode }> = {
    Added: {
      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      icon: <Plus className="w-2.5 h-2.5" />,
    },
    Fixed: {
      cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      icon: <Wrench className="w-2.5 h-2.5" />,
    },
    Changed: {
      cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
      icon: <RefreshCw className="w-2.5 h-2.5" />,
    },
  };
  const item = map[type] || {
    cls: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
    icon: <Sparkles className="w-2.5 h-2.5" />,
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${item.cls}`}
    >
      {item.icon}
      {type}
    </span>
  );
};

export const ChangelogVisibilityBadge: React.FC<{ visibility: string }> = ({ visibility }) => {
  const isPublic = visibility === 'Public';
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium border whitespace-nowrap ${
        isPublic
          ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
          : 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30'
      }`}
    >
      {isPublic ? <Globe className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
      {visibility}
    </span>
  );
};

export interface LifecyclePhaseItem {
  name: string;
  color: string;
  icon: any;
}

export const RELEASE_PHASES: LifecyclePhaseItem[] = [
  { name: 'Planned', color: '#71717A', icon: Clock },
  { name: 'In Progress', color: '#3B82F6', icon: RefreshCw },
  { name: 'Ready for Release', color: '#F59E0B', icon: Sparkles },
  { name: 'Released', color: '#10B981', icon: Rocket },
];

export const DEPLOYMENT_PHASES: LifecyclePhaseItem[] = [
  { name: 'Pending', color: '#71717A', icon: Clock },
  { name: 'In Progress', color: '#3B82F6', icon: UploadCloud },
  { name: 'Success', color: '#10B981', icon: CheckCircle2 },
];

export const LifecyclePhaseSlider: React.FC<{
  phases: LifecyclePhaseItem[];
  currentStatus: string;
  terminalStatuses?: string[];
  disabled?: boolean;
  accentColor: string;
  labelPrefix?: string;
  onSelectStatus: (status: string) => void;
  secondaryActions?: Array<{
    label: string;
    status: string;
    tone: 'rose' | 'amber' | 'zinc';
    icon?: any;
  }>;
}> = ({
  phases,
  currentStatus,
  disabled = false,
  accentColor,
  labelPrefix = 'Phase',
  onSelectStatus,
  secondaryActions = [],
}) => {
  const railRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const hoverIdxRef = useRef<number | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const currentIdx = useMemo(() => {
    const idx = phases.findIndex((p) => p.name.toLowerCase() === currentStatus.toLowerCase());
    return idx >= 0 ? idx : 0;
  }, [phases, currentStatus]);

  const activeIdx = isDragging && hoverIdx !== null ? hoverIdx : currentIdx;
  const activePhase = phases[activeIdx];
  const nextPhase = currentIdx < phases.length - 1 ? phases[currentIdx + 1] : null;
  const restPercent = phases.length > 1 ? (currentIdx / (phases.length - 1)) * 100 : 100;
  const phaseColor = activePhase?.color || accentColor;

  const applyDomPosition = (percent: number, color: string) => {
    if (fillRef.current) {
      fillRef.current.style.width = `${percent}%`;
      fillRef.current.style.backgroundColor = color;
    }
    if (handleRef.current) {
      handleRef.current.style.left = `${percent}%`;
      handleRef.current.style.backgroundColor = color;
      handleRef.current.style.boxShadow = `0 0 12px ${color}88`;
    }
  };

  useEffect(() => {
    if (!isDraggingRef.current) {
      applyDomPosition(restPercent, phases[currentIdx]?.color || accentColor);
    }
  }, [restPercent, currentIdx, phases, accentColor]);

  const calcIdxFromPointer = (clientX: number) => {
    if (!railRef.current || phases.length <= 1) return { percent: 100, idx: 0 };
    const rect = railRef.current.getBoundingClientRect();
    const raw = (clientX - rect.left) / Math.max(1, rect.width);
    const clamped = Math.max(0, Math.min(1, raw));
    const idx = Math.round(clamped * (phases.length - 1));
    return { percent: clamped * 100, idx };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    setIsDragging(true);
    const { percent, idx } = calcIdxFromPointer(e.clientX);
    hoverIdxRef.current = idx;
    setHoverIdx(idx);
    applyDomPosition(percent, phases[idx]?.color || accentColor);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || disabled) return;
    const { percent, idx } = calcIdxFromPointer(e.clientX);
    if (hoverIdxRef.current !== idx) {
      hoverIdxRef.current = idx;
      setHoverIdx(idx);
    }
    applyDomPosition(percent, phases[idx]?.color || accentColor);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    isDraggingRef.current = false;
    const targetIdx = hoverIdxRef.current;
    hoverIdxRef.current = null;
    setIsDragging(false);
    setHoverIdx(null);

    if (targetIdx !== null && phases[targetIdx]) {
      const targetPhase = phases[targetIdx];
      const snappedPercent = phases.length > 1 ? (targetIdx / (phases.length - 1)) * 100 : 100;
      applyDomPosition(snappedPercent, targetPhase.color || accentColor);
      if (targetPhase.name !== currentStatus) {
        onSelectStatus(targetPhase.name);
      }
    } else {
      applyDomPosition(restPercent, phaseColor);
    }
  };

  const NextIcon = nextPhase ? nextPhase.icon : CheckCircle2;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          disabled={disabled || !nextPhase}
          onClick={() => nextPhase && onSelectStatus(nextPhase.name)}
          className="flex-1 min-w-[200px] group relative overflow-hidden rounded-xl px-4 py-3 flex items-center justify-between gap-3 border transition-all cursor-pointer disabled:opacity-65 disabled:cursor-default"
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
              <NextIcon size={16} />
            </span>
            <div className="text-left min-w-0">
              <span className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                {nextPhase ? `Click to Advance ${labelPrefix}` : `${labelPrefix} Status`}
              </span>
              <span className="block text-xs sm:text-sm font-semibold text-white truncate">
                {nextPhase ? `Move to ${nextPhase.name}` : `Current (${currentStatus})`}
              </span>
            </div>
          </div>
          {nextPhase && (
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#0A0B10] shrink-0 transition-transform group-hover:translate-x-0.5"
              style={{ backgroundColor: nextPhase.color }}
            >
              <span>Next</span>
              <ArrowRight size={13} />
            </span>
          )}
        </button>

        {secondaryActions
          .filter((a) => a.status !== currentStatus)
          .map((act) => {
            const ActIcon = act.icon || (act.tone === 'rose' ? XCircle : RotateCcw);
            const toneCls =
              act.tone === 'rose'
                ? 'border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                : act.tone === 'amber'
                ? 'border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                : 'border-zinc-700 bg-zinc-800/70 text-zinc-300 hover:bg-zinc-700';
            return (
              <button
                key={act.status}
                type="button"
                disabled={disabled}
                onClick={() => onSelectStatus(act.status)}
                className={`px-3.5 py-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${toneCls}`}
              >
                <ActIcon size={13} />
                <span>{act.label}</span>
              </button>
            );
          })}
      </div>

      {/* Slider Rail */}
      <div className="rounded-xl bg-[#0D0E14] border border-[#232531] px-3.5 py-3 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-mono">
          <span className="text-zinc-400 flex items-center gap-1.5">
            <GripHorizontal size={12} style={{ color: phaseColor }} />
            <span>
              {isDragging && activePhase
                ? `Drop onto "${activePhase.name}"`
                : `Drag slider to change ${labelPrefix.toLowerCase()}`}
            </span>
          </span>
          <span className="font-semibold" style={{ color: phaseColor }}>
            {activePhase?.name || currentStatus}
          </span>
        </div>

        <div className="px-2.5 pt-2 pb-1 select-none">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`relative py-2 touch-none ${
              disabled ? 'opacity-50 pointer-events-none' : 'cursor-grab active:cursor-grabbing'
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

              <div className="absolute inset-0 flex items-center justify-between pointer-events-none">
                {phases.map((phase, idx) => {
                  const isReached = idx <= activeIdx;
                  const isTarget = isDragging && hoverIdx === idx;
                  const isCurrent = phase.name === currentStatus && !isDragging;
                  return (
                    <div
                      key={phase.name}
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

          <div className="mt-1.5 flex items-center justify-between gap-1 overflow-x-auto">
            {phases.map((phase, idx) => {
              const isSelected = idx === activeIdx;
              const PhaseIcon = phase.icon;
              return (
                <button
                  key={phase.name}
                  type="button"
                  disabled={disabled}
                  onClick={() => phase.name !== currentStatus && onSelectStatus(phase.name)}
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium transition-colors truncate cursor-pointer ${
                    isSelected
                      ? 'text-white bg-[#1B1D27] border border-[#2F3242]'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <PhaseIcon size={10} style={{ color: isSelected ? phase.color : '#71717A' }} />
                  <span className="truncate">{phase.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
