import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Check, Palette, Pipette, Plus, Sparkles, X } from 'lucide-react';
import {
  getAccentContrastColor,
  hexToHsv,
  hexToRgb,
  hsvToHex,
  isLightHexColor,
  isTooDarkAccentColor,
  normalizeHex,
} from '../../services/accentTheme.service';

interface ThemeColorPickerProps {
  initialHex: string;
  initialName?: string;
  onConfirm: (color: { hex: string; name: string }) => void;
  onCancel: () => void;
  onLivePreview?: (hex: string) => void;
}

const STUDIO_QUICK_TONES = [
  '#38BDF8',
  '#2DD4BF',
  '#FB7185',
  '#FACC15',
  '#E879F9',
  '#FB923C',
  '#A3E635',
  '#FFFFFF',
];

export const ThemeColorPicker: React.FC<ThemeColorPickerProps> = ({
  initialHex,
  initialName = '',
  onConfirm,
  onCancel,
  onLivePreview,
}) => {
  const safeInitialHex = normalizeHex(initialHex) || '#8B5CF6';
  const [hsv, setHsv] = useState<{ h: number; s: number; v: number }>(() =>
    hexToHsv(safeInitialHex)
  );
  const [hexInput, setHexInput] = useState<string>(safeInitialHex);
  const [colorName, setColorName] = useState<string>(initialName);

  const svCanvasRef = useRef<HTMLDivElement>(null);
  const hueBarRef = useRef<HTMLDivElement>(null);
  const draggingTargetRef = useRef<'sv' | 'hue' | null>(null);

  const activeHex = useMemo(() => hsvToHex(hsv.h, hsv.s, hsv.v), [hsv.h, hsv.s, hsv.v]);
  const rgb = useMemo(() => hexToRgb(activeHex), [activeHex]);
  const contrastText = useMemo(() => getAccentContrastColor(activeHex), [activeHex]);
  const isLight = useMemo(() => isLightHexColor(activeHex), [activeHex]);
  const isTooDark = useMemo(() => isTooDarkAccentColor(activeHex), [activeHex]);
  const huePureHex = useMemo(() => hsvToHex(hsv.h, 100, 100), [hsv.h]);

  const updateSvFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const rect = svCanvasRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      const ratioX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const ratioY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      const nextS = ratioX * 100;
      const nextV = (1 - ratioY) * 100;
      setHsv((prev) => {
        const updated = { ...prev, s: nextS, v: nextV };
        const nextHex = hsvToHex(updated.h, updated.s, updated.v);
        setHexInput(nextHex);
        if (!isTooDarkAccentColor(nextHex)) {
          onLivePreview?.(nextHex);
        }
        return updated;
      });
    },
    [onLivePreview]
  );

  const updateHueFromClientPos = useCallback(
    (clientX: number) => {
      const rect = hueBarRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const ratioX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const nextH = (ratioX * 360) % 360;
      setHsv((prev) => {
        const updated = { ...prev, h: nextH };
        const nextHex = hsvToHex(updated.h, updated.s, updated.v);
        setHexInput(nextHex);
        if (!isTooDarkAccentColor(nextHex)) {
          onLivePreview?.(nextHex);
        }
        return updated;
      });
    },
    [onLivePreview]
  );

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (draggingTargetRef.current === 'sv') {
        updateSvFromClientPos(e.clientX, e.clientY);
      } else if (draggingTargetRef.current === 'hue') {
        updateHueFromClientPos(e.clientX);
      }
    };
    const handlePointerUp = () => {
      draggingTargetRef.current = null;
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [updateSvFromClientPos, updateHueFromClientPos]);

  const handleHexInputChange = (raw: string) => {
    setHexInput(raw.toUpperCase());
    const normalized = normalizeHex(raw);
    if (normalized) {
      setHsv(hexToHsv(normalized));
      if (!isTooDarkAccentColor(normalized)) {
        onLivePreview?.(normalized);
      }
    }
  };

  const handleHexBlur = () => {
    const normalized = normalizeHex(hexInput);
    setHexInput(normalized || activeHex);
  };

  const handleApplyQuickTone = (toneHex: string) => {
    const norm = normalizeHex(toneHex);
    if (!norm || isTooDarkAccentColor(norm)) return;
    setHsv(hexToHsv(norm));
    setHexInput(norm);
    onLivePreview?.(norm);
  };

  const handleSubmit = () => {
    if (isTooDark) return;
    const finalName = colorName.trim() || `Custom ${activeHex}`;
    onConfirm({ hex: activeHex, name: finalName });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-2xl bg-[#0B0C11] border border-[#27272A] shadow-2xl overflow-hidden"
      style={{
        boxShadow: `0 18px 45px rgba(0,0,0,0.65), 0 0 0 1px ${activeHex}35`,
      }}
    >
      {/* Top Studio Header */}
      <div className="px-4 py-3 border-b border-[#27272A] bg-[#12141C] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 shadow-sm"
            style={{ backgroundColor: activeHex, color: contrastText }}
          >
            <Palette size={13} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              Custom Theme Color Studio
            </p>
            <p className="text-[10px] font-mono text-zinc-400">
              {activeHex} · rgb({rgb.r}, {rgb.g}, {rgb.b})
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          title="Close picker"
        >
          <X size={14} />
        </button>
      </div>

      {/* Interactive Picker Body */}
      <div className="p-4 space-y-3.5">
        {/* 2D Saturation / Value Canvas */}
        <div
          ref={svCanvasRef}
          onPointerDown={(e) => {
            e.preventDefault();
            draggingTargetRef.current = 'sv';
            updateSvFromClientPos(e.clientX, e.clientY);
          }}
          className="relative w-full h-40 rounded-xl border border-white/10 overflow-hidden cursor-crosshair select-none touch-none shadow-inner"
          style={{
            backgroundColor: huePureHex,
            backgroundImage:
              'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, transparent)',
          }}
        >
          {/* Thumb Indicator */}
          <div
            className="absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-[0_0_0_1px_rgba(0,0,0,0.6),0_2px_6px_rgba(0,0,0,0.65)] pointer-events-none"
            style={{
              left: `${hsv.s}%`,
              top: `${100 - hsv.v}%`,
              backgroundColor: activeHex,
              borderColor: isTooDark ? '#FB7185' : '#FFFFFF',
            }}
          />
        </div>

        {/* Hue Spectrum Slider */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
            <span>HUE SPECTRUM</span>
            <span>{Math.round(hsv.h)}° · S {Math.round(hsv.s)}% · B {Math.round(hsv.v)}%</span>
          </div>
          <div
            ref={hueBarRef}
            onPointerDown={(e) => {
              e.preventDefault();
              draggingTargetRef.current = 'hue';
              updateHueFromClientPos(e.clientX);
            }}
            className="relative w-full h-3.5 rounded-full border border-white/10 cursor-ew-resize select-none touch-none shadow-inner"
            style={{
              background:
                'linear-gradient(to right, #FF0000 0%, #FFFF00 17%, #00FF00 33%, #00FFFF 50%, #0000FF 67%, #FF00FF 83%, #FF0000 100%)',
            }}
          >
            <div
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4.5 h-4.5 rounded-full border-2 border-white shadow-md pointer-events-none"
              style={{
                left: `${(hsv.h / 360) * 100}%`,
                backgroundColor: huePureHex,
              }}
            />
          </div>
        </div>

        {/* Hex + Label Inputs Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="block text-[10.5px] font-medium text-zinc-400">
              Hex Color
            </label>
            <div className="relative flex items-center">
              <Pipette size={12} className="absolute left-2.5 text-zinc-500 pointer-events-none" />
              <input
                type="text"
                maxLength={7}
                value={hexInput}
                onChange={(e) => handleHexInputChange(e.target.value)}
                onBlur={handleHexBlur}
                placeholder="#8B5CF6"
                className="w-full pl-7 pr-8 py-1.5 rounded-lg bg-[#12141C] border border-[#27272A] focus:border-zinc-500 text-xs font-mono text-white outline-none uppercase"
              />
              <span
                className="absolute right-2 w-4 h-4 rounded border border-white/15"
                style={{ backgroundColor: activeHex }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[10.5px] font-medium text-zinc-400">
              Palette Name (optional)
            </label>
            <input
              type="text"
              maxLength={28}
              value={colorName}
              onChange={(e) => setColorName(e.target.value)}
              placeholder={`Custom ${activeHex}`}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#12141C] border border-[#27272A] focus:border-zinc-500 text-xs text-white placeholder-zinc-600 outline-none"
            />
          </div>
        </div>

        {/* Studio Quick Tones */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 shrink-0">
            Quick Tones
          </span>
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {STUDIO_QUICK_TONES.map((tone) => {
              const isToneActive = tone.toLowerCase() === activeHex.toLowerCase();
              return (
                <button
                  key={tone}
                  type="button"
                  onClick={() => handleApplyQuickTone(tone)}
                  className={`w-5 h-5 rounded-full flex items-center justify-center border transition-transform cursor-pointer ${
                    isToneActive ? 'scale-115 ring-2 ring-white/80' : 'border-white/15 hover:scale-110'
                  }`}
                  style={{ backgroundColor: tone }}
                  title={tone}
                >
                  {isToneActive && (
                    <Check
                      size={10}
                      strokeWidth={3}
                      style={{ color: getAccentContrastColor(tone) }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Theme UI Preview or Too-Dark Black Guard */}
        {isTooDark ? (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-rose-200">
            <AlertTriangle size={14} className="text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5 text-[11px] leading-snug">
              <p className="font-semibold text-rose-300">
                Black &amp; near-black colors cannot be used as theme accent
              </p>
              <p className="text-rose-200/80">
                Pick a brighter tone above the dark bottom band so buttons, focus rings, and highlights stay visible on dark surfaces.
              </p>
            </div>
          </div>
        ) : (
          <div
            className="p-3 rounded-xl bg-[#12141C] border flex flex-wrap items-center justify-between gap-2.5"
            style={{ borderColor: `${activeHex}45` }}
          >
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold shadow-sm"
                style={{ backgroundColor: activeHex, color: contrastText }}
              >
                <Sparkles size={11} />
                <span>Theme Button</span>
              </span>
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium border"
                style={{
                  backgroundColor: `${activeHex}20`,
                  borderColor: `${activeHex}45`,
                  color: isLight ? activeHex : '#F4F4F5',
                }}
              >
                Active Badge
              </span>
            </div>
            <span className="text-[10px] font-mono text-zinc-400">
              Auto Ink: <strong className="text-zinc-200">{isLight ? 'Dark (#0A0B10)' : 'Light (#FFFFFF)'}</strong>
            </span>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="px-4 py-2.5 border-t border-[#27272A] bg-[#12141C] flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={isTooDark}
          onClick={handleSubmit}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-md hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          style={
            isTooDark
              ? { backgroundColor: '#27272A', color: '#A1A1AA' }
              : { backgroundColor: activeHex, color: contrastText }
          }
        >
          <Plus size={13} strokeWidth={2.5} />
          <span>{isTooDark ? 'Color Too Dark' : 'Add to Palette & Apply'}</span>
        </button>
      </div>
    </motion.div>
  );
};
