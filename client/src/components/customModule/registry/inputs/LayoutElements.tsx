import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import type { CustomFieldSchema } from '../../../../types/customModule';

export const SectionHeadingElement: React.FC<{
  field: CustomFieldSchema;
  accentColor: string;
}> = ({ field, accentColor }) => (
  <div className="pt-3 pb-1 border-b border-white/[0.08]">
    <div className="flex items-center gap-2">
      <span
        className="w-1.5 h-4 rounded-full"
        style={{ backgroundColor: accentColor }}
      />
      <h4 className="text-sm font-semibold text-white tracking-tight">{field.label}</h4>
    </div>
    {(field.config?.content || field.config?.helpText) && (
      <p className="text-xs text-zinc-400 mt-1 ml-3.5">
        {field.config?.content || field.config?.helpText}
      </p>
    )}
  </div>
);

export const DividerElement: React.FC = () => (
  <div className="py-2">
    <div className="h-px w-full bg-gradient-to-r from-transparent via-[#27272A] to-transparent" />
  </div>
);

export const InfoTextElement: React.FC<{
  field: CustomFieldSchema;
}> = ({ field }) => {
  const tone = field.config?.infoTone || 'info';
  const toneMap = {
    neutral: {
      bg: 'bg-white/[0.03] border-[#27272A] text-zinc-300',
      icon: Info,
      iconColor: '#A1A1AA',
    },
    info: {
      bg: 'bg-blue-500/10 border-blue-500/25 text-blue-200',
      icon: AlertCircle,
      iconColor: '#60A5FA',
    },
    warning: {
      bg: 'bg-amber-500/10 border-amber-500/25 text-amber-200',
      icon: AlertTriangle,
      iconColor: '#FBBF24',
    },
    success: {
      bg: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200',
      icon: CheckCircle2,
      iconColor: '#34D399',
    },
  }[tone];

  const IconComp = toneMap.icon;
  return (
    <div className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs ${toneMap.bg}`}>
      <IconComp size={15} className="shrink-0 mt-0.5" style={{ color: toneMap.iconColor }} />
      <div className="space-y-0.5 min-w-0">
        {field.label && <div className="font-semibold">{field.label}</div>}
        <p className="opacity-90 leading-relaxed whitespace-pre-wrap">
          {field.config?.content || field.config?.helpText || 'Informational guidance block'}
        </p>
      </div>
    </div>
  );
};
