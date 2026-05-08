import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, FileText, Sparkles, Upload } from 'lucide-react';
import { uploadBillAction } from '@/actions/bills';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';

export const metadata = { title: 'Carica bolletta' };

interface PageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function NewBillPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const error = sp.error;

  async function handleSubmit(formData: FormData): Promise<void> {
    'use server';
    const result = await uploadBillAction(formData);
    if (!result.ok) {
      redirect(`/dashboard/bills/new?error=${encodeURIComponent(result.message ?? 'fallito')}`);
    }
    redirect(`/dashboard/bills/${result.billId}`);
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10 md:px-10">
      <Link
        href="/dashboard/bills"
        className="mb-6 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-eyebrow text-ink-400 hover:text-ink-700"
      >
        <ArrowLeft className="h-3 w-3" strokeWidth={2} />
        Tutte le bollette
      </Link>

      <PageHeader
        eyebrow="Bollette · nuovo upload"
        title="Carica una bolletta"
        description="Il PDF viene letto direttamente da Claude Sonnet 4.6 (input multimodale, niente OCR esterno). Estrazione fornitore, importo, scadenza, POD/PDR, anomalie tariffarie, e schedulazione automatica dei solleciti email e SMS a 7 e 1 giorno dalla scadenza."
      />

      {error && (
        <div className="mt-8 rounded-lg border border-danger-600/30 bg-danger-100/50 px-4 py-3 text-[13px] text-danger-800 animate-fade-in">
          {decodeURIComponent(error)}
        </div>
      )}

      <form action={handleSubmit} className="mt-10 space-y-7">
        <div>
          <Label htmlFor="file">PDF bolletta</Label>
          <div className="rounded-2xl border border-dashed border-ink-200 bg-paper-50/40 p-6">
            <div className="flex items-start gap-4">
              <div className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-lg bg-paper-200/60 text-ink-500">
                <FileText className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div className="flex-1">
                <Input
                  id="file"
                  name="file"
                  type="file"
                  accept="application/pdf,.pdf"
                  required
                  className="border-0 bg-transparent px-0"
                />
                <p className="mt-2 text-[12px] text-ink-400">
                  Max 10 MB. Solo PDF. Fornitori riconosciuti: Enel, Eni Plenitude, Iren,
                  A2A, Edison, ed altri.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div>
          <Label htmlFor="contactId">Contact ID (opzionale)</Label>
          <Input
            id="contactId"
            name="contactId"
            placeholder="cuid del contatto associato"
            className="font-mono text-[12px]"
          />
          <p className="mt-2 text-[12px] text-ink-400">
            Lascia vuoto se non c'è ancora un Contact in DB. Selezione contestuale UX migliorata in arrivo.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-sun-200 bg-sun-50 px-4 py-3 text-[12.5px] text-sun-800">
          <Sparkles className="h-4 w-4 flex-shrink-0" strokeWidth={1.75} />
          <span>
            Dopo l'upload il parsing impiega ~10-30 secondi. Verrai reindirizzato alla
            scheda bolletta.
          </span>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-ink-100 pt-6">
          <Link href="/dashboard/bills">
            <Button variant="ghost">Annulla</Button>
          </Link>
          <Button type="submit" variant="primary">
            <Upload className="h-4 w-4" strokeWidth={1.75} />
            Carica e analizza
          </Button>
        </div>
      </form>
    </div>
  );
}
