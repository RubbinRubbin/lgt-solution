import { notFound } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@lgt/shared/db';
import { dispatchListAction } from '@/actions/lists';
import { auth } from '@/auth';
import { hasRole } from '@/lib/rbac';

const TYPE_LABEL: Record<string, string> = {
  REFERRAL: 'Referral',
  RIATTIVAZIONE: 'Riattivazione',
  WIN_BACK: 'Win-back',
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

  const totalCalls = await prisma.call.count({
    where: { contact: { listId: list.id } },
  });

  const isAdmin = hasRole(session.user.role, 'ADMIN');

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-6">
        <Link
          href="/dashboard/lists"
          className="text-sm text-brand-600 hover:text-brand-800 hover:underline"
        >
          ← Tutte le liste
        </Link>
      </div>

      <header className="mb-8 flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-brand-500">Lista contatti</p>
          <h1 className="text-2xl font-semibold text-brand-900">{list.name}</h1>
          <p className="mt-1 text-sm text-brand-700">
            <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-medium text-brand-700">
              {TYPE_LABEL[list.type] ?? list.type}
            </span>
            <span className="ml-3 text-brand-600">{list._count.contacts} contatti</span>
            <span className="ml-3 text-brand-600">{totalCalls} chiamate</span>
          </p>
        </div>

        {isAdmin && (
          <form action={dispatchListAction} className="flex items-center gap-2">
            <input type="hidden" name="listId" value={list.id} />
            <input
              name="callsPerMinute"
              type="number"
              min={1}
              max={120}
              defaultValue={30}
              className="h-10 w-24 rounded-lg border border-brand-300 bg-white px-3 text-sm tabular-nums focus:border-brand-500 focus:outline-none"
            />
            <span className="text-sm text-brand-600">chiamate/min</span>
            <button
              type="submit"
              className="ml-2 rounded-lg bg-brand-700 px-5 py-2 text-sm font-medium text-white hover:bg-brand-800"
            >
              Lancia campagna
            </button>
          </form>
        )}
      </header>

      <div className="overflow-hidden rounded-2xl border border-brand-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-brand-50 text-left text-xs uppercase tracking-wider text-brand-600">
            <tr>
              <th className="px-4 py-3 font-medium">Nome</th>
              <th className="px-4 py-3 font-medium">Referente</th>
              <th className="px-4 py-3 font-medium">Chiamate</th>
              <th className="px-4 py-3 font-medium">Caricato il</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-100">
            {list.contacts.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-medium text-brand-900">
                  {c.firstName} {c.lastName ?? ''}
                </td>
                <td className="px-4 py-3 text-brand-700">{c.referrerName ?? '—'}</td>
                <td className="px-4 py-3 tabular-nums text-brand-700">{c._count.calls}</td>
                <td className="px-4 py-3 text-brand-700">
                  {c.createdAt.toLocaleDateString('it-IT')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.contacts.length === 0 && (
          <div className="p-10 text-center text-brand-600">Nessun contatto in questa lista.</div>
        )}
      </div>
    </main>
  );
}
