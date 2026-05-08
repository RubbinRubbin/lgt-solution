import 'dotenv/config';
import { Worker, type Job } from 'bullmq';
import { Redis as IORedis } from 'ioredis';
import pino from 'pino';
import { loadBaseEnv } from '@lgt/shared/env';

const env = loadBaseEnv();

const logger = pino({
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  ...(env.NODE_ENV !== 'production' && {
    transport: { target: 'pino-pretty', options: { colorize: true } },
  }),
  redact: {
    paths: ['data.phone', 'data.email', 'data.taxCode'],
    censor: '***',
  },
});

const connection = new IORedis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
});

/**
 * Code dei job (le implementazioni concrete arrivano in Fase 1/2/4):
 *  - calls.dial         → enqueue di una singola chiamata outbound
 *  - calls.recall       → re-call automatico per numeri non risposti
 *  - calls.post-process → riepilogo + persistenza dopo end-of-call
 *  - bills.parse        → estrazione campi PDF bolletta (Claude)
 *  - reminders.send     → invio sollecito email/SMS
 */
const QUEUES = {
  CALLS_DIAL: 'calls.dial',
  CALLS_RECALL: 'calls.recall',
  CALLS_POST_PROCESS: 'calls.post-process',
  BILLS_PARSE: 'bills.parse',
  REMINDERS_SEND: 'reminders.send',
} as const;

async function processJob(job: Job): Promise<void> {
  logger.info({ queue: job.queueName, name: job.name, id: job.id }, 'job received (stub)');
  // TODO: dispatch per queue → handler. Implementazione concreta nelle fasi successive.
}

const queues = Object.values(QUEUES).map(
  (queueName) =>
    new Worker(queueName, processJob, {
      connection,
      concurrency: 5,
    }),
);

queues.forEach((w) => {
  w.on('failed', (job, err) => {
    logger.error({ queue: w.name, jobId: job?.id, err: err.message }, 'job failed');
  });
});

logger.info({ queues: Object.values(QUEUES) }, 'worker started');

async function shutdown(signal: string) {
  logger.warn({ signal }, 'shutting down workers');
  await Promise.all(queues.map((w) => w.close()));
  await connection.quit();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
