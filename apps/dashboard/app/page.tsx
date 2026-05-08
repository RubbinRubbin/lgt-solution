import Link from 'next/link';
import { auth } from '@/auth';

// Skeleton placeholder. Il design definitivo viene fatto in Fase 3 con la skill `frontend-design`.
export default async function HomePage() {
  const session = await auth();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6">
      <div className="w-full max-w-xl rounded-2xl border border-brand-200 bg-white p-10 shadow-sm">
        <p className="text-xs uppercase tracking-[0.18em] text-brand-500">LGT Solutions</p>
        <h1 className="mt-2 text-3xl font-semibold text-brand-900">Dashboard di controllo</h1>
        <p className="mt-4 text-brand-700">
          Sistema AI vocale outbound, gestione liste, automazione bollette e solleciti.
        </p>

        <div className="mt-8 flex gap-3">
          {session ? (
            <Link
              href="/dashboard"
              className="inline-flex h-10 items-center rounded-lg bg-brand-700 px-5 text-sm font-medium text-white hover:bg-brand-800"
            >
              Vai alla dashboard
            </Link>
          ) : (
            <Link
              href="/signin"
              className="inline-flex h-10 items-center rounded-lg bg-brand-700 px-5 text-sm font-medium text-white hover:bg-brand-800"
            >
              Accedi
            </Link>
          )}
        </div>

        <p className="mt-10 text-xs text-brand-400">
          Codice proprietario di LGT Solutions · Fase 0 scaffold
        </p>
      </div>
    </main>
  );
}
