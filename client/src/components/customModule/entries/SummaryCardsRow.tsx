import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit3,
  Flame,
  Hash,
  Layers,
  Percent,
  PieChart,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type {
  CustomSummaryCard,
  SummaryCardFilterRule,
  SummaryCardResult,
} from '../../../types/customModule';

export const SUMMARY_ICON_MAP: Record<string, LucideIcon> = {
  layers: Layers,
  sparkles: Sparkles,
  'dollar-sign': DollarSign,
  'alert-triangle': AlertTriangle,
  'pie-chart': PieChart,
  'bar-chart': BarChart3,
  'trending-up': TrendingUp,
  clock: Clock,
  'calendar-clock': CalendarClock,
  'check-circle': CheckCircle2,
  flame: Flame,
  percent: Percent,
  hash: Hash,
  activity: Activity,
};

interface SummaryCardsRowProps {
  cards: CustomSummaryCard[];
  results: SummaryCardResult[];
  activeFilter: SummaryCardFilterRule | null;
  onCardFilterToggle: (rule: SummaryCardFilterRule | null) => void;
  onAddCard: () => void;
  onEditCard: (card: CustomSummaryCard) => void;
  onDeleteCard: (cardId: string) => void;
  onMoveCard: (cardId: string, dir: -1 | 1) => void;
  accentColor: string;
}

export const SummaryCardsRow: React.FC<SummaryCardsRowProps> = ({
  cards,
  results,
  activeFilter,
  onCardFilterToggle,
  onAddCard,
  onEditCard,
  onDeleteCard,
  onMoveCard,
  accentColor,
}) => {
  const resultMap = new Map(results.map((r) => [r.cardId, r]));
  const sortedCards = [...cards].sort((a, b) => a.position - b.position);

  const isRuleSame = (a?: SummaryCardFilterRule | null, b?: SummaryCardFilterRule | null) => {
    if (!a || !b) return false;
    return (
      a.fieldKey === b.fieldKey &&
      a.operator === b.operator &&
      String(a.value ?? '') === String(b.value ?? '')
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {sortedCards.map((card, idx) => {
          const res = resultMap.get(card.id);
          const IconComp = SUMMARY_ICON_MAP[card.icon] || Layers;
          const cardRule = res?.clickFilter || card.clickFilter || null;
          const isTotalReset = card.calculation === 'total_count';
          const isFilterActive = isTotalReset
            ? activeFilter === null
            : isRuleSame(cardRule, activeFilter);

          return (
            <div
              key={card.id}
              onClick={() => {
                if (isTotalReset) {
                  onCardFilterToggle(null);
                  return;
                }
                if (cardRule) {
                  onCardFilterToggle(isFilterActive ? null : cardRule);
                }
              }}
              className={`group relative p-4 rounded-2xl border bg-[#101218] transition-all ${
                cardRule || isTotalReset ? 'cursor-pointer hover:bg-[#141720]' : ''
              }`}
              style={{
                borderColor:
                  !isTotalReset && isFilterActive ? card.color || accentColor : '#27272A',
                boxShadow:
                  !isTotalReset && isFilterActive
                    ? `0 0 0 1px ${card.color || accentColor}55`
                    : undefined,
              }}
            >
              {/* Hover manage controls */}
              <div
                className="absolute top-2.5 right-2.5 hidden group-hover:flex items-center gap-0.5 bg-[#0B0C10]/95 border border-[#27272A] rounded-lg p-0.5 z-10"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => onMoveCard(card.id, -1)}
                  className="p-1 text-zinc-500 hover:text-white disabled:opacity-25 cursor-pointer"
                  title="Move left"
                >
                  <ArrowLeft size={11} />
                </button>
                <button
                  type="button"
                  disabled={idx === sortedCards.length - 1}
                  onClick={() => onMoveCard(card.id, 1)}
                  className="p-1 text-zinc-500 hover:text-white disabled:opacity-25 cursor-pointer"
                  title="Move right"
                >
                  <ArrowRight size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => onEditCard(card)}
                  className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                  title="Edit summary card"
                >
                  <Edit3 size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCard(card.id)}
                  className="p-1 text-zinc-400 hover:text-red-400 cursor-pointer"
                  title="Remove summary card"
                >
                  <Trash2 size={11} />
                </button>
              </div>

              <div className="flex items-start justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${card.color || accentColor}1E`,
                      color: card.color || accentColor,
                    }}
                  >
                    <IconComp size={15} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-300 truncate">
                      {card.title}
                    </div>
                    {res?.subtext && (
                      <div className="text-[10px] text-zinc-500 truncate">{res.subtext}</div>
                    )}
                  </div>
                </div>
              </div>

              {card.calculation === 'select_breakdown' ? (
                <div className="space-y-2 mt-1">
                  {res?.breakdown && res.breakdown.length > 0 ? (
                    <>
                      <div className="flex h-2 w-full rounded-full overflow-hidden bg-[#181B24]">
                        {res.breakdown.map((slice) => (
                          <div
                            key={slice.value}
                            style={{
                              width: `${Math.max(4, slice.percentage)}%`,
                              backgroundColor: slice.color,
                            }}
                            title={`${slice.label}: ${slice.count} (${slice.percentage}%)`}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-x-2.5 gap-y-1">
                        {res.breakdown.slice(0, 4).map((slice) => {
                          const sliceRule: SummaryCardFilterRule = {
                            fieldKey: card.targetFieldKey || '',
                            operator: 'eq',
                            value: slice.value,
                          };
                          const activeSlice = isRuleSame(sliceRule, activeFilter);
                          return (
                            <button
                              key={slice.value}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!card.targetFieldKey) return;
                                onCardFilterToggle(activeSlice ? null : sliceRule);
                              }}
                              className={`inline-flex items-center gap-1 text-[10px] rounded px-1 py-0.5 transition-colors cursor-pointer ${
                                activeSlice
                                  ? 'bg-white/15 text-white font-semibold'
                                  : 'text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: slice.color }}
                              />
                              <span className="truncate max-w-[75px]">{slice.label}</span>
                              <span className="font-mono text-zinc-500">{slice.count}</span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-zinc-500 py-1">No data yet</div>
                  )}
                </div>
              ) : (
                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-2xl font-bold text-white tracking-tight">
                    {res?.formattedValue ?? '0'}
                  </div>
                  {!isTotalReset && isFilterActive && (
                    <span
                      className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor: `${card.color || accentColor}25`,
                        color: card.color || accentColor,
                      }}
                    >
                      Filtered
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Add Summary Card button tile */}
        <button
          type="button"
          onClick={onAddCard}
          className="p-4 rounded-2xl border border-dashed border-[#27272A] hover:border-zinc-500 bg-[#0D0E13]/60 hover:bg-[#12141C] transition-all flex flex-col items-center justify-center gap-1.5 text-zinc-400 hover:text-white cursor-pointer min-h-[104px]"
        >
          <Plus size={18} style={{ color: accentColor }} />
          <span className="text-xs font-medium">Add Summary Card</span>
        </button>
      </div>
    </div>
  );
};
