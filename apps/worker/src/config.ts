import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
  INTERNAL_API_TOKEN: z.string().min(16),
  /** Numero E.164 dell'operatore umano cui trasferire (Phase 2 lo legge dal DB). */
  DEFAULT_OPERATOR_PHONE: z.string().optional(),
});

export const config = schema.parse(process.env);
