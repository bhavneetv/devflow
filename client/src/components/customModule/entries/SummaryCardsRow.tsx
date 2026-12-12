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
  /** 'kpi' renders horizontal top metric cards; 'breakdown' renders vertical sidebar distribution cards; 'all' renders everything */
  mode?: 'kpi' | 'breakdown' | 'all';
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
  mode = 'all',
}) => {
  const resultMap = new Map(results.map((r) => [r.cardId, r]));
  const sortedCards = [...cards]
    .sort((a, b) => a.position - b.position)
    .filter((c) => {
      if (mode === 'kpi') return c.calculation !== 'select_breakdown';
      if (mode === 'breakdown') return c.calculation === 'select_breakdown';
      return true;
    });

  const isRuleSame = (a?: SummaryCardFilterRule | null, b?: SummaryCardFilterRule | null) => {
    if (!a || !b) return false;
    return (
      a.fieldKey === b.fieldKey &&
      a.operator === b.operator &&
      String(a.value ?? '') === String(b.value ?? '')
    );
  };

  const renderCardActions = (card: CustomSummaryCard, idx: number) => (
    <div
      className="absolute top-2 right-2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity bg-[#0B0C10]/95 border border-[#27272A] rounded-lg px-1 py-0.5 z-10"
      onClick={(e) => e.stopPropagation()}
    >
      {idx > 0 && (
        <button
          type="button"
          onClick={() => onMoveCard(card.id, -1)}
          className="p-1 text-zinc-400 hover:text-white cursor-pointer"
          title="Move left / up"
        >
          <ArrowLeft size={11} />
        </button>
      )}
      {idx < sortedCards.length - 1 && (
        <button
          type="button"
          onClick={() => onMoveCard(card.id, 1)}
          className="p-1 text-zinc-400 hover:text-white cursor-pointer"
          title="Move right / down"
        >
          <ArrowRight size={11} />
        </button>
      )}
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
  );

  if (mode === 'breakdown') {
    if (sortedCards.length === 0) return null;
    return (
      <div className="space-y-4">
        {sortedCards.map((card, idx) => {
          const res = resultMap.get(card.id);
          return (
            <div
              key={card.id}
              className="group relative rounded-2xl bg-[#111216] border border-[#27272A] p-4 sm:p-5 shadow-sm space-y-3"
            >
              {renderCardActions(card, idx)}
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider truncate pr-10">
                {card.title}
              </h3>

              {res?.breakdown && res.breakdown.length > 0 ? (
                <div className="space-y-2.5">
                  {res.breakdown.map((slice) => {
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
                        onClick={() => {
                          if (!card.targetFieldKey) return;
                          onCardFilterToggle(activeSlice ? null : sliceRule);
                        }}
                        className={`w-full text-left space-y-1 rounded-lg p-1 -mx-1 transition-colors cursor-pointer ${
                          activeSlice ? 'bg-white/[0.07]' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="flex items-center gap-1.5 text-zinc-300 truncate">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: slice.color }}
                            />
                            <span className="truncate">{slice.label}</span>
                          </span>
                          <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                            {slice.count} ({slice.percentage}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#1C1E26] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(slice.count > 0 ? 4 : 0, slice.percentage)}%`,
                              backgroundColor: slice.color,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-xs text-zinc-500 py-1">No distribution data yet</div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
      {sortedCards.map((card, idx) => {
        const res = resultMap.get(card.id);
        const IconComp = SUMMARY_ICON_MAP[card.icon] || Layers;
        const cardRule = res?.clickFilter || card.clickFilter || null;
        const isTotalReset = card.calculation === 'total_count';
        const isFilterActive = isTotalReset
          ? activeFilter === null
          : isRuleSame(cardRule, activeFilter);
        const color = card.color || accentColor;

        return (
          <div
            key={card.id}
            onClick={() => {
              if (isTotalReset) {
                onCardFilterToggle(null);
                return;
              }
              if (!cardRule) return;
              onCardFilterToggle(isFilterActive ? null : cardRule);
            }}
            className={`group relative p-4 rounded-2xl bg-[#111216] border shadow-sm transition-all flex items-center gap-3.5 ${
              cardRule || isTotalReset ? 'cursor-pointer' : ''
            } ${
              isFilterActive && !isTotalReset
                ? 'border-white/30 bg-[#151821]'
                : 'border-[#27272A] hover:border-white/20'
            }`}
          >
            {renderCardActions(card, idx)}

            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: `${color}20`,
                color,
              }}
            >
              <IconComp className="w-5 h-5" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 truncate">
                {card.title}
              </div>
              {card.calculation === 'select_breakdown' ? (
                <div className="text-xs text-zinc-300 mt-1 truncate">
                  {res?.breakdown?.length ?? 0} groups
                </div>
              ) : (
                <>
                  <div
                    className="text-xl font-bold mt-0.5 tracking-tight"
                    style={{ color: isTotalReset ? '#ffffff' : color }}
                  >
                    {res?.formattedValue ?? '0'}
                  </div>
                  <div className="text-[10px] text-zinc-500 truncate">
                    {res?.subtext || (isTotalReset ? 'All active entries' : 'Click to filter')}
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })}

      {/* Add Summary Card tile */}
      <button
        type="button"
        onClick={onAddCard}
        className="p-4 rounded-2xl border border-dashed border-[#27272A] hover:border-zinc-500 bg-[#0D0E13]/60 hover:bg-[#12141C] transition-all flex items-center justify-center gap-2 text-zinc-400 hover:text-white cursor-pointer min-h-[78px]"
      >
        <Plus size={16} style={{ color: accentColor }} />
        <span className="text-xs font-medium">Add Summary Card</span>
      </button>
    </div>
  );
};
