import type { Job, Queue } from 'bullmq';
import type pino from 'pino';
import Anthropic from '@anthropic-ai/sdk';
import { prisma } from '@lgt/shared/db';
import { readBillPdf } from '@lgt/shared/storage';
import { billExtractionSchema, type BillExtraction } from '@lgt/shared/schemas';

export interface BillParseJobData {
  billId: string;
}

const SYSTEM_PROMPT = `Sei un esperto di bollette energetiche italiane.
Riceverai un PDF di bolletta luce o gas. Devi estrarre i campi in formato JSON RIGOROSO.

Linee guida:
- supplier: nome del fornitore (Enel Energia, Eni Plenitude, Iren, A2A, ecc.)
- serviceType: "luce" | "gas" | "dual" | "unknown"
- amountCents: importo TOTALE in CENTESIMI di euro (es. €82,50 = 8250)
- dueDate: data scadenza pagamento, formato ISO yyyy-mm-dd
- podPdr: codice POD (luce, formato ITxxxExxxxxxxxx) o PDR (gas, 14 cifre); ometti se non visibile
- period: descrizione periodo bolletta (es. "Gennaio 2026", "Bimestre 1/2026")
- consumptionKwh: consumo luce in kWh, intero
- consumptionSm3: consumo gas in Sm³, intero
- tariff: nome offerta tariffaria (PLACET, Mercato Libero, Tutela, ecc.)
- anomalies: lista di stringhe in italiano per anomalie riscontrate (oneri impropri,
  conguagli sospetti, importi non spiegati, doppi addebiti). Vuota se tutto regolare.
- confidence: 0-1 quanto sei sicuro dell'estrazione (basso se la bolletta è poco leggibile)

Restituisci SOLO il JSON, niente testo prima o dopo.`;

export async function processBillParse(
  job: Job<BillParseJobData>,
  reminderQueue: Queue,
  logger: pino.Logger,
  anthropicApiKey: string | undefined,
): Promise<{ skipped?: boolean; extraction?: BillExtraction }> {
  const { billId } = job.data;

  if (!anthropicApiKey) {
    logger.warn({ billId }, 'ANTHROPIC_API_KEY missing, skipping bill parse');
    return { skipped: true };
  }

  const bill = await prisma.bill.findUnique({ where: { id: billId } });
  if (!bill) throw new Error(`bill not found: ${billId}`);
  if (bill.status === 'PARSED' || bill.status === 'REVIEWED') {
    return { skipped: true };
  }

  const pdfBuf = await readBillPdf(billId);
  const pdfBase64 = pdfBuf.toString('base64');

  const client = new Anthropic({ apiKey: anthropicApiKey });
  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2048,
    system: [
      { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
    ],
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'document',
            source: {
              type: 'base64',
              media_type: 'application/pdf',
              data: pdfBase64,
            },
          },
          {
            type: 'text',
            text: 'Estrai i campi della bolletta secondo lo schema JSON. Restituisci SOLO il JSON.',
          },
        ],
      },
    ],
  });

  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Claude did not return JSON');

  const extraction = billExtractionSchema.parse(JSON.parse(jsonMatch[0]));

  await prisma.bill.update({
    where: { id: billId },
    data: {
      status: 'PARSED',
      supplier: extraction.supplier,
      serviceType: extraction.serviceType,
      amountCents: extraction.amountCents,
      dueDate: new Date(extraction.dueDate),
      podPdr: extraction.podPdr,
      consumptionKwh: extraction.consumptionKwh,
      consumptionSm3: extraction.consumptionSm3,
      rawExtraction: extraction as unknown as object,
    },
  });

  // Schedula reminder T-7 e T-1 dalla scadenza, se nel futuro
  const dueDate = new Date(extraction.dueDate);
  const now = Date.now();
  const t7 = dueDate.getTime() - 7 * 86_400_000;
  const t1 = dueDate.getTime() - 86_400_000;

  for (const [when, template] of [
    [t7, 'BILL_DUE_REMINDER_T7'],
    [t1, 'BILL_DUE_REMINDER_T1'],
  ] as const) {
    if (when <= now) continue;
    const reminder = await prisma.reminder.create({
      data: {
        billId,
        channel: 'EMAIL', // SMS attivo se contact ha mobile e env.RESEND_FROM_EMAIL settato (logica in send)
        recipient: '', // resolved at send-time dal contact
        template,
        scheduledAt: new Date(when),
      },
    });
    await reminderQueue.add(
      'send',
      { reminderId: reminder.id },
      {
        delay: when - now,
        attempts: 3,
        backoff: { type: 'exponential', delay: 30_000 },
      },
    );
  }

  logger.info({ billId, supplier: extraction.supplier }, 'bill parsed');
  return { extraction };
}
