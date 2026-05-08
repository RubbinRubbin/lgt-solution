import { signIn } from '@/auth';

// Skeleton — sarà ridisegnato in Fase 3 (skill frontend-design)
export default function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md rounded-2xl border border-brand-200 bg-white p-8 shadow-sm">
        <p className="text-xs uppercase tracking-[0.18em] text-brand-500">LGT Solutions</p>
        <h1 className="mt-2 text-2xl font-semibold text-brand-900">Accedi alla dashboard</h1>
        <p className="mt-2 text-sm text-brand-700">
          Solo utenti autorizzati. L'accesso viene tracciato nell'audit log.
        </p>

        <form
          className="mt-6 space-y-3"
          action={async () => {
            'use server';
            const sp = await searchParams;
            await signIn('google', { redirectTo: sp.callbackUrl ?? '/dashboard' });
          }}
        >
          <button
            type="submit"
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-brand-300 bg-white text-sm font-medium text-brand-900 hover:bg-brand-50"
          >
            Continua con Google
          </button>
        </form>

        <form
          className="mt-3 space-y-3"
          action={async (formData) => {
            'use server';
            const email = formData.get('email');
            if (typeof email === 'string' && email.length > 3) {
              await signIn('resend', { email, redirectTo: '/dashboard' });
            }
          }}
        >
          <input
            name="email"
            type="email"
            required
            placeholder="email@dominio.it"
            className="h-11 w-full rounded-lg border border-brand-300 bg-white px-3 text-sm placeholder:text-brand-400 focus:border-brand-500 focus:outline-none"
          />
          <button
            type="submit"
            className="h-11 w-full rounded-lg bg-brand-700 text-sm font-medium text-white hover:bg-brand-800"
          >
            Invia link via email
          </button>
        </form>
      </div>
    </main>
  );
}
