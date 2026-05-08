import { auth, signOut } from '@/auth';

// Skeleton dashboard. Il vero design (KPI, vista chiamate, player, RBAC UI) arriva in Fase 3.
export default async function DashboardHome() {
  const session = await auth();

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-10 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-brand-500">LGT Solutions</p>
          <h1 className="text-2xl font-semibold text-brand-900">Dashboard</h1>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-brand-700">
            {session?.user?.email}{' '}
            <span className="ml-1 rounded bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-700">
              {session?.user?.role ?? 'VIEWER'}
            </span>
          </span>
          <form
            action={async () => {
              'use server';
              await signOut({ redirectTo: '/' });
            }}
          >
            <button className="rounded-lg border border-brand-300 bg-white px-3 py-1.5 text-sm font-medium text-brand-900 hover:bg-brand-50">
              Esci
            </button>
          </form>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { label: 'Liste contatti', value: '—' },
          { label: 'Chiamate oggi', value: '—' },
          { label: 'Appuntamenti fissati', value: '—' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-brand-200 bg-white p-6 shadow-sm"
          >
            <p className="text-xs uppercase tracking-[0.16em] text-brand-500">{kpi.label}</p>
            <p className="mt-2 text-3xl font-semibold text-brand-900">{kpi.value}</p>
          </div>
        ))}
      </section>

      <section className="mt-10 rounded-2xl border border-dashed border-brand-300 bg-white p-10 text-center text-brand-600">
        UI completa con KPI, chiamate live, player e RBAC verrà implementata nella{' '}
        <strong>Fase 3</strong> con la skill <code>frontend-design</code>.
      </section>
    </main>
  );
}
