import Link from 'next/link';
import { redirect } from 'next/navigation';
import { uploadBillAction } from '@/actions/bills';

export default function NewBillPage() {
  async function handleSubmit(formData: FormData): Promise<void> {
    'use server';
    const result = await uploadBillAction(formData);
    if (!result.ok) {
      throw new Error(result.message ?? 'Upload fallito');
    }
    redirect(`/dashboard/bills/${result.billId}`);
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <div className="mb-6">
        <Link
          href="/dashboard/bills"
          className="text-sm text-brand-600 hover:text-brand-800 hover:underline"
        >
          ← Tutte le bollette
        </Link>
      </div>

      <h1 className="text-2xl font-semibold text-brand-900">Carica bolletta</h1>
      <p className="mt-2 text-sm text-brand-700">
        Carica un PDF — Claude estrae fornitore, importo, scadenza, codici POD/PDR e
        anomalie tariffarie. Solleciti automatici a 7 e 1 giorni dalla scadenza.
      </p>

      <form action={handleSubmit} className="mt-8 space-y-5">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-brand-900">PDF bolletta</label>
          <input
            name="file"
            type="file"
            accept="application/pdf,.pdf"
            required
            className="block w-full text-sm text-brand-700 file:mr-4 file:rounded-lg file:border-0 file:bg-brand-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-brand-800 hover:file:bg-brand-200"
          />
          <p className="mt-1.5 text-xs text-brand-500">Max 10 MB. Estrazione automatica con Claude.</p>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-brand-900">
            Contact ID (opzionale)
          </label>
          <input
            name="contactId"
            type="text"
            placeholder="cuid del contatto associato"
            className="h-11 w-full rounded-lg border border-brand-300 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none"
          />
          <p className="mt-1.5 text-xs text-brand-500">
            Lasciare vuoto se non c'è ancora un Contact in DB. La selezione UX migliora in Fase 3.
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            href="/dashboard/bills"
            className="rounded-lg border border-brand-300 bg-white px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50"
          >
            Annulla
          </Link>
          <button
            type="submit"
            className="rounded-lg bg-brand-700 px-5 py-2 text-sm font-medium text-white hover:bg-brand-800"
          >
            Carica
          </button>
        </div>
      </form>
    </main>
  );
}
