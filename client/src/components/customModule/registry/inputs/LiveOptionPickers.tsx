import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Check, ChevronDown, Loader2, RefreshCw, Search, X } from 'lucide-react';
import type { ResolvedOptionItem } from '../../../../types/customModule';
import { CustomCheckbox } from '../../../common/CustomCheckbox';
import { getAccentContrastColor } from '../../../../services/accentTheme.service';

interface LiveSelectBaseProps {
  items: ResolvedOptionItem[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  query: string;
  onQueryChange: (q: string) => void;
  onLoadMore: () => void;
  onRefresh: () => void;
  accentColor: string;
  placeholder?: string;
  disabled?: boolean;
  emptyText?: string;
  resolvedMetaMap?: Record<string, ResolvedOptionItem>;
}

export const LiveSingleSelect: React.FC<
  LiveSelectBaseProps & {
    value: string;
    onChange: (val: string) => void;
    allowClear?: boolean;
  }
> = ({
  value,
  onChange,
  items,
  loading,
  loadingMore,
  hasMore,
  error,
  query,
  onQueryChange,
  onLoadMore,
  onRefresh,
  accentColor,
  placeholder = 'Select an option...',
  disabled = false,
  emptyText = 'No options available',
  resolvedMetaMap,
  allowClear = true,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected =
    items.find((i) => i.value === value) ||
    (value && resolvedMetaMap?.[value] ? resolvedMetaMap[value] : undefined);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setDropUp(window.innerHeight - rect.bottom < 280 && rect.top > window.innerHeight - rect.bottom);
    }
    const t = setTimeout(() => searchRef.current?.focus(), 40);
    return () => clearTimeout(t);
  }, [isOpen]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (hasMore && !loadingMore && el.scrollTop + el.clientHeight >= el.scrollHeight - 24) {
      onLoadMore();
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((p) => !p)}
        className={`w-full min-h-[40px] flex items-center justify-between gap-2.5 px-3.5 py-2 bg-[#111216] border rounded-lg text-xs sm:text-[13px] text-left transition-all outline-none ${
          isOpen ? 'ring-1' : 'border-[#27272A] hover:border-zinc-600'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        style={
          isOpen
            ? { borderColor: accentColor, boxShadow: `0 0 0 1px ${accentColor}` }
            : undefined
        }
      >
        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
          {selected ? (
            <>
              {selected.color && (
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: selected.color }}
                />
              )}
              <span className="font-medium text-[#F4F4F5] truncate">{selected.label}</span>
            </>
          ) : value ? (
            <span className="font-mono text-xs text-zinc-400 truncate">{value}</span>
          ) : (
            <span className="text-[#71717A] truncate">{placeholder}</span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {allowClear && value && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="p-0.5 rounded hover:bg-white/10 text-zinc-500 hover:text-white"
              title="Clear selection"
            >
              <X size={13} />
            </span>
          )}
          <ChevronDown
            size={14}
            className={`text-zinc-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          />
        </div>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: dropUp ? 8 : -8, scale: 0.97 }}
            animate={{ opacity: 1, y: dropUp ? -2 : 2, scale: 1 }}
            exit={{ opacity: 0, y: dropUp ? 8 : -8, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute left-0 right-0 z-[9985] p-2 bg-[#14161C]/98 backdrop-blur-xl border border-[#27272A] rounded-xl shadow-2xl max-h-72 flex flex-col ${
              dropUp ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            }`}
          >
            <div className="relative mb-2 flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search
                  size={13}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#71717A]"
                />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => onQueryChange(e.target.value)}
                  placeholder="Search options..."
                  className="w-full pl-8 pr-7 py-1.5 bg-[#0C0D10] border border-[#27272A] rounded-lg text-xs text-[#F4F4F5] placeholder-[#71717A] outline-none focus:border-zinc-500"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => onQueryChange('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={onRefresh}
                title="Refresh options"
                className="p-1.5 rounded-lg border border-[#27272A] bg-[#0C0D10] text-zinc-400 hover:text-white hover:border-zinc-600 transition-colors cursor-pointer"
              >
                <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              </button>
            </div>

            <div
              onScroll={handleScroll}
              className="overflow-y-auto space-y-0.5 pr-1 scrollbar-thin scrollbar-thumb-zinc-700 max-h-52"
            >
              {loading && items.length === 0 ? (
                <div className="py-6 flex items-center justify-center gap-2 text-xs text-zinc-400">
                  <Loader2 size={14} className="animate-spin" style={{ color: accentColor }} />
                  <span>Loading options...</span>
                </div>
              ) : error && items.length === 0 ? (
                <div className="py-4 px-2 text-center space-y-2">
                  <div className="flex items-center justify-center gap-1.5 text-xs text-red-400">
                    <AlertCircle size={13} />
                    <span>{error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onRefresh}
                    className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/10 text-[11px] text-zinc-200 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="py-5 px-2 text-center text-xs text-[#71717A]">{emptyText}</div>
              ) : (
                items.map((opt) => {
                  const isSel = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        onChange(opt.value);
                        setIsOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                        isSel ? 'font-medium' : 'text-[#D4D4D8] hover:bg-white/[0.06] hover:text-white'
                      }`}
                      style={
                        isSel ? { backgroundColor: `${accentColor}22`, color: '#FFFFFF' } : undefined
                      }
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                        {opt.color && (
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: opt.color }}
                          />
                        )}
                        <span className="font-medium text-white truncate">{opt.label}</span>
                        {opt.sublabel && (
                          <span className="text-[10px] font-mono text-zinc-400 truncate">
                            {opt.sublabel}
                          </span>
                        )}
                      </div>
                      {isSel && <Check size={13} style={{ color: accentColor }} className="shrink-0" />}
                    </button>
                  );
                })
              )}

              {hasMore && (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={onLoadMore}
                  className="w-full mt-1 py-1.5 text-[11px] font-medium text-zinc-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 size={12} className="animate-spin" />
                      <span>Loading more...</span>
                    </>
                  ) : (
                    <span>Load more options</span>
                  )}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const LiveMultiSelect: React.FC<
  LiveSelectBaseProps & {
    values: string[];
    onChange: (vals: string[]) => void;
    singleSelectMode?: boolean;
  }
> = ({
  values,
  onChange,
  items,
  loading,
  loadingMore,
  hasMore,
  error,
  query,
  onQueryChange,
  onLoadMore,
  onRefresh,
  accentColor,
  placeholder = 'Select options...',
  disabled = false,
  emptyText = 'No matching options',
  resolvedMetaMap,
  singleSelectMode = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setDropUp(window.innerHeight - rect.bottom < 280 && rect.top > window.innerHeight - rect.bottom);
    }
    const t = setTimeout(() => searchRef.current?.focus(), 40);
    return () => clearTimeout(t);
  }, [isOpen]);

  const findMeta = (val: string): ResolvedOptionItem | undefined =>
    items.find((i) => i.value === val) || resolvedMetaMap?.[val];

  const handleToggle = (val: string) => {
    if (singleSelectMode) {
      onChange(values.includes(val) ? [] : [val]);
      setIsOpen(false);
      return;
    }
    if (values.includes(val)) {
      onChange(values.filter((v) => v !== val));
    } else {
      onChange([...values, val]);
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (hasMore && !loadingMore && el.scrollTop + el.clientHeight >= el.scrollHeight - 24) {
      onLoadMore();
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && setIsOpen((p) => !p)}
        className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-1.5 bg-[#111216] border rounded-lg text-xs text-left transition-all ${
          isOpen ? 'ring-1' : 'border-[#27272A] hover:border-zinc-600'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        style={
          isOpen
            ? { borderColor: accentColor, boxShadow: `0 0 0 1px ${accentColor}` }
            : undefined
        }
      >
        <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
          {values.length === 0 ? (
            <span className="text-[#71717A] text-xs sm:text-[13px] px-0.5">{placeholder}</span>
          ) : (
            values.map((val) => {
              const meta = findMeta(val);
              const isDeleted = meta?.status === 'deleted';
              return (
                <span
                  key={val}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border"
                  style={{
                    backgroundColor: isDeleted
                      ? 'rgba(239,68,68,0.12)'
                      : `${meta?.color || accentColor}20`,
                    borderColor: isDeleted
                      ? 'rgba(239,68,68,0.35)'
                      : `${meta?.color || accentColor}45`,
                    color: isDeleted ? '#FCA5A5' : '#F4F4F5',
                  }}
                >
                  {meta?.color && !isDeleted && (
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: meta.color }}
                    />
                  )}
                  <span className="truncate max-w-[200px]">{meta?.label || val}</span>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onChange(values.filter((v) => v !== val));
                      }}
                      className="hover:text-white text-zinc-400 cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  )}
                </span>
              );
            })
          )}
        </div>
        <ChevronDown
          size={14}
          className={`text-zinc-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: dropUp ? 8 : -8, scale: 0.97 }}
            animate={{ opacity: 1, y: dropUp ? -2 : 2, scale: 1 }}
            exit={{ opacity: 0, y: dropUp ? 8 : -8, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute left-0 right-0 z-[9985] p-2 bg-[#14161C]/98 backdrop-blur-xl border border-[#27272A] rounded-xl shadow-2xl max-h-72 flex flex-col ${
              dropUp ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            }`}
          >
            <div className="relative mb-2 flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search
                  size={13}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#71717A]"
                />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => onQueryChange(e.target.value)}
                  placeholder="Search options..."
                  className="w-full pl-8 pr-7 py-1.5 bg-[#0C0D10] border border-[#27272A] rounded-lg text-xs text-[#F4F4F5] placeholder-[#71717A] outline-none focus:border-zinc-500"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => onQueryChange('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={onRefresh}
                className="p-1.5 rounded-lg border border-[#27272A] bg-[#0C0D10] text-zinc-400 hover:text-white cursor-pointer"
                title="Refresh"
              >
                <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              </button>
            </div>

            <div
              onScroll={handleScroll}
              className="overflow-y-auto space-y-0.5 pr-1 scrollbar-thin scrollbar-thumb-zinc-700 max-h-48"
            >
              {loading && items.length === 0 ? (
                <div className="py-6 flex items-center justify-center gap-2 text-xs text-zinc-400">
                  <Loader2 size={14} className="animate-spin" style={{ color: accentColor }} />
                  <span>Loading options...</span>
                </div>
              ) : error && items.length === 0 ? (
                <div className="py-4 px-2 text-center space-y-2">
                  <div className="flex items-center justify-center gap-1.5 text-xs text-red-400">
                    <AlertCircle size={13} />
                    <span>{error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onRefresh}
                    className="px-2.5 py-1 rounded-md bg-white/[0.06] text-[11px] text-zinc-200 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="py-5 text-center text-xs text-[#71717A]">{emptyText}</div>
              ) : (
                items.map((opt) => {
                  const isSel = values.includes(opt.value);
                  return (
                    <div
                      key={opt.value}
                      onClick={() => handleToggle(opt.value)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                        isSel ? 'font-medium text-white' : 'text-[#D4D4D8] hover:bg-white/[0.06]'
                      }`}
                      style={isSel ? { backgroundColor: `${accentColor}1A` } : undefined}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                        <CustomCheckbox
                          checked={isSel}
                          onChange={() => handleToggle(opt.value)}
                          accentColor={accentColor}
                          size="sm"
                          stopPropagation
                        />
                        {opt.color && (
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: opt.color }}
                          />
                        )}
                        <span className="truncate font-medium text-white">{opt.label}</span>
                        {opt.sublabel && (
                          <span className="text-[10px] font-mono text-zinc-400 truncate">
                            {opt.sublabel}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {hasMore && (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={onLoadMore}
                  className="w-full mt-1 py-1.5 text-[11px] text-zinc-300 hover:text-white bg-white/[0.04] rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 size={12} className="animate-spin" />
                      <span>Loading more...</span>
                    </>
                  ) : (
                    <span>Load more</span>
                  )}
                </button>
              )}
            </div>

            <div className="pt-2 mt-1 border-t border-white/[0.08] flex items-center justify-between text-[11px] px-1">
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer text-xs"
                style={{
                  backgroundColor: accentColor,
                  color: getAccentContrastColor(accentColor),
                }}
              >
                Done
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
