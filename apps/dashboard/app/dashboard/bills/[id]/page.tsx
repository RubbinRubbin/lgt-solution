import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@lgt/shared/db';
import { auth } from '@/auth';

const fmtCents = (c: number | null | undefined) =>
  c == null
    ? '—'
    : new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(c / 100);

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
    include: {
      reminders: { orderBy: { scheduledAt: 'asc' } },
    },
  });
  if (!bill) notFound();

  const ext = (bill.rawExtraction ?? {}) as Record<string, unknown>;
  const anomalies = Array.isArray(ext.anomalies) ? (ext.anomalies as string[]) : [];

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <div className="mb-6">
        <Link
          href="/dashboard/bills"
          className="text-sm text-brand-600 hover:text-brand-800 hover:underline"
        >
          ← Tutte le bollette
        </Link>
      </div>

      <header className="mb-8">
        <p className="text-xs uppercase tracking-[0.18em] text-brand-500">Bolletta</p>
        <h1 className="text-2xl font-semibold text-brand-900">
          {bill.supplier ?? 'In elaborazione…'}
        </h1>
        <p className="mt-1 text-sm text-brand-700">
          Caricata {bill.createdAt.toLocaleString('it-IT')}
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-brand-200 bg-white p-6 shadow-sm">
          <p className="text-xs uppercase tracking-[0.16em] text-brand-500">Importo</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-brand-900">
            {fmtCents(bill.amountCents)}
          </p>
        </div>
        <div className="rounded-2xl border border-brand-200 bg-white p-6 shadow-sm">
          <p className="text-xs uppercase tracking-[0.16em] text-brand-500">Scadenza</p>
          <p className="mt-1 text-2xl font-semibold text-brand-900">
            {bill.dueDate ? bill.dueDate.toLocaleDateString('it-IT') : '—'}
          </p>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-brand-200 bg-white p-6 shadow-sm">
        <h2 className="text-sm font-medium uppercase tracking-wider text-brand-500">Estrazione</h2>
        <dl className="mt-4 grid gap-3 text-sm md:grid-cols-2">
          <div>
            <dt className="text-brand-500">Tipo servizio</dt>
            <dd className="mt-0.5 text-brand-900">{bill.serviceType ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-brand-500">POD / PDR</dt>
            <dd className="mt-0.5 font-mono text-brand-900">{bill.podPdr ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-brand-500">Consumo luce</dt>
            <dd className="mt-0.5 tabular-nums text-brand-900">
              {bill.consumptionKwh != null ? `${bill.consumptionKwh} kWh` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-brand-500">Consumo gas</dt>
            <dd className="mt-0.5 tabular-nums text-brand-900">
              {bill.consumptionSm3 != null ? `${bill.consumptionSm3} Sm³` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-brand-500">Stato</dt>
            <dd className="mt-0.5 text-brand-900">{bill.status}</dd>
          </div>
        </dl>
        {anomalies.length > 0 && (
          <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-medium text-amber-900">Anomalie rilevate</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800">
              {anomalies.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-brand-200 bg-white p-6 shadow-sm">
        <h2 className="text-sm font-medium uppercase tracking-wider text-brand-500">
          Solleciti programmati
        </h2>
        {bill.reminders.length === 0 ? (
          <p className="mt-3 text-sm text-brand-600">
            Nessun sollecito ancora. Verranno generati alla fine del parsing.
          </p>
        ) : (
          <table className="mt-4 w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-brand-500">
              <tr>
                <th className="pb-2 font-medium">Quando</th>
                <th className="pb-2 font-medium">Canale</th>
                <th className="pb-2 font-medium">Template</th>
                <th className="pb-2 font-medium">Stato</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-100">
              {bill.reminders.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 text-brand-700">{r.scheduledAt.toLocaleString('it-IT')}</td>
                  <td className="py-2 text-brand-700">{r.channel}</td>
                  <td className="py-2 font-mono text-xs text-brand-700">{r.template}</td>
                  <td className="py-2 text-brand-700">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
