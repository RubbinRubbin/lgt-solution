import * as React from 'react';
import { cn } from '@/lib/cn';

interface PageHeaderProps {
  /** Eyebrow uppercase tracked sopra il titolo. Stringa o JSX (per badge inline). */
  eyebrow?: React.ReactNode;
  /** Titolo display (serif Fraunces) */
  title: React.ReactNode;
  /** Sottotitolo (max-width reading) */
  description?: React.ReactNode;
  /** Azioni a destra del titolo */
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-col gap-6 border-b border-ink-100 pb-8 md:flex-row md:items-end md:justify-between',
        className,
      )}
    >
      <div className="max-w-reading">
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h1 className="display-title text-4xl font-light text-ink-700 md:text-5xl">
          {title}
        </h1>
        {description && (
          <p className="mt-3 text-[15px] leading-relaxed text-ink-400">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-shrink-0 items-center gap-3">{actions}</div>}
    </header>
  );
}
