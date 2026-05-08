import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, FileSpreadsheet, Upload } from 'lucide-react';
import { uploadListAction } from '@/actions/lists';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { PageHeader } from '@/components/ui/page-header';

export const metadata = { title: 'Nuova lista' };

interface PageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function NewListPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const error = sp.error;

  async function handleSubmit(formData: FormData): Promise<void> {
    'use server';
    const result = await uploadListAction(formData);
    if (!result.ok) {
      redirect(`/dashboard/lists/new?error=${encodeURIComponent(result.message ?? 'fallito')}`);
    }
    redirect(result.listId ? `/dashboard/lists/${result.listId}` : '/dashboard/lists');
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10 md:px-10">
      <Link
        href="/dashboard/lists"
        className="mb-6 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-eyebrow text-ink-400 hover:text-ink-700"
      >
        <ArrowLeft className="h-3 w-3" strokeWidth={2} />
        Tutte le liste
      </Link>

      <PageHeader
        eyebrow="Liste · nuova"
        title="Carica una lista contatti"
        description="Il CSV deve contenere almeno colonne nome e telefono. Le altre (cognome, email, codice fiscale, referente) sono opzionali e supportano alias italiani."
      />

      {error && (
        <div className="mt-8 rounded-lg border border-danger-600/30 bg-danger-100/50 px-4 py-3 text-[13px] text-danger-800 animate-fade-in">
          {decodeURIComponent(error)}
        </div>
      )}

      <form action={handleSubmit} className="mt-10 space-y-7">
        <fieldset className="grid gap-6 md:grid-cols-2">
          <div className="md:col-span-2">
            <Label htmlFor="name">Nome lista</Label>
            <Input
              id="name"
              name="name"
              required
              maxLength={160}
              placeholder="Es. Referral Q2 2026 · clienti Giuseppe"
            />
          </div>

          <div>
            <Label htmlFor="type">Tipo campagna</Label>
            <Select id="type" name="type" required defaultValue="REFERRAL">
              <option value="REFERRAL">Referral — clienti segnalati</option>
              <option value="RIATTIVAZIONE">Riattivazione — ex clienti</option>
              <option value="WIN_BACK">Win-back — fornitori terzi</option>
            </Select>
          </div>

          <div>
            <Label htmlFor="description">Note (opzionale)</Label>
            <Textarea
              id="description"
              name="description"
              maxLength={500}
              rows={1}
              placeholder="Annotazioni interne"
            />
          </div>
        </fieldset>

        <div className="border-t border-ink-100 pt-7">
          <Label htmlFor="file">File CSV</Label>
          <div className="rounded-2xl border border-dashed border-ink-200 bg-paper-50/40 p-6">
            <div className="flex items-start gap-4">
              <div className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-lg bg-paper-200/60 text-ink-500">
                <FileSpreadsheet className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div className="flex-1">
                <Input
                  id="file"
                  name="file"
                  type="file"
                  accept=".csv,text/csv"
                  required
                  className="border-0 bg-transparent px-0 hover:border-0 focus:border-0"
                />
                <p className="mt-2 text-[12px] text-ink-400">
                  Max 5 MB. Numeri normalizzati in E.164. Header supportati (alias):{' '}
                  <code className="font-mono text-[11px] text-ink-500">
                    nome / firstName, cognome / lastName, telefono / phone, email,
                    referente / referrerName
                  </code>
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-ink-100 pt-6">
          <Link href="/dashboard/lists">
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
