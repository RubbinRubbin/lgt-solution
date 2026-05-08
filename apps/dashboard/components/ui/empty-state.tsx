import * as React from 'react';
import { cn } from '@/lib/cn';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-200 bg-paper-50/50 px-6 py-16 text-center',
        className,
      )}
    >
      {icon && (
        <div className="mb-5 grid h-14 w-14 place-items-center rounded-full bg-paper-200/60 text-ink-300">
          {icon}
        </div>
      )}
      <h3 className="display-title text-2xl text-ink-700">{title}</h3>
      {description && (
        <p className="mt-2 max-w-sm text-[14px] text-ink-400">{description}</p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
