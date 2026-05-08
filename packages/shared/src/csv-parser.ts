import { parse as parseCsv } from 'csv-parse/sync';
import { contactCsvRowSchema, type ContactCsvRow } from './schemas/index.js';
import { tryNormalizePhone } from './phone.js';

export interface CsvParseResult {
  ok: ParsedContact[];
  errors: ParseError[];
  totalRows: number;
}

export interface ParsedContact extends ContactCsvRow {
  /** E.164 normalizzato */
  phoneE164: string;
  /** Hash SHA-256 deterministico per dedup (calcolato a valle, fuori da questo modulo) */
}

export interface ParseError {
  row: number;
  reason: string;
  raw: Record<string, string>;
}

const HEADER_ALIASES: Record<string, keyof ContactCsvRow> = {
  // firstName
  nome: 'firstName',
  name: 'firstName',
  firstname: 'firstName',
  'first name': 'firstName',
  // lastName
  cognome: 'lastName',
  surname: 'lastName',
  lastname: 'lastName',
  'last name': 'lastName',
  // phone
  telefono: 'phone',
  cellulare: 'phone',
  numero: 'phone',
  phone: 'phone',
  // email
  email: 'email',
  'e-mail': 'email',
  mail: 'email',
  // taxCode
  cf: 'taxCode',
  'codice fiscale': 'taxCode',
  taxcode: 'taxCode',
  'tax code': 'taxCode',
  // referrer
  referente: 'referrerName',
  'referente nome': 'referrerName',
  segnalato_da: 'referrerName',
  'segnalato da': 'referrerName',
  referrer: 'referrerName',
  'referrer name': 'referrerName',
};

function remapHeaders(row: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    const key = HEADER_ALIASES[k.trim().toLowerCase()] ?? k;
    out[key] = (v ?? '').trim();
  }
  return out;
}

/**
 * Parse di un file CSV (testo grezzo) in contatti validati e normalizzati.
 * Tollera header case-insensitive e alias italiani / inglesi.
 *
 * Righe invalide (numero malformato, schema fail) sono raccolte in `errors`
 * con motivo, in modo che la dashboard possa mostrarle all'utente.
 */
export function parseCsvText(text: string): CsvParseResult {
  const rows = parseCsv(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
    relax_column_count: true,
  }) as Array<Record<string, string>>;

  const ok: ParsedContact[] = [];
  const errors: ParseError[] = [];

  rows.forEach((raw, idx) => {
    const remapped = remapHeaders(raw);
    const parsed = contactCsvRowSchema.safeParse(remapped);
    if (!parsed.success) {
      errors.push({
        row: idx + 2, // +1 per header, +1 per 1-based
        reason: parsed.error.errors[0]?.message ?? 'invalid row',
        raw: remapped,
      });
      return;
    }
    const phone = tryNormalizePhone(parsed.data.phone);
    if (!phone) {
      errors.push({ row: idx + 2, reason: 'numero non normalizzabile', raw: remapped });
      return;
    }
    ok.push({
      ...parsed.data,
      phoneE164: phone.e164,
    });
  });

  return { ok, errors, totalRows: rows.length };
}
