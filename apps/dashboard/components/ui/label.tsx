import * as React from 'react';
import { cn } from '@/lib/cn';

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      'mb-2 block text-[11px] font-medium uppercase tracking-eyebrow text-ink-400',
      className,
    )}
    {...props}
  />
));
Label.displayName = 'Label';
