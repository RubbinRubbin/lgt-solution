import Link from 'next/link';
import { ArrowUpRight, CalendarCheck, CalendarX, FileText, Phone, Receipt, Users } from 'lucide-react';
import { auth } from '@/auth';
import { prisma } from '@lgt/shared/db';
import { PageHeader } from '@/components/ui/page-header';
import { Stat } from '@/components/ui/stat';
import { Badge } from '@/components/ui/badge';

export const metadata = { title: 'Dashboard' };

const CALENDAR_BANNERS: Record<string, { tone: 'ok' | 'warn'; text: string }> = {
  connected: { tone: 'ok', text: 'Google Calendar collegato con successo.' },
  'invalid-state': { tone: 'warn', text: 'Collegamento Calendar interrotto (state non valido). Riprova.' },
  'token-exchange-failed': { tone: 'warn', text: 'Google ha rifiutato il codice di autorizzazione. Riprova.' },
  'no-access-token': { tone: 'warn', text: 'Google non ha restituito un access token. Riprova.' },
  'missing-config': { tone: 'warn', text: 'GOOGLE_CLIENT_ID / SECRET non configurati sul server.' },
  'not-admin': { tone: 'warn', text: 'Solo un admin può collegare il Calendar.' },
  'google-access_denied': { tone: 'warn', text: 'Permesso negato in Google. Devi cliccare "Consenti" per collegare.' },
};

export default async function DashboardHome({
  searchParams,
}: {
  searchParams: Promise<{ calendar?: string }>;
}) {
  const session = await auth();
  const { calendar: calendarFlag } = await searchParams;

  const banner =
    calendarFlag && CALENDAR_BANNERS[calendarFlag]
      ? CALENDAR_BANNERS[calendarFlag]
      : calendarFlag?.startsWith('google-')
        ? { tone: 'warn' as const, text: `Errore Google: ${calendarFlag.replace('google-', '')}` }
        : undefined;

  const calendarAccount = await prisma.account.findFirst({
    where: { provider: 'google' },
    select: { providerAccountId: true, refresh_token: true, scope: true },
  });
  const calendarConnected = Boolean(
    calendarAccount?.refresh_token && calendarAccount.scope?.includes('calendar'),
  );

  const [listsCount, contactsCount, callsToday, appointmentsThisWeek, billsCount, recentLists] =
    await Promise.all([
      prisma.contactList.count({ where: { archivedAt: null } }),
      prisma.contact.count({ where: { doNotCall: false } }),
      prisma.call.count({
        where: { createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
      }),
      prisma.appointment.count({
        where: {
          scheduledAt: {
            gte: new Date(),
            lte: new Date(Date.now() + 7 * 86_400_000),
          },
        },
      }),
      prisma.bill.count(),
      prisma.contactList.findMany({
        where: { archivedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 4,
        include: { _count: { select: { contacts: true } } },
      }),
    ]);

  const greetingName = session?.user?.name?.split(' ')[0] ?? 'tutto';

  return (
    <div className="mx-auto max-w-page px-6 py-10 md:px-10">
      <PageHeader
        eyebrow="Dashboard · oggi"
        title={
          <>
            Buongiorno{' '}
            <span className="italic text-ink-500">{greetingName}</span>.
          </>
        }
        description="Lo stato operativo del sistema in tempo reale. Le liste caricate, le chiamate del giorno, gli appuntamenti della settimana."
      />

      {banner && (
        <div
          role="status"
          className={
            'mt-6 rounded-2xl border px-5 py-4 text-[13.5px] ' +
            (banner.tone === 'ok'
              ? 'border-brand-200 bg-brand-50 text-brand-800'
              : 'border-sun-200 bg-sun-50 text-sun-800')
          }
        >
          {banner.text}
        </div>
      )}

      {/* Calendar status card */}
      <section
        className={
          'mt-8 flex flex-col gap-4 rounded-2xl border p-5 md:flex-row md:items-center md:justify-between md:p-6 ' +
          (calendarConnected
            ? 'border-ink-100 bg-paper-50'
            : 'border-brand-200 bg-brand-50/40')
        }
      >
        <div className="flex items-start gap-4">
          <div
            className={
              'grid h-10 w-10 flex-shrink-0 place-items-center rounded-lg ' +
              (calendarConnected ? 'bg-paper-200/70 text-ink-500' : 'bg-brand-100 text-brand-700')
            }
          >
            {calendarConnected ? (
              <CalendarCheck className="h-[18px] w-[18px]" strokeWidth={1.75} />
            ) : (
              <CalendarX className="h-[18px] w-[18px]" strokeWidth={1.75} />
            )}
          </div>
          <div>
            <p className="text-[14px] font-medium text-ink-700">
              {calendarConnected ? 'Google Calendar collegato' : 'Google Calendar non collegato'}
            </p>
            <p className="mt-1 text-[12.5px] text-ink-400">
              {calendarConnected
                ? `Gli appuntamenti vengono creati su ${calendarAccount?.providerAccountId ?? 'il tuo account Google'}.`
                : 'Senza Calendar gli appuntamenti restano solo qui in dashboard. Collega per sincronizzarli.'}
            </p>
          </div>
        </div>
        <a
          href="/api/calendar/connect"
          className={
            'inline-flex items-center justify-center rounded-lg px-4 py-2 text-[12.5px] font-medium transition-colors ' +
            (calendarConnected
              ? 'border border-ink-200 text-ink-600 hover:bg-paper-100'
              : 'bg-brand-600 text-white hover:bg-brand-700')
          }
        >
          {calendarConnected ? 'Ri-autorizza' : 'Collega Google Calendar'}
        </a>
      </section>

      {/* KPIs — uno highlighted */}
      <section className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Liste attive"
          value={listsCount}
          caption={`${contactsCount.toLocaleString('it-IT')} contatti totali`}
        />
        <Stat
          label="Chiamate oggi"
          value={callsToday}
          caption="Aggiornato in tempo reale"
          highlight
        />
        <Stat
          label="Appuntamenti · 7gg"
          value={appointmentsThisWeek}
          caption="In agenda"
        />
        <Stat
          label="Bollette caricate"
          value={billsCount}
          caption="Tra parsing e archivio"
        />
      </section>

      {/* Sezione split: shortcuts + recent activity */}
      <section className="mt-12 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* Recent lists */}
        <div>
          <header className="mb-5 flex items-baseline justify-between">
            <h2 className="display-title text-2xl text-ink-700">Liste recenti</h2>
            <Link
              href="/dashboard/lists"
              className="font-mono text-[11px] uppercase tracking-eyebrow text-ink-400 hover:text-ink-700"
            >
              Tutte →
            </Link>
          </header>

          {recentLists.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ink-200 bg-paper-50/50 px-6 py-10 text-center">
              <p className="display-title text-xl text-ink-700">
                Ancora nessuna lista
              </p>
              <p className="mt-2 text-[13px] text-ink-400">
                Carica il primo CSV per iniziare a lavorare.
              </p>
              <Link
                href="/dashboard/lists/new"
                className="mt-4 inline-flex font-mono text-[11px] uppercase tracking-eyebrow text-sun-600 hover:text-sun-700"
              >
                Carica una lista →
              </Link>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-ink-100 bg-paper-50">
              {recentLists.map((l, i) => (
                <Link
                  key={l.id}
                  href={`/dashboard/lists/${l.id}`}
                  className={
                    'flex items-center gap-4 px-5 py-4 transition-colors hover:bg-paper-100/40 ' +
                    (i > 0 ? 'border-t border-ink-100' : '')
                  }
                >
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-[14.5px] font-medium text-ink-700">
                      {l.name}
                    </p>
                    <p className="mt-0.5 text-[12px] text-ink-400">
                      {l._count.contacts} contatti ·{' '}
                      {l.createdAt.toLocaleDateString('it-IT', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </p>
                  </div>
                  <Badge tone="brand">{l.type.replace('_', '-').toLowerCase()}</Badge>
                  <ArrowUpRight
                    className="h-4 w-4 flex-shrink-0 text-ink-300"
                    strokeWidth={1.75}
                  />
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Shortcuts */}
        <div>
          <h2 className="display-title mb-5 text-2xl text-ink-700">Azioni rapide</h2>
          <div className="space-y-3">
            <ShortcutCard
              href="/dashboard/lists/new"
              icon={Users}
              title="Carica nuova lista"
              caption="CSV con referente · auto-normalize numeri IT"
            />
            <ShortcutCard
              href="/dashboard/bills/new"
              icon={Receipt}
              title="Carica bolletta"
              caption="PDF · estrazione AI con Claude"
            />
            <ShortcutCard
              href="/dashboard/calls"
              icon={Phone}
              title="Storico chiamate"
              caption="Trascrizioni · esiti · riepiloghi"
            />
            <ShortcutCard
              href="/dashboard/lists"
              icon={FileText}
              title="Tutte le liste"
              caption="Filtra per tipo · campagne attive"
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function ShortcutCard({
  href,
  icon: Icon,
  title,
  caption,
  disabled,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  caption: string;
  disabled?: boolean;
}) {
  const inner = (
    <div
      className={
        'group flex items-center gap-4 rounded-2xl border border-ink-100 bg-paper-50 px-5 py-4 transition-all ' +
        (disabled
          ? 'cursor-not-allowed opacity-60'
          : 'hover:border-ink-200 hover:bg-paper-100/40')
      }
    >
      <div className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-lg bg-paper-200/60 text-ink-500">
        <Icon className="h-[17px] w-[17px]" strokeWidth={1.75} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-medium text-ink-700">{title}</p>
        <p className="mt-0.5 text-[12px] text-ink-400">{caption}</p>
      </div>
      {!disabled && (
        <ArrowUpRight
          className="h-4 w-4 text-ink-300 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink-500"
          strokeWidth={1.75}
        />
      )}
    </div>
  );

  if (disabled) return inner;
  return <Link href={href}>{inner}</Link>;
}
