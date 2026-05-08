import { cn } from '@/lib/cn';

interface WordmarkProps {
  className?: string;
  /** Variante: full = icona + LGT + ·SOLUTIONS · monogramma compatto */
  variant?: 'full' | 'compact' | 'mono';
}

/**
 * Wordmark editoriale: monogramma circolare (LGT in serif) +
 * lockup orizzontale "Solutions". Sobrio, professionale.
 */
export function Wordmark({ className, variant = 'full' }: WordmarkProps) {
  if (variant === 'mono') {
    return <Monogram className={className} />;
  }

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <Monogram />
      {variant === 'full' && (
        <div className="flex flex-col leading-none">
          <span className="font-display text-[19px] tracking-[-0.02em] text-ink-700">
            LGT
          </span>
          <span className="mt-0.5 font-sans text-[9px] font-medium uppercase tracking-eyebrow text-ink-400">
            Solutions
          </span>
        </div>
      )}
    </div>
  );
}

function Monogram({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'relative grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-ink-700 text-paper-50',
        className,
      )}
      aria-hidden
    >
      {/* sottile arco "energia" */}
      <span className="absolute -right-2 -top-2 h-6 w-6 rounded-full border border-sun-400/40" />
      <span className="font-display text-[15px] font-medium leading-none tracking-tight">
        L
      </span>
    </div>
  );
}
