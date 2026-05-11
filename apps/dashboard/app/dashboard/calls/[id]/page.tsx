import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CalendarCheck, User } from 'lucide-react';
import { prisma } from '@lgt/shared/db';
import { auth } from '@/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Stat } from '@/components/ui/stat';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';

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
  APPOINTMENT_BOOKED: 'Appuntamento fissato',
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

interface TranscriptTurn {
  role: 'agent' | 'user' | string;
  text: string;
  ts?: number | string;
}

export default async function CallDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) return null;

  const call = await prisma.call.findUnique({
    where: { id },
    include: {
      contact: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          referrerName: true,
          list: { select: { id: true, name: true, type: true } },
        },
      },
      transcript: true,
      handledBy: { select: { name: true, email: true } },
      appointment: { select: { id: true, scheduledAt: true, status: true } },
    },
  });
  if (!call) notFound();

  const turns = (call.transcript?.turns ?? []) as unknown as TranscriptTurn[];
  const summary = (call.summary ?? null) as unknown as Record<string, unknown> | null;

  return (
    <div className="mx-auto max-w-page px-6 py-10 md:px-10">
      <Link
        href="/dashboard/calls"
        className="mb-6 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-eyebrow text-ink-400 hover:text-ink-700"
      >
        <ArrowLeft className="h-3 w-3" strokeWidth={2} />
        Tutte le chiamate
      </Link>

      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-2.5">
            <Badge tone={STATUS_TONE[call.status] ?? 'neutral'}>
              {STATUS_LABEL[call.status] ?? call.status}
            </Badge>
            {call.outcome && (
              <Badge tone={OUTCOME_TONE[call.outcome] ?? 'neutral'}>
                {OUTCOME_LABEL[call.outcome] ?? call.outcome}
              </Badge>
            )}
            <span className="font-mono text-[11px] uppercase tracking-eyebrow text-ink-400">
              {(call.startedAt ?? call.createdAt).toLocaleString('it-IT', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </span>
        }
        title={
          <>
            {call.contact.firstName}
            {call.contact.lastName && (
              <span className="italic text-ink-500"> {call.contact.lastName}</span>
            )}
          </>
        }
        description={
          call.contact.referrerName
            ? `Referente: ${call.contact.referrerName} · Lista: ${call.contact.list.name}`
            : `Lista: ${call.contact.list.name}`
        }
      />

      {/* Metriche */}
      <section className="mt-10 grid gap-4 md:grid-cols-3">
        <Stat label="Durata" value={fmtDuration(call.durationSec)} />
        <Stat
          label="Tentativo"
          value={String(call.attemptNumber)}
          caption="Numero della sequenza re-call"
        />
        <Stat
          label="Costo"
          value={
            call.costCents != null
              ? new Intl.NumberFormat('it-IT', {
                  style: 'currency',
                  currency: 'EUR',
                }).format(call.costCents / 100)
              : '—'
          }
          caption="Crediti agente vocale"
        />
      </section>

      {/* Trasferimento + appuntamento */}
      {(call.handledBy || call.appointment) && (
        <section className="mt-10 grid gap-4 md:grid-cols-2">
          {call.handledBy && (
            <div className="surface rounded-2xl p-5">
              <p className="eyebrow mb-2">Trasferita a</p>
              <div className="flex items-center gap-2 text-ink-700">
                <User className="h-4 w-4 text-ink-400" strokeWidth={1.75} />
                <span className="text-[14.5px] font-medium">
                  {call.handledBy.name ?? call.handledBy.email}
                </span>
              </div>
              {call.transferredAt && (
                <p className="mt-1 font-mono text-[11px] text-ink-400">
                  {call.transferredAt.toLocaleString('it-IT')}
                </p>
              )}
            </div>
          )}
          {call.appointment && (
            <Link
              href={`/dashboard/calls/${call.id}`}
              className="surface block rounded-2xl p-5 transition-colors hover:bg-paper-100/40"
            >
              <p className="eyebrow mb-2">Appuntamento</p>
              <div className="flex items-center gap-2 text-ink-700">
                <CalendarCheck className="h-4 w-4 text-success-600" strokeWidth={1.75} />
                <span className="text-[14.5px] font-medium">
                  {call.appointment.scheduledAt.toLocaleString('it-IT', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="mt-1 font-mono text-[11px] uppercase tracking-eyebrow text-ink-400">
                {call.appointment.status}
              </p>
            </Link>
          )}
        </section>
      )}

      {/* Audio */}
      {call.recordingUrl && (
        <section className="mt-12">
          <h2 className="display-title mb-4 text-2xl text-ink-700">Registrazione</h2>
          <div className="surface rounded-2xl p-5">
            <audio
              controls
              preload="metadata"
              src={call.recordingUrl}
              className="w-full"
            >
              Il tuo browser non supporta l&apos;elemento audio.
            </audio>
          </div>
        </section>
      )}

      {/* Summary */}
      <section className="mt-12">
        <h2 className="display-title mb-4 text-2xl text-ink-700">Riepilogo</h2>
        {summary ? (
          <div className="surface rounded-2xl p-6">
            <dl className="grid gap-4 md:grid-cols-2">
              {Object.entries(summary).map(([k, v]) => (
                <div key={k}>
                  <dt className="eyebrow mb-1.5">{k.replace(/_/g, ' ')}</dt>
                  <dd className="text-[14px] leading-relaxed text-ink-700">
                    {typeof v === 'string'
                      ? v
                      : Array.isArray(v)
                        ? (
                            <ul className="list-disc pl-4 space-y-1">
                              {(v as unknown[]).map((item, i) => (
                                <li key={i}>{String(item)}</li>
                              ))}
                            </ul>
                          )
                        : JSON.stringify(v)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <p className="text-[13px] text-ink-400">
            Nessun riepilogo strutturato per questa chiamata.
          </p>
        )}
      </section>

      {/* Trascrizione */}
      <section className="mt-12">
        <header className="mb-4 flex items-baseline justify-between">
          <h2 className="display-title text-2xl text-ink-700">Trascrizione</h2>
          {turns.length > 0 && (
            <span className="font-mono text-[11px] uppercase tracking-eyebrow text-ink-400">
              {turns.length} turni
            </span>
          )}
        </header>

        {turns.length === 0 ? (
          <EmptyState
            title="Nessuna trascrizione"
            description="Verrà generata automaticamente al termine della chiamata dall'agente vocale."
          />
        ) : (
          <div className="space-y-3">
            {turns.map((t, i) => {
              const isAgent = t.role === 'agent';
              return (
                <div
                  key={i}
                  className={
                    'flex ' + (isAgent ? 'justify-start' : 'justify-end')
                  }
                >
                  <div
                    className={
                      'max-w-[80%] rounded-2xl px-4 py-3 ' +
                      (isAgent
                        ? 'bg-paper-100 border border-ink-100 text-ink-700'
                        : 'bg-ink-700 text-paper-50')
                    }
                  >
                    <p
                      className={
                        'mb-1 font-mono text-[10px] uppercase tracking-eyebrow ' +
                        (isAgent ? 'text-ink-400' : 'text-paper-300')
                      }
                    >
                      {isAgent ? 'Agente' : 'Contatto'}
                    </p>
                    <p className="text-[14px] leading-relaxed">{t.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
