import Link from 'next/link';
import { ArrowUpRight, Plus, Users } from 'lucide-react';
import { prisma } from '@lgt/shared/db';
import { auth } from '@/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { DataTable, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';

export const metadata = { title: 'Liste contatti' };

const TYPE_TONE: Record<string, 'brand' | 'sun' | 'neutral'> = {
  REFERRAL: 'brand',
  RIATTIVAZIONE: 'sun',
  WIN_BACK: 'neutral',
};

const TYPE_LABEL: Record<string, string> = {
  REFERRAL: 'Referral',
  RIATTIVAZIONE: 'Riattivazione',
  WIN_BACK: 'Win-back',
};

export default async function ListsPage() {
  const session = await auth();
  if (!session?.user) return null;

  const lists = await prisma.contactList.findMany({
    where: { archivedAt: null },
    include: { _count: { select: { contacts: true } } },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return (
    <div className="mx-auto max-w-page px-6 py-10 md:px-10">
      <PageHeader
        eyebrow="Operativo · Liste"
        title="Le tue liste contatti"
        description="CSV importati, normalizzati in E.164 e cifrati a livello applicativo. Da qui lanci le campagne outbound."
        actions={
          <Link href="/dashboard/lists/new">
            <Button variant="primary">
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Nuova lista
            </Button>
          </Link>
        }
      />

      <section className="mt-10">
        {lists.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" strokeWidth={1.5} />}
            title="Ancora nessuna lista"
            description="Carica il primo CSV con nome, cognome, telefono e referente per iniziare."
            action={
              <Link href="/dashboard/lists/new">
                <Button variant="primary">
                  Carica CSV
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
                  <TH>Nome lista</TH>
                  <TH>Tipo</TH>
                  <TH className="text-right">Contatti</TH>
                  <TH>Caricata</TH>
                  <TH className="w-12" />
                </TR>
              </THead>
              <TBody>
                {lists.map((l) => (
                  <TR key={l.id}>
                    <TD>
                      <Link
                        href={`/dashboard/lists/${l.id}`}
                        className="text-[14.5px] font-medium text-ink-700 hover:text-ink-800"
                      >
                        {l.name}
                      </Link>
                      {l.description && (
                        <p className="mt-0.5 text-[12px] text-ink-400 line-clamp-1">
                          {l.description}
                        </p>
                      )}
                    </TD>
                    <TD>
                      <Badge tone={TYPE_TONE[l.type] ?? 'neutral'}>
                        {TYPE_LABEL[l.type] ?? l.type}
                      </Badge>
                    </TD>
                    <TD className="text-right tabular-nums">
                      <span className="display-num text-[18px] text-ink-700">
                        {l._count.contacts}
                      </span>
                    </TD>
                    <TD className="text-ink-400">
                      {l.createdAt.toLocaleDateString('it-IT', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </TD>
                    <TD className="text-right">
                      <Link
                        href={`/dashboard/lists/${l.id}`}
                        aria-label="Apri lista"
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
