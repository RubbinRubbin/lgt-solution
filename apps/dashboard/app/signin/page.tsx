import Link from 'next/link';
import { Mail } from 'lucide-react';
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

  async function googleSignIn() {
    'use server';
    await signIn('google', { redirectTo: sp.callbackUrl ?? '/dashboard' });
  }

  async function emailSignIn(formData: FormData) {
    'use server';
    const email = formData.get('email');
    if (typeof email === 'string' && email.length > 3) {
      await signIn('resend', {
        email,
        redirectTo: sp.callbackUrl ?? '/dashboard',
      });
    }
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
            Continua con l'account aziendale Google oppure ricevi un link di accesso
            sulla tua email.
          </p>

          {sp.error && (
            <div className="mt-6 rounded-lg border border-danger-600/30 bg-danger-100/50 px-4 py-3 text-[13px] text-danger-800">
              Errore di accesso. Riprova o contatta l'amministratore.
            </div>
          )}

          <form action={googleSignIn} className="mt-8">
            <Button type="submit" variant="primary" size="lg" className="w-full">
              <GoogleGlyph />
              Continua con Google
            </Button>
          </form>

          <div className="my-6 flex items-center gap-4">
            <span className="h-px flex-1 bg-ink-100" />
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-300">
              oppure
            </span>
            <span className="h-px flex-1 bg-ink-100" />
          </div>

          <form action={emailSignIn} className="space-y-3">
            <div>
              <Label htmlFor="email">Email aziendale</Label>
              <Input
                id="email"
                name="email"
                type="email"
                required
                placeholder="nome@lgt.example.com"
                autoComplete="email"
              />
            </div>
            <Button type="submit" variant="secondary" size="lg" className="w-full">
              <Mail className="h-4 w-4" strokeWidth={1.75} />
              Inviami il link di accesso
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

function GoogleGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#FFC107"
        d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-1 2.3-2 3v2.5h3.3c1.9-1.8 3-4.4 3-7.3z"
      />
      <path
        fill="#FF3D00"
        d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1H3v2.6C4.7 19.9 8.1 22 12 22z"
      />
      <path
        fill="#4CAF50"
        d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3C2.4 8.8 2 10.4 2 12s.4 3.2 1 4.6L6.4 14z"
      />
      <path
        fill="#1976D2"
        d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9C16.9 3 14.7 2 12 2 8.1 2 4.7 4.1 3 7.4L6.4 10c.8-2.4 3-4 5.6-4z"
      />
    </svg>
  );
}
