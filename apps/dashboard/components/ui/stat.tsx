import * as React from 'react';
import { cn } from '@/lib/cn';

interface StatProps {
  /** Eyebrow uppercase sopra il numero */
  label: string;
  /** Numero principale (large display) */
  value: React.ReactNode;
  /** Caption sotto il numero (es. delta, contesto) */
  caption?: React.ReactNode;
  /** Forza un trattamento "primario" (highlight con sun accent) */
  highlight?: boolean;
  className?: string;
}

/**
 * KPI editoriale: numero serif grande tipo "quotidiano".
 * Default sobrio (border + paper bg). highlight=true adds sun accent rule.
 */
export function Stat({ label, value, caption, highlight = false, className }: StatProps) {
  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-2xl border bg-paper-50 p-6 transition-shadow',
        highlight ? 'border-ink-200' : 'border-ink-100',
        className,
      )}
    >
      {highlight && (
        <span className="absolute left-0 top-0 h-full w-1 bg-sun-500" aria-hidden />
      )}
      <p className="eyebrow">{label}</p>
      <p
        className={cn(
          'display-num mt-3 text-[44px] font-light',
          highlight ? 'text-ink-800' : 'text-ink-700',
        )}
      >
        {value}
      </p>
      {caption && <p className="mt-2 text-[13px] text-ink-400">{caption}</p>}
    </div>
  );
}
