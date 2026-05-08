import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, PhoneOutgoing, Users } from 'lucide-react';
import { prisma } from '@lgt/shared/db';
import { dispatchListAction } from '@/actions/lists';
import { auth } from '@/auth';
import { hasRole } from '@/lib/rbac';
import { PageHeader } from '@/components/ui/page-header';
import { Stat } from '@/components/ui/stat';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EmptyState } from '@/components/ui/empty-state';
import { DataTable, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';

const TYPE_LABEL: Record<string, string> = {
  REFERRAL: 'Referral',
  RIATTIVAZIONE: 'Riattivazione',
  WIN_BACK: 'Win-back',
};

const TYPE_TONE: Record<string, 'brand' | 'sun' | 'neutral'> = {
  REFERRAL: 'brand',
  RIATTIVAZIONE: 'sun',
  WIN_BACK: 'neutral',
};

export default async function ListDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) return null;

  const list = await prisma.contactList.findUnique({
    where: { id },
    include: {
      _count: { select: { contacts: true } },
      contacts: {
        take: 100,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { calls: true } },
        },
      },
    },
  });
  if (!list) notFound();

  const [totalCalls, dncCount] = await Promise.all([
    prisma.call.count({ where: { contact: { listId: list.id } } }),
    prisma.contact.count({ where: { listId: list.id, doNotCall: true } }),
  ]);

  const isAdmin = hasRole(session.user.role, 'ADMIN');

  return (
    <div className="mx-auto max-w-page px-6 py-10 md:px-10">
      <Link
        href="/dashboard/lists"
        className="mb-6 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-eyebrow text-ink-400 hover:text-ink-700"
      >
        <ArrowLeft className="h-3 w-3" strokeWidth={2} />
        Tutte le liste
      </Link>

      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-2.5">
            <Badge tone={TYPE_TONE[list.type] ?? 'neutral'}>
              {TYPE_LABEL[list.type] ?? list.type}
            </Badge>
            <span className="font-mono text-[11px] uppercase tracking-eyebrow text-ink-400">
              Caricata{' '}
              {list.createdAt.toLocaleDateString('it-IT', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </span>
        }
        title={list.name}
        description={list.description ?? undefined}
        actions={
          isAdmin && (
            <form
              action={dispatchListAction}
              className="flex items-center gap-2 rounded-2xl border border-ink-100 bg-paper-50 p-2 pl-4"
            >
              <input type="hidden" name="listId" value={list.id} />
              <div>
                <Label
                  htmlFor="callsPerMinute"
                  className="mb-0 inline-block normal-case tracking-normal text-[10px]"
                >
                  Cadenza
                </Label>
                <Input
                  id="callsPerMinute"
                  name="callsPerMinute"
                  type="number"
                  min={1}
                  max={120}
                  defaultValue={30}
                  className="h-9 w-16 px-2 text-center"
                />
              </div>
              <span className="text-[12px] text-ink-400">/ min</span>
              <Button type="submit" variant="primary" size="sm" className="ml-2">
                <PhoneOutgoing className="h-4 w-4" strokeWidth={1.75} />
                Lancia campagna
              </Button>
            </form>
          )
        }
      />

      {/* Sintesi metrics */}
      <section className="mt-10 grid gap-4 md:grid-cols-3">
        <Stat label="Contatti totali" value={list._count.contacts} />
        <Stat
          label="Chiamate effettuate"
          value={totalCalls}
          caption={
            list._count.contacts === 0
              ? '—'
              : `${Math.round((totalCalls / list._count.contacts) * 100)}% copertura`
          }
        />
        <Stat
          label="Opt-out (DNC)"
          value={dncCount}
          caption="Contatti rispettati GDPR"
        />
      </section>

      {/* Contacts table */}
      <section className="mt-12">
        <header className="mb-5 flex items-baseline justify-between">
          <h2 className="display-title text-2xl text-ink-700">Contatti</h2>
          <span className="font-mono text-[11px] uppercase tracking-eyebrow text-ink-400">
            Mostro i 100 più recenti
          </span>
        </header>

        {list.contacts.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" strokeWidth={1.5} />}
            title="Nessun contatto"
            description="Questa lista è vuota. Carica un CSV per popolarla."
          />
        ) : (
          <DataTable>
            <Table>
              <THead>
                <TR>
                  <TH>Nome</TH>
                  <TH>Referente</TH>
                  <TH className="text-right">Chiamate</TH>
                  <TH>Stato</TH>
                  <TH>Caricato</TH>
                </TR>
              </THead>
              <TBody>
                {list.contacts.map((c) => (
                  <TR key={c.id}>
                    <TD>
                      <span className="text-[14px] font-medium text-ink-700">
                        {c.firstName}
                        {c.lastName && (
                          <span className="text-ink-500"> {c.lastName}</span>
                        )}
                      </span>
                    </TD>
                    <TD className="text-ink-500">{c.referrerName ?? '—'}</TD>
                    <TD className="text-right tabular-nums text-ink-700">
                      {c._count.calls}
                    </TD>
                    <TD>
                      {c.doNotCall ? (
                        <Badge tone="danger">DNC</Badge>
                      ) : (
                        <Badge tone="success">Attivo</Badge>
                      )}
                    </TD>
                    <TD className="font-mono text-[12px] text-ink-400">
                      {c.createdAt.toLocaleDateString('it-IT', {
                        day: '2-digit',
                        month: '2-digit',
                      })}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </DataTable>
        )}
      </section>
    </div>
  );
}
