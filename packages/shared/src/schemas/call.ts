import { z } from 'zod';

export const callOutcomeEnum = z.enum([
  'APPOINTMENT_BOOKED',
  'INTERESTED_CALLBACK',
  'NOT_INTERESTED',
  'WRONG_NUMBER',
  'DO_NOT_CALL',
  'TRANSFERRED_TO_HUMAN',
  'NO_OUTCOME',
]);

/** Riepilogo strutturato che il post-processing del voice agent produce */
export const callSummarySchema = z.object({
  outcome: callOutcomeEnum,
  sentiment: z.enum(['positive', 'neutral', 'negative']).optional(),
  leadScore: z.number().int().min(0).max(100).optional(),
  appointment: z
    .object({
      scheduledAt: z.string().datetime(),
      durationMin: z.number().int().positive().default(30),
      notes: z.string().optional(),
    })
    .optional(),
  callbackAt: z.string().datetime().optional(),
  notes: z.string().max(2000).optional(),
  objections: z.array(z.string()).optional(),
  detectedTopics: z.array(z.string()).optional(),
});
export type CallSummary = z.infer<typeof callSummarySchema>;
