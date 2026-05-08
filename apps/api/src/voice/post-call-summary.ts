import Anthropic from '@anthropic-ai/sdk';
import { callSummarySchema, type CallSummary } from '@lgt/shared/schemas';

const SUMMARY_SYSTEM_PROMPT = `Sei un analista di chiamate commerciali per LGT Solutions (consulenza energetica).
Riceverai la trascrizione completa di una chiamata outbound. Devi produrre un riepilogo strutturato in JSON che rispetti ESATTAMENTE lo schema fornito.

Linee guida:
- outcome: scegli UNO solo tra APPOINTMENT_BOOKED, INTERESTED_CALLBACK, NOT_INTERESTED, WRONG_NUMBER, DO_NOT_CALL, TRANSFERRED_TO_HUMAN, NO_OUTCOME.
- leadScore: 0-100. Quanto è probabile che diventi cliente? 0=zero, 50=incerto, 80+=molto caldo.
- sentiment: positive | neutral | negative — sentiment generale del cliente.
- appointment: SOLO se outcome=APPOINTMENT_BOOKED. scheduledAt deve essere ISO 8601 con timezone (preferisci Europe/Rome).
- callbackAt: SOLO se outcome=INTERESTED_CALLBACK e il cliente ha indicato un orario.
- objections: lista delle obiezioni concrete sollevate dal cliente (max 5).
- detectedTopics: temi principali emersi (max 5, in italiano, lowercase, snake_case).
- notes: 1-3 frasi di riassunto qualitativo in italiano.

Restituisci SOLO il JSON valido, niente testo prima o dopo.`;

export interface RawTranscriptTurn {
  role: 'agent' | 'user';
  text: string;
  timestamp?: string;
}

export interface SummarizeInput {
  transcript: RawTranscriptTurn[];
  scriptType: string;
  callerName: string;
  /** Timezone del cliente (default Europe/Rome) per interpretare "domani alle 10" */
  timezone?: string;
}

/**
 * Genera un summary strutturato della chiamata con Claude Sonnet 4.6.
 * Usa prompt caching sul system prompt (sono 1k+ token, riusati per ogni chiamata).
 */
export async function summarizeCall(
  input: SummarizeInput,
  apiKey: string,
): Promise<CallSummary> {
  const client = new Anthropic({ apiKey });

  const transcriptText = input.transcript
    .map((t) => `${t.role === 'agent' ? 'AGENT' : 'CLIENTE'}: ${t.text}`)
    .join('\n');

  const userMessage = `Tipo script: ${input.scriptType}
Nome contatto: ${input.callerName}
Timezone cliente: ${input.timezone ?? 'Europe/Rome'}

TRASCRIZIONE COMPLETA:
${transcriptText}

Schema JSON da seguire:
${JSON.stringify(callSummarySchema.shape, null, 2)}`;

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    system: [
      {
        type: 'text',
        text: SUMMARY_SYSTEM_PROMPT,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [{ role: 'user', content: userMessage }],
  });

  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');

  // Estrai il primo blocco JSON dalla risposta
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Claude response did not contain JSON');
  }
  const parsed = callSummarySchema.parse(JSON.parse(jsonMatch[0]));
  return parsed;
}
