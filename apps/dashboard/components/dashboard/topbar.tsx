import { LogOut } from 'lucide-react';
import { signOut } from '@/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Wordmark } from '@/components/brand/wordmark';

interface TopbarProps {
  user: {
    email?: string | null;
    name?: string | null;
    role: 'ADMIN' | 'OPERATORE' | 'VIEWER';
  };
}

const ROLE_LABEL: Record<TopbarProps['user']['role'], string> = {
  ADMIN: 'Admin',
  OPERATORE: 'Operatore',
  VIEWER: 'Viewer',
};

const ROLE_TONE: Record<TopbarProps['user']['role'], 'mono' | 'brand' | 'neutral'> = {
  ADMIN: 'mono',
  OPERATORE: 'brand',
  VIEWER: 'neutral',
};

export function Topbar({ user }: TopbarProps) {
  const initials = (user.email ?? '?').slice(0, 2).toUpperCase();

  async function handleSignOut() {
    'use server';
    await signOut({ redirectTo: '/' });
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-ink-100 bg-paper/80 px-6 backdrop-blur-md">
      {/* Mobile: wordmark visible (sidebar nascosta) */}
      <div className="lg:hidden">
        <Wordmark variant="compact" />
      </div>

      {/* Desktop: spazio per breadcrumb future */}
      <div className="hidden lg:block" />

      <div className="flex items-center gap-4">
        <Badge tone={ROLE_TONE[user.role]}>{ROLE_LABEL[user.role]}</Badge>
        <div className="hidden items-center gap-2.5 md:flex">
          <div className="grid h-8 w-8 place-items-center rounded-full border border-ink-200 bg-paper-50 font-mono text-[11px] font-medium uppercase text-ink-500">
            {initials}
          </div>
          <span className="text-[13px] text-ink-500">{user.email}</span>
        </div>
        <form action={handleSignOut}>
          <Button type="submit" variant="ghost" size="sm" aria-label="Esci">
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
            <span className="hidden md:inline">Esci</span>
          </Button>
        </form>
      </div>
    </header>
  );
}
