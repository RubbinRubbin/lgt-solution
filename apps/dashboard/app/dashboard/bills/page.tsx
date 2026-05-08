import Link from 'next/link';
import { prisma } from '@lgt/shared/db';
import { auth } from '@/auth';

const STATUS_LABEL: Record<string, string> = {
  UPLOADED: 'Caricata',
  PARSED: 'Estratta',
  REVIEWED: 'Verificata',
  SAVINGS_FOUND: 'Risparmio',
  NO_SAVINGS: 'OK',
  ARCHIVED: 'Archiviata',
};

const STATUS_COLOR: Record<string, string> = {
  UPLOADED: 'bg-yellow-100 text-yellow-800',
  PARSED: 'bg-blue-100 text-blue-800',
  REVIEWED: 'bg-green-100 text-green-800',
  SAVINGS_FOUND: 'bg-emerald-100 text-emerald-800',
  NO_SAVINGS: 'bg-brand-100 text-brand-700',
  ARCHIVED: 'bg-gray-100 text-gray-700',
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
    include: {
      _count: { select: { reminders: true } },
    },
  });

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-brand-500">Bollette</p>
          <h1 className="text-2xl font-semibold text-brand-900">Bollette caricate</h1>
        </div>
        <Link
          href="/dashboard/bills/new"
          className="inline-flex h-10 items-center rounded-lg bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800"
        >
          + Carica bolletta
        </Link>
      </header>

      {bills.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-brand-300 bg-white p-10 text-center text-brand-600">
          Ancora nessuna bolletta caricata.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-brand-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-brand-50 text-left text-xs uppercase tracking-wider text-brand-600">
              <tr>
                <th className="px-4 py-3 font-medium">Fornitore</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">Importo</th>
                <th className="px-4 py-3 font-medium">Scadenza</th>
                <th className="px-4 py-3 font-medium">Stato</th>
                <th className="px-4 py-3 font-medium">Solleciti</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-100">
              {bills.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 font-medium text-brand-900">{b.supplier ?? '—'}</td>
                  <td className="px-4 py-3 text-brand-700">{b.serviceType ?? '—'}</td>
                  <td className="px-4 py-3 tabular-nums text-brand-900">
                    {fmtCents(b.amountCents)}
                  </td>
                  <td className="px-4 py-3 text-brand-700">
                    {b.dueDate ? b.dueDate.toLocaleDateString('it-IT') : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        STATUS_COLOR[b.status] ?? 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {STATUS_LABEL[b.status] ?? b.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-brand-700">{b._count.reminders}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/dashboard/bills/${b.id}`}
                      className="text-sm font-medium text-brand-700 hover:underline"
                    >
                      Apri →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
