import * as React from 'react';
import { cn } from '@/lib/cn';

type Tone = 'neutral' | 'brand' | 'sun' | 'success' | 'warn' | 'danger' | 'mono';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

const toneClasses: Record<Tone, string> = {
  neutral: 'bg-paper-200 text-ink-500',
  brand: 'bg-brand-100 text-brand-800',
  sun: 'bg-sun-100 text-sun-800',
  success: 'bg-success-100 text-success-800',
  warn: 'bg-warn-100 text-warn-800',
  danger: 'bg-danger-100 text-danger-800',
  mono: 'bg-ink-700 text-paper-50',
};

export function Badge({ className, tone = 'neutral', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]',
        toneClasses[tone],
        className,
      )}
      {...props}
    />
  );
}
