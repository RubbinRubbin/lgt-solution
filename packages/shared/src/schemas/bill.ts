import { z } from 'zod';

export const billServiceTypeEnum = z.enum(['luce', 'gas', 'dual', 'unknown']);
export type BillServiceType = z.infer<typeof billServiceTypeEnum>;

/**
 * Schema dell'estrazione campi da una bolletta.
 * Restituito da Claude in formato JSON dal worker bills.parse.
 */
export const billExtractionSchema = z.object({
  supplier: z.string().min(1),
  serviceType: billServiceTypeEnum,
  amountCents: z.number().int().nonnegative(),
  /** Data scadenza pagamento (ISO 8601 yyyy-mm-dd o datetime) */
  dueDate: z.string().min(1),
  /** Codice POD (luce, IT001E…) o PDR (gas) */
  podPdr: z.string().optional(),
  /** Mese/periodo bolletta (es. "Gennaio 2026", "Bimestre 1/2026") */
  period: z.string().optional(),
  consumptionKwh: z.number().int().nonnegative().optional(),
  consumptionSm3: z.number().int().nonnegative().optional(),
  /** Anomalie riscontrate (oneri impropri, conguagli sospetti, errori) */
  anomalies: z.array(z.string()).default([]),
  /** Tariffa applicata se identificabile (es. "PLACET", "Mercato libero", "Tutela") */
  tariff: z.string().optional(),
  /** Confidence 0-1 della parsing — se basso flagghiamo per review manuale */
  confidence: z.number().min(0).max(1).default(0.8),
});
export type BillExtraction = z.infer<typeof billExtractionSchema>;

export const reminderTemplateEnum = z.enum([
  'BILL_DUE_REMINDER_T7', // 7 giorni prima della scadenza
  'BILL_DUE_REMINDER_T1', // 1 giorno prima
  'BILL_OVERDUE',         // scaduta
  'SAVINGS_AVAILABLE',    // risparmio identificato → propone appuntamento
]);
export type ReminderTemplate = z.infer<typeof reminderTemplateEnum>;
