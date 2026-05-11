'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Users, Receipt, PhoneCall, Sparkles } from 'lucide-react';
import { Wordmark } from '@/components/brand/wordmark';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, ready: true, exact: true },
  { href: '/dashboard/lists', label: 'Liste contatti', icon: Users, ready: true, exact: false },
  { href: '/dashboard/bills', label: 'Bollette', icon: Receipt, ready: true, exact: false },
  { href: '/dashboard/calls', label: 'Chiamate', icon: PhoneCall, ready: true, exact: false },
] as const;

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 flex-shrink-0 border-r border-ink-100 bg-paper-100/40 lg:flex lg:flex-col">
      {/* Brand lockup */}
      <div className="flex h-16 items-center border-b border-ink-100 px-5">
        <Link href="/dashboard" aria-label="LGT Solutions">
          <Wordmark variant="full" />
        </Link>
      </div>

      {/* Eyebrow di sezione */}
      <div className="px-5 pt-7">
        <p className="eyebrow">Operativo</p>
      </div>

      <nav className="mt-3 flex-1 space-y-0.5 px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.ready ? item.href : '#'}
              aria-disabled={!item.ready}
              className={cn(
                'group flex h-10 items-center gap-3 rounded-lg px-3 text-[13.5px] transition-colors',
                isActive
                  ? 'bg-ink-700 text-paper-50'
                  : 'text-ink-500 hover:bg-paper-200/60 hover:text-ink-700',
                !item.ready && 'cursor-not-allowed opacity-50',
              )}
            >
              <Icon
                className={cn(
                  'h-[17px] w-[17px] flex-shrink-0',
                  isActive ? 'text-paper-50' : 'text-ink-300 group-hover:text-ink-500',
                )}
                strokeWidth={1.75}
              />
              <span className="flex-1">{item.label}</span>
              {!item.ready && (
                <span className="text-[9px] font-medium uppercase tracking-eyebrow text-ink-300">
                  Soon
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer: ambiente + versione */}
      <div className="border-t border-ink-100 p-5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-sun-500" strokeWidth={1.75} />
          <p className="text-[11px] text-ink-400">
            <span className="font-medium text-ink-500">v0.1</span> · {new Date().getFullYear()}
          </p>
        </div>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-300">
          Altalogik · LGT
        </p>
        <Badge tone="neutral" className="mt-3 normal-case tracking-normal">
          {process.env.NODE_ENV === 'production' ? 'Produzione' : 'Dev'}
        </Badge>
      </div>
    </aside>
  );
}
