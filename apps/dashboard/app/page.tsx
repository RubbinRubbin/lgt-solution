import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { auth } from '@/auth';
import { Wordmark } from '@/components/brand/wordmark';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await auth();

  return (
    <div className="relative isolate min-h-screen overflow-hidden">
      {/* Sfondo: griglia sottile + arco decorativo */}
      <div
        className="absolute inset-0 -z-10 bg-grid-fine [background-size:48px_48px] opacity-40"
        aria-hidden
      />
      <div
        className="absolute -right-40 top-1/3 -z-10 h-[600px] w-[600px] rounded-full bg-sun-500/10 blur-3xl"
        aria-hidden
      />

      <header className="mx-auto flex max-w-page items-center justify-between px-6 py-6 md:px-10 md:py-8">
        <Wordmark variant="full" />
        <div className="flex items-center gap-2">
          {session ? (
            <Link href="/dashboard">
              <Button variant="primary" size="sm">
                Dashboard
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </Link>
          ) : (
            <Link href="/signin">
              <Button variant="primary" size="sm">
                Accedi
              </Button>
            </Link>
          )}
        </div>
      </header>

      <section className="mx-auto max-w-page px-6 pb-16 pt-12 md:px-10 md:pt-24">
        <p className="eyebrow mb-6 animate-fade-in">
          <span className="inline-block h-1 w-6 align-middle bg-sun-500 mr-3" />
          Sistema operativo · LGT
        </p>
        <h1 className="display-title max-w-4xl animate-fade-up text-5xl font-light text-ink-700 md:text-7xl lg:text-[88px]">
          Consulenza energetica,{' '}
          <span className="italic text-ink-500">operata da</span> intelligenza
          artificiale.
        </h1>
        <p
          className="mt-8 max-w-reading text-[17px] leading-relaxed text-ink-400 animate-fade-up"
          style={{ animationDelay: '120ms' }}
        >
          Liste contatti, voce clonata, bollette analizzate, solleciti automatici.
          Tutto in un'unica piattaforma proprietaria di LGT Solutions, costruita
          per chi tutela davvero il cliente.
        </p>

        <div
          className="mt-12 flex animate-fade-up items-center gap-4"
          style={{ animationDelay: '240ms' }}
        >
          {session ? (
            <Link href="/dashboard">
              <Button variant="primary" size="lg">
                Apri la dashboard
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </Link>
          ) : (
            <Link href="/signin">
              <Button variant="primary" size="lg">
                Accedi al sistema
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </Link>
          )}
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-300">
            Solo utenti autorizzati
          </p>
        </div>
      </section>

      {/* Tre pillar editoriali */}
      <section className="mx-auto grid max-w-page gap-px border-y border-ink-100 bg-ink-100 md:grid-cols-3">
        {[
          {
            n: '01',
            title: 'Voce clonata, conversazione vera',
            body:
              'Agente vocale outbound con voce di Giuseppe. Script multi-tipo, gestione obiezioni, transfer in tempo reale all\'operatore.',
          },
          {
            n: '02',
            title: 'Bollette lette dall\'IA',
            body:
              'Carichi il PDF, l\'agente estrae fornitore, importo, scadenza, anomalie. Solleciti email + SMS automatici.',
          },
          {
            n: '03',
            title: 'Codice tuo, dati tuoi',
            body:
              'Sorgente proprietario. Cifratura field-level su PII. GDPR. Niente lock-in. Niente markup sui crediti.',
          },
        ].map((p, i) => (
          <article
            key={p.n}
            className="animate-fade-up bg-paper px-6 py-12 md:px-10 md:py-16"
            style={{ animationDelay: `${300 + i * 80}ms` }}
          >
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-sun-600">
              {p.n}
            </p>
            <h3 className="display-title mt-6 text-2xl text-ink-700 md:text-3xl">
              {p.title}
            </h3>
            <p className="mt-4 text-[14.5px] leading-relaxed text-ink-400">{p.body}</p>
          </article>
        ))}
      </section>

      <footer className="mx-auto max-w-page px-6 py-10 md:px-10">
        <div className="flex flex-col items-start justify-between gap-4 text-[12px] text-ink-300 md:flex-row md:items-center">
          <p>
            © {new Date().getFullYear()} LGT Solutions · Consulenza energetica e tutela
            clienti
          </p>
          <p className="font-mono uppercase tracking-[0.14em]">
            Built by Altalogik · we provide solutions
          </p>
        </div>
      </footer>
    </div>
  );
}
