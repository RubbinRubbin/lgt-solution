import Link from 'next/link';
import { uploadListAction } from '@/actions/lists';

// Skeleton form. UX raffinata in Fase 3 con frontend-design.
export default function NewListPage() {
  async function handleSubmit(formData: FormData): Promise<void> {
    'use server';
    const result = await uploadListAction(formData);
    if (!result.ok) {
      // TODO: in Phase 3 mostriamo un toast con il messaggio + dettaglio errori
      throw new Error(result.message ?? 'Upload fallito');
    }
    // success: redirect alla lista creata via revalidate
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <div className="mb-6">
        <Link
          href="/dashboard/lists"
          className="text-sm text-brand-600 hover:text-brand-800 hover:underline"
        >
          ← Tutte le liste
        </Link>
      </div>

      <h1 className="text-2xl font-semibold text-brand-900">Nuova lista contatti</h1>
      <p className="mt-2 text-sm text-brand-700">
        Carica un CSV con colonne <code>nome, cognome, telefono, referente</code> (alias supportati:{' '}
        <code>firstName, lastName, phone, referrerName</code>).
      </p>

      <form action={handleSubmit} className="mt-8 space-y-5">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-brand-900">Nome lista</label>
          <input
            name="name"
            required
            maxLength={160}
            className="h-11 w-full rounded-lg border border-brand-300 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none"
            placeholder="Es. Referral Q2 2026"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-brand-900">Tipo</label>
          <select
            name="type"
            required
            defaultValue="REFERRAL"
            className="h-11 w-full rounded-lg border border-brand-300 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none"
          >
            <option value="REFERRAL">Referral</option>
            <option value="RIATTIVAZIONE">Riattivazione clienti vecchi</option>
            <option value="WIN_BACK">Win-back fornitori terzi</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-brand-900">Note (opzionale)</label>
          <textarea
            name="description"
            maxLength={500}
            rows={2}
            className="w-full rounded-lg border border-brand-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-brand-900">File CSV</label>
          <input
            name="file"
            type="file"
            accept=".csv,text/csv"
            required
            className="block w-full text-sm text-brand-700 file:mr-4 file:rounded-lg file:border-0 file:bg-brand-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-brand-800 hover:file:bg-brand-200"
          />
          <p className="mt-1.5 text-xs text-brand-500">Max 5 MB. Numeri italiani normalizzati in E.164.</p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            href="/dashboard/lists"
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
