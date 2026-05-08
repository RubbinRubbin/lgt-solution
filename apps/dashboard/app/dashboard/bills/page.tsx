import Link from 'next/link';
import { ArrowUpRight, Plus, Receipt } from 'lucide-react';
import { prisma } from '@lgt/shared/db';
import { auth } from '@/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { DataTable, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';

export const metadata = { title: 'Bollette' };

const STATUS_LABEL: Record<string, string> = {
  UPLOADED: 'In coda',
  PARSED: 'Estratta',
  REVIEWED: 'Verificata',
  SAVINGS_FOUND: 'Risparmio rilevato',
  NO_SAVINGS: 'OK · ottimizzata',
  ARCHIVED: 'Archiviata',
};

const STATUS_TONE: Record<string, 'sun' | 'brand' | 'success' | 'neutral'> = {
  UPLOADED: 'sun',
  PARSED: 'brand',
  REVIEWED: 'success',
  SAVINGS_FOUND: 'success',
  NO_SAVINGS: 'neutral',
  ARCHIVED: 'neutral',
};

const fmtCents = (c: number | null) =>
  c == null
    ? '—'
    : new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(c / 100);

export default async function BillsPage() {
  const session = await auth();
  if (!session?.user) return null;

  const bills = await prisma.bill.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: { _count: { select: { reminders: true } } },
  });

  return (
    <div className="mx-auto max-w-page px-6 py-10 md:px-10">
      <PageHeader
        eyebrow="Operativo · Bollette"
        title={
          <>
            Bollette <span className="italic text-ink-500">analizzate</span>
          </>
        }
        description="PDF caricati, parsing AI con Claude, anomalie tariffarie evidenziate, solleciti automatici email + SMS programmati su scadenza."
        actions={
          <Link href="/dashboard/bills/new">
            <Button variant="primary">
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Carica bolletta
            </Button>
          </Link>
        }
      />

      <section className="mt-10">
        {bills.length === 0 ? (
          <EmptyState
            icon={<Receipt className="h-6 w-6" strokeWidth={1.5} />}
            title="Nessuna bolletta caricata"
            description="Carica il primo PDF: Claude estrae fornitore, importo, scadenza, codici POD/PDR e anomalie."
            action={
              <Link href="/dashboard/bills/new">
                <Button variant="primary">
                  Carica PDF
                  <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
                </Button>
              </Link>
            }
          />
        ) : (
          <DataTable>
            <Table>
              <THead>
                <TR>
                  <TH>Fornitore</TH>
                  <TH>Tipo</TH>
                  <TH className="text-right">Importo</TH>
                  <TH>Scadenza</TH>
                  <TH>Stato</TH>
                  <TH className="text-right">Solleciti</TH>
                  <TH className="w-12" />
                </TR>
              </THead>
              <TBody>
                {bills.map((b) => (
                  <TR key={b.id}>
                    <TD>
                      <Link
                        href={`/dashboard/bills/${b.id}`}
                        className="text-[14.5px] font-medium text-ink-700 hover:text-ink-800"
                      >
                        {b.supplier ?? <span className="text-ink-400 italic">in elaborazione…</span>}
                      </Link>
                      {b.podPdr && (
                        <p className="mt-0.5 font-mono text-[11px] text-ink-400">
                          {b.podPdr}
                        </p>
                      )}
                    </TD>
                    <TD>
                      <span className="font-mono text-[12px] uppercase tracking-[0.06em] text-ink-500">
                        {b.serviceType ?? '—'}
                      </span>
                    </TD>
                    <TD className="text-right">
                      <span className="display-num text-[18px] text-ink-700">
                        {fmtCents(b.amountCents)}
                      </span>
                    </TD>
                    <TD className="text-ink-500">
                      {b.dueDate
                        ? b.dueDate.toLocaleDateString('it-IT', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </TD>
                    <TD>
                      <Badge tone={STATUS_TONE[b.status] ?? 'neutral'}>
                        {STATUS_LABEL[b.status] ?? b.status}
                      </Badge>
                    </TD>
                    <TD className="text-right tabular-nums text-ink-700">
                      {b._count.reminders}
                    </TD>
                    <TD className="text-right">
                      <Link
                        href={`/dashboard/bills/${b.id}`}
                        aria-label="Apri bolletta"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-300 hover:bg-paper-200/60 hover:text-ink-700"
                      >
                        <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
                      </Link>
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
