import Link from 'next/link';
import { ArrowUpRight, PhoneCall } from 'lucide-react';
import { prisma } from '@lgt/shared/db';
import { auth } from '@/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { DataTable, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';

export const metadata = { title: 'Chiamate' };

const STATUS_LABEL: Record<string, string> = {
  QUEUED: 'In coda',
  DIALING: 'Composizione',
  IN_PROGRESS: 'In corso',
  TRANSFERRED: 'Trasferita',
  COMPLETED: 'Completata',
  NO_ANSWER: 'Nessuna risposta',
  BUSY: 'Occupato',
  FAILED: 'Fallita',
  VOICEMAIL: 'Segreteria',
};

const STATUS_TONE: Record<string, 'brand' | 'sun' | 'success' | 'warn' | 'danger' | 'neutral'> = {
  QUEUED: 'neutral',
  DIALING: 'brand',
  IN_PROGRESS: 'brand',
  TRANSFERRED: 'sun',
  COMPLETED: 'success',
  NO_ANSWER: 'warn',
  BUSY: 'warn',
  FAILED: 'danger',
  VOICEMAIL: 'neutral',
};

const OUTCOME_LABEL: Record<string, string> = {
  APPOINTMENT_BOOKED: 'Appuntamento',
  INTERESTED_CALLBACK: 'Interessato · ricontatto',
  NOT_INTERESTED: 'Non interessato',
  WRONG_NUMBER: 'Numero errato',
  DO_NOT_CALL: 'Opt-out',
  TRANSFERRED_TO_HUMAN: 'Trasferita a operatore',
  NO_OUTCOME: '—',
};

const OUTCOME_TONE: Record<string, 'brand' | 'sun' | 'success' | 'warn' | 'danger' | 'neutral'> = {
  APPOINTMENT_BOOKED: 'success',
  INTERESTED_CALLBACK: 'brand',
  NOT_INTERESTED: 'neutral',
  WRONG_NUMBER: 'warn',
  DO_NOT_CALL: 'danger',
  TRANSFERRED_TO_HUMAN: 'sun',
  NO_OUTCOME: 'neutral',
};

const fmtDuration = (sec: number | null) => {
  if (sec == null) return '—';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};

const fmtDateTime = (d: Date | null) => {
  if (!d) return '—';
  return d.toLocaleString('it-IT', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export default async function CallsPage() {
  const session = await auth();
  if (!session?.user) return null;

  const calls = await prisma.call.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      contact: {
        select: {
          firstName: true,
          lastName: true,
          referrerName: true,
          list: { select: { name: true, type: true } },
        },
      },
    },
  });

  return (
    <div className="mx-auto max-w-page px-6 py-10 md:px-10">
      <PageHeader
        eyebrow="Operativo · Chiamate"
        title={
          <>
            Chiamate <span className="italic text-ink-500">registrate</span>
          </>
        }
        description="Storico completo: stato, esito, durata, trascrizione e riepilogo strutturato per ogni chiamata effettuata dall'agente vocale."
      />

      <section className="mt-10">
        {calls.length === 0 ? (
          <EmptyState
            icon={<PhoneCall className="h-6 w-6" strokeWidth={1.5} />}
            title="Ancora nessuna chiamata"
            description="Quando lanci una campagna da una lista contatti, le chiamate verranno registrate qui con trascrizione e riepilogo."
          />
        ) : (
          <DataTable>
            <Table>
              <THead>
                <TR>
                  <TH>Contatto</TH>
                  <TH>Lista</TH>
                  <TH>Data · ora</TH>
                  <TH className="text-right">Durata</TH>
                  <TH className="text-right">Tentativo</TH>
                  <TH>Stato</TH>
                  <TH>Esito</TH>
                  <TH className="w-12" />
                </TR>
              </THead>
              <TBody>
                {calls.map((c) => (
                  <TR key={c.id}>
                    <TD>
                      <Link
                        href={`/dashboard/calls/${c.id}`}
                        className="text-[14.5px] font-medium text-ink-700 hover:text-ink-800"
                      >
                        {c.contact.firstName}
                        {c.contact.lastName && (
                          <span className="text-ink-500"> {c.contact.lastName}</span>
                        )}
                      </Link>
                      {c.contact.referrerName && (
                        <p className="mt-0.5 text-[11.5px] text-ink-400">
                          ref. {c.contact.referrerName}
                        </p>
                      )}
                    </TD>
                    <TD>
                      <span className="text-[13px] text-ink-500">
                        {c.contact.list.name}
                      </span>
                    </TD>
                    <TD className="text-ink-500">
                      {fmtDateTime(c.startedAt ?? c.createdAt)}
                    </TD>
                    <TD className="text-right tabular-nums font-mono text-[12.5px] text-ink-700">
                      {fmtDuration(c.durationSec)}
                    </TD>
                    <TD className="text-right tabular-nums text-ink-500">
                      {c.attemptNumber}
                    </TD>
                    <TD>
                      <Badge tone={STATUS_TONE[c.status] ?? 'neutral'}>
                        {STATUS_LABEL[c.status] ?? c.status}
                      </Badge>
                    </TD>
                    <TD>
                      {c.outcome ? (
                        <Badge tone={OUTCOME_TONE[c.outcome] ?? 'neutral'}>
                          {OUTCOME_LABEL[c.outcome] ?? c.outcome}
                        </Badge>
                      ) : (
                        <span className="text-ink-300">—</span>
                      )}
                    </TD>
                    <TD className="text-right">
                      <Link
                        href={`/dashboard/calls/${c.id}`}
                        aria-label="Apri chiamata"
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
