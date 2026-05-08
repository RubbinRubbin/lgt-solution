import Link from 'next/link';
import { prisma } from '@lgt/shared/db';
import { auth } from '@/auth';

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
    <main className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-brand-500">Liste contatti</p>
          <h1 className="text-2xl font-semibold text-brand-900">Le tue liste</h1>
        </div>
        <Link
          href="/dashboard/lists/new"
          className="inline-flex h-10 items-center rounded-lg bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800"
        >
          + Nuova lista
        </Link>
      </header>

      {lists.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-brand-300 bg-white p-10 text-center text-brand-600">
          Ancora nessuna lista. Carica il primo CSV per iniziare.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-brand-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-brand-50 text-left text-xs uppercase tracking-wider text-brand-600">
              <tr>
                <th className="px-4 py-3 font-medium">Nome</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">Contatti</th>
                <th className="px-4 py-3 font-medium">Caricata il</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-100">
              {lists.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 font-medium text-brand-900">{l.name}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-medium text-brand-700">
                      {TYPE_LABEL[l.type] ?? l.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-brand-700">{l._count.contacts}</td>
                  <td className="px-4 py-3 text-brand-700">
                    {l.createdAt.toLocaleDateString('it-IT')}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/dashboard/lists/${l.id}`}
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
