import * as React from 'react';
import { cn } from '@/lib/cn';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type = 'text', ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      'flex h-11 w-full rounded-lg border border-ink-200 bg-paper-50 px-3.5 text-sm text-ink-700 placeholder:text-ink-300',
      'transition-colors duration-150',
      'hover:border-ink-300 focus:border-brand-500 focus:bg-paper-50 focus:outline-none focus:ring-0',
      'disabled:cursor-not-allowed disabled:opacity-50',
      'file:mr-3 file:rounded-md file:border-0 file:bg-ink-700 file:px-3 file:py-2 file:text-[13px] file:font-medium file:text-paper-50 hover:file:bg-ink-600',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';
