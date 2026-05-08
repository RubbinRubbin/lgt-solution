import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, AlertTriangle, BellRing } from 'lucide-react';
import { prisma } from '@lgt/shared/db';
import { auth } from '@/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Stat } from '@/components/ui/stat';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';

const fmtCents = (c: number | null | undefined) =>
  c == null
    ? '—'
    : new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(c / 100);

const STATUS_TONE: Record<string, 'sun' | 'brand' | 'success' | 'neutral'> = {
  UPLOADED: 'sun',
  PARSED: 'brand',
  REVIEWED: 'success',
  SAVINGS_FOUND: 'success',
  NO_SAVINGS: 'neutral',
  ARCHIVED: 'neutral',
};

const REMINDER_STATUS_TONE: Record<string, 'sun' | 'success' | 'neutral' | 'danger'> = {
  SCHEDULED: 'sun',
  SENT: 'success',
  CANCELLED: 'neutral',
  FAILED: 'danger',
};

export default async function BillDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) return null;

  const bill = await prisma.bill.findUnique({
    where: { id },
    include: { reminders: { orderBy: { scheduledAt: 'asc' } } },
  });
  if (!bill) notFound();

  const ext = (bill.rawExtraction ?? {}) as Record<string, unknown>;
  const anomalies = Array.isArray(ext.anomalies) ? (ext.anomalies as string[]) : [];

  return (
    <div className="mx-auto max-w-page px-6 py-10 md:px-10">
      <Link
        href="/dashboard/bills"
        className="mb-6 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-eyebrow text-ink-400 hover:text-ink-700"
      >
        <ArrowLeft className="h-3 w-3" strokeWidth={2} />
        Tutte le bollette
      </Link>

      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-2.5">
            <Badge tone={STATUS_TONE[bill.status] ?? 'neutral'}>{bill.status}</Badge>
            <span className="font-mono text-[11px] uppercase tracking-eyebrow text-ink-400">
              Caricata {bill.createdAt.toLocaleString('it-IT')}
            </span>
          </span>
        }
        title={
          bill.supplier ?? (
            <span className="italic text-ink-400">In elaborazione</span>
          )
        }
        description={bill.serviceType ? `Servizio ${bill.serviceType}` : undefined}
      />

      {/* KPIs */}
      <section className="mt-10 grid gap-4 md:grid-cols-3">
        <Stat label="Importo" value={fmtCents(bill.amountCents)} highlight />
        <Stat
          label="Scadenza"
          value={
            bill.dueDate
              ? bill.dueDate.toLocaleDateString('it-IT', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : '—'
          }
        />
        <Stat
          label="POD / PDR"
          value={
            bill.podPdr ? (
              <span className="font-mono text-[20px]">{bill.podPdr}</span>
            ) : (
              '—'
            )
          }
        />
      </section>

      {/* Estrazione + anomalie */}
      <section className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <p className="eyebrow">Estrazione AI</p>
            <CardTitle>Dati strutturati</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-8 gap-y-4 text-sm md:grid-cols-2">
              <Field label="Tipo servizio" value={bill.serviceType ?? '—'} />
              <Field
                label="Periodo"
                value={(ext.period as string | undefined) ?? '—'}
              />
              <Field
                label="Tariffa"
                value={(ext.tariff as string | undefined) ?? '—'}
              />
              <Field
                label="Confidenza parser"
                value={
                  typeof ext.confidence === 'number'
                    ? `${Math.round(ext.confidence * 100)}%`
                    : '—'
                }
              />
              <Field
                label="Consumo luce"
                value={bill.consumptionKwh != null ? `${bill.consumptionKwh} kWh` : '—'}
              />
              <Field
                label="Consumo gas"
                value={bill.consumptionSm3 != null ? `${bill.consumptionSm3} Sm³` : '—'}
              />
            </dl>
          </CardContent>
        </Card>

        {anomalies.length > 0 ? (
          <Card className="border-warn-600/40 bg-warn-100/50">
            <CardHeader>
              <p className="eyebrow text-warn-800">⚠ Anomalie</p>
              <CardTitle className="text-warn-800">
                {anomalies.length} problemi rilevati
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-[13.5px] text-warn-800">
                {anomalies.map((a, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 flex-shrink-0"
                      strokeWidth={2}
                    />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : bill.status === 'UPLOADED' ? (
          <Card>
            <CardHeader>
              <p className="eyebrow">Stato</p>
              <CardTitle>Parsing in corso</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[13px] text-ink-400">
                Il PDF è in coda. Ricarica la pagina tra qualche secondo per vedere
                l'estrazione completa.
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <p className="eyebrow text-success-800">✓ Tutto regolare</p>
              <CardTitle className="text-success-800">Nessuna anomalia</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[13px] text-ink-500">
                Importi, conguagli e oneri risultano conformi.
              </p>
            </CardContent>
          </Card>
        )}
      </section>

      {/* Reminders */}
      <section className="mt-10">
        <header className="mb-5 flex items-baseline justify-between">
          <div>
            <p className="eyebrow">Solleciti</p>
            <h2 className="display-title mt-1 text-2xl text-ink-700">Programmati</h2>
          </div>
          <span className="font-mono text-[11px] uppercase tracking-eyebrow text-ink-400">
            Email · SMS · Auto
          </span>
        </header>

        {bill.reminders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink-200 bg-paper-50/40 px-6 py-10 text-center">
            <BellRing className="mx-auto h-5 w-5 text-ink-300" strokeWidth={1.5} />
            <p className="display-title mt-3 text-xl text-ink-700">
              Nessun sollecito ancora
            </p>
            <p className="mt-2 text-[13px] text-ink-400">
              Verranno generati automaticamente al termine del parsing del PDF.
            </p>
          </div>
        ) : (
          <DataTable>
            <Table>
              <THead>
                <TR>
                  <TH>Quando</TH>
                  <TH>Canale</TH>
                  <TH>Template</TH>
                  <TH>Destinatario</TH>
                  <TH>Stato</TH>
                </TR>
              </THead>
              <TBody>
                {bill.reminders.map((r) => (
                  <TR key={r.id}>
                    <TD className="text-ink-700">
                      {r.scheduledAt.toLocaleString('it-IT')}
                    </TD>
                    <TD>
                      <Badge tone={r.channel === 'EMAIL' ? 'brand' : 'sun'}>
                        {r.channel}
                      </Badge>
                    </TD>
                    <TD className="font-mono text-[11.5px] text-ink-500">
                      {r.template}
                    </TD>
                    <TD className="font-mono text-[12px] text-ink-500">
                      {r.recipient || '—'}
                    </TD>
                    <TD>
                      <Badge tone={REMINDER_STATUS_TONE[r.status] ?? 'neutral'}>
                        {r.status}
                      </Badge>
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

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-eyebrow text-ink-400">
        {label}
      </dt>
      <dd className="mt-1 text-[14px] text-ink-700">{value}</dd>
    </div>
  );
}
