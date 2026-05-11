import Link from 'next/link';
import { LogIn } from 'lucide-react';
import { signIn } from '@/auth';
import { Wordmark } from '@/components/brand/wordmark';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const dynamic = 'force-dynamic';

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const sp = await searchParams;

  async function credentialsSignIn(formData: FormData) {
    'use server';
    const email = formData.get('email');
    const password = formData.get('password');
    await signIn('credentials', {
      email: typeof email === 'string' ? email : '',
      password: typeof password === 'string' ? password : '',
      redirectTo: sp.callbackUrl ?? '/dashboard',
    });
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
      {/* Pannello editoriale (desktop only) */}
      <aside className="relative hidden overflow-hidden bg-ink-700 lg:flex lg:flex-col lg:justify-between lg:p-12">
        {/* Texture grid + arco */}
        <div
          className="absolute inset-0 bg-grid-fine [background-size:64px_64px] opacity-[0.06]"
          aria-hidden
        />
        <div
          className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-sun-500/20 blur-3xl"
          aria-hidden
        />

        <div className="relative">
          <Link href="/" className="inline-flex">
            <span className="font-display text-[22px] tracking-[-0.02em] text-paper-50">
              LGT
            </span>
            <span className="ml-2 mt-2 font-sans text-[10px] font-medium uppercase tracking-eyebrow text-paper-300">
              Solutions
            </span>
          </Link>
        </div>

        <div className="relative">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-sun-400">
            <span className="inline-block h-1 w-6 align-middle bg-sun-500 mr-3" />
            Accesso operatori
          </p>
          <p className="display-title mt-6 max-w-md text-4xl font-light text-paper-50">
            Le liste, le chiamate, le bollette.{' '}
            <span className="italic text-paper-200">Ogni giorno, sotto controllo.</span>
          </p>
          <p className="mt-6 max-w-sm text-[14px] leading-relaxed text-paper-300">
            L'accesso è riservato agli operatori autorizzati di LGT Solutions. Ogni
            sessione viene tracciata nell'audit log a fini GDPR.
          </p>
        </div>

        <div className="relative font-mono text-[10px] uppercase tracking-[0.14em] text-paper-300/60">
          Altalogik · we provide solutions
        </div>
      </aside>

      {/* Form pannello */}
      <main className="flex flex-col justify-center bg-paper px-6 py-10 md:px-10">
        <div className="mx-auto w-full max-w-sm lg:max-w-md">
          <div className="lg:hidden mb-8">
            <Wordmark />
          </div>

          <p className="eyebrow">Sistema operativo</p>
          <h1 className="display-title mt-3 text-4xl font-light text-ink-700">
            Accedi alla{' '}
            <span className="italic text-ink-500">tua</span> dashboard
          </h1>
          <p className="mt-3 text-[14px] text-ink-400">
            Inserisci le credenziali fornite dall'amministratore di sistema.
          </p>

          {sp.error && (
            <div className="mt-6 rounded-lg border border-danger-600/30 bg-danger-100/50 px-4 py-3 text-[13px] text-danger-800">
              Credenziali non valide. Riprova o contatta l'amministratore.
            </div>
          )}

          <form action={credentialsSignIn} className="mt-8 space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                required
                placeholder="admin@lgt.it"
                autoComplete="email"
              />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                required
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </div>
            <Button type="submit" variant="primary" size="lg" className="w-full">
              <LogIn className="h-4 w-4" strokeWidth={1.75} />
              Accedi
            </Button>
          </form>

          <p className="mt-10 text-[12px] text-ink-300">
            Procedendo accetti la nostra{' '}
            <span className="text-ink-500 underline-offset-4 hover:underline">
              privacy policy
            </span>{' '}
            interna.
          </p>
        </div>
      </main>
    </div>
  );
}
