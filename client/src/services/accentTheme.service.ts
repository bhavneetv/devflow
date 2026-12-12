import { useState, useEffect } from 'react';
import { ACCENT_COLORS, ColorOption } from '../types/onboarding';

export const ACCENT_STORAGE_KEY = 'devflow_accent_color';
export const CUSTOM_ACCENT_PALETTE_KEY = 'devflow_custom_accent_palette';
export const MIN_ACCENT_LUMINANCE = 0.04;

/**
 * Computes WCAG relative luminance of a 6-digit hex color (0 = black, 1 = white).
 */
export function getHexRelativeLuminance(hex: string): number {
  const normalized = /^#([0-9A-Fa-f]{6})$/.exec(hex.trim());
  if (!normalized) return 0;
  const intVal = parseInt(normalized[1], 16);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear((intVal >> 16) & 255);
  const g = toLinear((intVal >> 8) & 255);
  const b = toLinear(intVal & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Returns true when a color is pure black or too dark to remain visible on dark DevFlow surfaces.
 */
export function isTooDarkAccentColor(hex: string): boolean {
  const normalized = normalizeHex(hex);
  if (!normalized) return true;
  return getHexRelativeLuminance(normalized) < MIN_ACCENT_LUMINANCE;
}

/**
 * Returns true when a color is a valid 6-digit hex and bright enough to use as a theme accent.
 */
export function isValidThemeAccentColor(hex: string): boolean {
  const normalized = normalizeHex(hex);
  if (!normalized) return false;
  return !isTooDarkAccentColor(normalized);
}

/**
 * Retrieves the user's selected accent color from:
 * 1. Dedicated 'devflow_accent_color' localStorage item
 * 2. Onboarding draft 'devflow_onboarding_draft' -> data.accentColor
 * 3. Authenticated user profile 'devflow_auth_user' -> accentColor
 * 4. Fallback default: #8B5CF6 (Cosmic Violet from ACCENT_COLORS)
 */
export function getSavedAccentColor(): string {
  if (typeof window === 'undefined') return '#8B5CF6';

  try {
    // 1. Direct explicit setting
    const saved = localStorage.getItem(ACCENT_STORAGE_KEY);
    if (saved && isValidThemeAccentColor(saved)) {
      return normalizeHex(saved)!;
    }

    // 2. Draft from onboarding flow
    const draft = localStorage.getItem('devflow_onboarding_draft');
    if (draft) {
      const parsed = JSON.parse(draft);
      if (parsed?.data?.accentColor && isValidThemeAccentColor(parsed.data.accentColor)) {
        return normalizeHex(parsed.data.accentColor)!;
      }
    }

    // 3. User object
    const userStr = localStorage.getItem('devflow_auth_user');
    if (userStr) {
      const parsed = JSON.parse(userStr);
      if (parsed?.accentColor && isValidThemeAccentColor(parsed.accentColor)) {
        return normalizeHex(parsed.accentColor)!;
      }
    }
  } catch (err) {
    console.warn('Failed to read accent color from storage:', err);
  }

  // Fallback default from ACCENT_COLORS
  return '#8B5CF6';
}

/**
 * Normalizes a hex string (#RGB or #RRGGBB, with or without #) into uppercase #RRGGBB, or returns null if invalid.
 */
export function normalizeHex(input: string): string | null {
  const cleaned = input.trim().replace(/^#/, '');
  if (/^[0-9A-Fa-f]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  if (/^[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return null;
}

/**
 * Converts a 6-digit hex color to RGB components (0..255).
 */
export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHex(hex) || '#8B5CF6';
  const intVal = parseInt(norm.slice(1), 16);
  return {
    r: (intVal >> 16) & 255,
    g: (intVal >> 8) & 255,
    b: intVal & 255,
  };
}

/**
 * Converts RGB components (0..255) to an uppercase #RRGGBB string.
 */
export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

/**
 * Converts a hex color into HSV ({ h: 0..360, s: 0..100, v: 0..100 }).
 */
export function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / delta) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / delta + 2);
    else h = 60 * ((rn - gn) / delta + 4);
  }
  if (h < 0) h += 360;

  const s = max === 0 ? 0 : (delta / max) * 100;
  const v = max * 100;
  return { h, s, v };
}

/**
 * Converts HSV ({ h: 0..360, s: 0..100, v: 0..100 }) into an uppercase #RRGGBB string.
 */
export function hsvToHex(h: number, s: number, v: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const vn = Math.max(0, Math.min(100, v)) / 100;

  const c = vn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = vn - c;

  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hn < 60) [rp, gp, bp] = [c, x, 0];
  else if (hn < 120) [rp, gp, bp] = [x, c, 0];
  else if (hn < 180) [rp, gp, bp] = [0, c, x];
  else if (hn < 240) [rp, gp, bp] = [0, x, c];
  else if (hn < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];

  return rgbToHex((rp + m) * 255, (gp + m) * 255, (bp + m) * 255);
}

/**
 * Reads user-created custom accent colors from localStorage.
 */
export function getCustomAccentPalette(): ColorOption[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_ACCENT_PALETTE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is ColorOption => Boolean(item && typeof item.hex === 'string' && isValidThemeAccentColor(item.hex)))
      .map((item) => {
        const hex = normalizeHex(item.hex)!;
        return {
          id: item.id || `custom-${hex.slice(1).toLowerCase()}`,
          name: (item.name || '').trim() || `Custom ${hex}`,
          hex,
          borderHex: item.borderHex || hex,
        };
      });
  } catch {
    return [];
  }
}

function broadcastCustomPalette(palette: ColorOption[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CUSTOM_ACCENT_PALETTE_KEY, JSON.stringify(palette));
    window.dispatchEvent(new CustomEvent('devflow-custom-palette-change', { detail: palette }));
  } catch (err) {
    console.error('Failed to save custom accent palette:', err);
  }
}

/**
 * Adds or updates a color inside the user's custom accent palette.
 */
export function saveCustomAccentColor(input: { name?: string; hex: string }): ColorOption[] {
  const hex = normalizeHex(input.hex);
  if (!hex || isTooDarkAccentColor(hex)) return getCustomAccentPalette();
  const current = getCustomAccentPalette();
  const label = (input.name || '').trim() || `Custom ${hex}`;
  const entry: ColorOption = {
    id: `custom-${hex.slice(1).toLowerCase()}`,
    name: label,
    hex,
    borderHex: hex,
  };
  const existingIdx = current.findIndex((c) => c.hex.toLowerCase() === hex.toLowerCase());
  const next =
    existingIdx >= 0
      ? current.map((c, idx) => (idx === existingIdx ? entry : c))
      : [...current, entry];
  broadcastCustomPalette(next);
  return next;
}

/**
 * Removes a color from the user's custom accent palette by hex code.
 */
export function removeCustomAccentColor(hex: string): ColorOption[] {
  const norm = normalizeHex(hex);
  const current = getCustomAccentPalette();
  const next = current.filter((c) => c.hex.toLowerCase() !== (norm || hex).toLowerCase());
  broadcastCustomPalette(next);
  return next;
}

/**
 * Finds the matching color metadata (name, borderHex, etc.)
 */
export function getAccentColorMeta(hex: string): ColorOption {
  const match = ACCENT_COLORS.find(
    (c) => c.hex.toLowerCase() === hex.toLowerCase()
  );
  if (match) return match;

  const customMatch = getCustomAccentPalette().find(
    (c) => c.hex.toLowerCase() === hex.toLowerCase()
  );
  if (customMatch) return customMatch;

  return {
    id: 'custom',
    name: 'Custom',
    hex,
    borderHex: hex,
  };
}

/**
 * Saves and broadcasts a new accent color. Returns false if the color is pure black or too dark.
 */
export function saveAccentColor(hex: string): boolean {
  if (typeof window === 'undefined') return false;
  const normalized = normalizeHex(hex);
  if (!normalized || isTooDarkAccentColor(normalized)) {
    return false;
  }
  try {
    localStorage.setItem(ACCENT_STORAGE_KEY, normalized);
    applyAccentColorCss(normalized);
    window.dispatchEvent(new CustomEvent('devflow-accent-color-change', { detail: normalized }));
    return true;
  } catch (err) {
    console.error('Failed to save accent color:', err);
    return false;
  }
}

/**
 * Returns true when the hex color is bright enough to require dark foreground text.
 */
export function isLightHexColor(hex: string): boolean {
  return getHexRelativeLuminance(hex) > 0.45;
}

/**
 * Returns a high-contrast foreground color (#0A0B10 or #FFFFFF) for text/icons rendered on top of the given hex background.
 */
export function getAccentContrastColor(hex: string): '#0A0B10' | '#FFFFFF' {
  return isLightHexColor(hex) ? '#0A0B10' : '#FFFFFF';
}

/**
 * Injects CSS variables onto documentElement for dynamic CSS styling
 */
export function applyAccentColorCss(hex: string): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isLightAccent = isLightHexColor(hex);
  const contrastColor = isLightAccent ? '#0A0B10' : '#FFFFFF';
  root.style.setProperty('--settings-accent', hex);
  root.style.setProperty('--settings-accent-hover', `${hex}dd`);
  root.style.setProperty('--settings-accent-glow', `${hex}40`);
  root.style.setProperty('--settings-accent-bg-subtle', `${hex}18`);
  root.style.setProperty('--settings-accent-border', `${hex}45`);
  root.style.setProperty('--settings-accent-contrast', contrastColor);
  root.dataset.accentLight = isLightAccent ? 'true' : 'false';
}

/**
 * React hook to read and observe accent color changes across the application
 */
export function useAccentTheme() {
  const [accentColor, setAccentColorState] = useState<string>(() => getSavedAccentColor());
  const [customPalette, setCustomPalette] = useState<ColorOption[]>(() => getCustomAccentPalette());

  useEffect(() => {
    // Initial CSS variable injection
    applyAccentColorCss(accentColor);

    const handleCustomEvent = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent.detail && isValidThemeAccentColor(customEvent.detail)) {
        const normalized = normalizeHex(customEvent.detail)!;
        setAccentColorState(normalized);
        applyAccentColorCss(normalized);
      }
    };

    const handlePaletteEvent = (e: Event) => {
      const customEvent = e as CustomEvent<ColorOption[]>;
      if (Array.isArray(customEvent.detail)) {
        setCustomPalette(customEvent.detail);
      } else {
        setCustomPalette(getCustomAccentPalette());
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === ACCENT_STORAGE_KEY && e.newValue && isValidThemeAccentColor(e.newValue)) {
        const normalized = normalizeHex(e.newValue)!;
        setAccentColorState(normalized);
        applyAccentColorCss(normalized);
      }
      if (e.key === CUSTOM_ACCENT_PALETTE_KEY) {
        setCustomPalette(getCustomAccentPalette());
      }
    };

    window.addEventListener('devflow-accent-color-change', handleCustomEvent);
    window.addEventListener('devflow-custom-palette-change', handlePaletteEvent);
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('devflow-accent-color-change', handleCustomEvent);
      window.removeEventListener('devflow-custom-palette-change', handlePaletteEvent);
      window.removeEventListener('storage', handleStorage);
    };
  }, [accentColor]);

  const setAccent = (newHex: string) => {
    const normalized = normalizeHex(newHex);
    if (!normalized || isTooDarkAccentColor(normalized)) return;
    if (saveAccentColor(normalized)) {
      setAccentColorState(normalized);
    }
  };

  const addCustomColor = (input: { name?: string; hex: string }) => {
    const next = saveCustomAccentColor(input);
    setCustomPalette(next);
    return next;
  };

  const removeCustomColor = (hex: string) => {
    const next = removeCustomAccentColor(hex);
    setCustomPalette(next);
    return next;
  };

  const meta = getAccentColorMeta(accentColor);
  const isLightAccent = isLightHexColor(accentColor);
  const contrastTextColor = isLightAccent ? '#0A0B10' : '#FFFFFF';

  return {
    accentColor,
    contrastTextColor,
    isLightAccent,
    meta,
    borderHex: meta.borderHex,
    setAccentColor: setAccent,
    customPalette,
    addCustomColor,
    removeCustomColor,
  };
}
