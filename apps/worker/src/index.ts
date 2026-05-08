import { Worker, Queue, type Job } from 'bullmq';
import { Redis as IORedis } from 'ioredis';
import pino from 'pino';
import { config } from './config.js';
import { processDial, type DialJobData } from './jobs/dial.js';
import { processBatchDial, type BatchDialJobData } from './jobs/batch-dial.js';
import { processRecall, type RecallJobData } from './jobs/recall.js';
import {
  processCalendarCreateEvent,
  type CalendarCreateEventJobData,
} from './jobs/calendar-create-event.js';

const logger = pino({
  level: config.NODE_ENV === 'production' ? 'info' : 'debug',
  ...(config.NODE_ENV !== 'production' && {
    transport: { target: 'pino-pretty', options: { colorize: true } },
  }),
  redact: {
    paths: ['data.phone', 'data.email', 'data.taxCode'],
    censor: '***',
  },
});

const connection = new IORedis(config.REDIS_URL, { maxRetriesPerRequest: null });

// Queues — il worker è anche producer (per accodare job derivati)
const dialQueue = new Queue<DialJobData>('calls.dial', { connection });
const recallQueue = new Queue<RecallJobData>('calls.recall', { connection });
void recallQueue; // exported for future use (post-call may enqueue recall)

// Workers (consumer)
const workers = [
  new Worker<DialJobData>(
    'calls.dial',
    async (job: Job<DialJobData>) => processDial(job, logger),
    { connection, concurrency: 10 },
  ),
  new Worker<BatchDialJobData>(
    'calls.batch-dial',
    async (job: Job<BatchDialJobData>) => processBatchDial(job, dialQueue, logger),
    { connection, concurrency: 1 }, // serial per non saturare DB con SELECT enormi
  ),
  new Worker<RecallJobData>(
    'calls.recall',
    async (job: Job<RecallJobData>) => processRecall(job, dialQueue, logger),
    { connection, concurrency: 5 },
  ),
  new Worker<CalendarCreateEventJobData>(
    'calendar.create-event',
    async (job: Job<CalendarCreateEventJobData>) => processCalendarCreateEvent(job, logger),
    { connection, concurrency: 3 },
  ),
];

workers.forEach((w) => {
  w.on('failed', (job, err) => {
    logger.error({ queue: w.name, jobId: job?.id, err: err.message }, 'job failed');
  });
  w.on('completed', (job) => {
    logger.debug({ queue: w.name, jobId: job.id }, 'job completed');
  });
});

logger.info({ queues: workers.map((w) => w.name) }, 'worker started');

async function shutdown(signal: string): Promise<void> {
  logger.warn({ signal }, 'shutting down workers');
  await Promise.all(workers.map((w) => w.close()));
  await dialQueue.close();
  await recallQueue.close();
  await connection.quit();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
