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
import { processBillParse, type BillParseJobData } from './jobs/bill-parse.js';
import {
  processReminderSend,
  type ReminderSendJobData,
} from './jobs/reminder-send.js';
import { buildRpoClient } from './lib/rpo-client.js';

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
const reminderQueue = new Queue<ReminderSendJobData>('reminders.send', { connection });
void recallQueue; // exported for future use (post-call may enqueue recall)

// RPO client — fail-hard se RPO_ENABLED=true ma var mancanti; mock se disabled
const rpoClient = buildRpoClient(config, logger);

// Workers (consumer)
const workers = [
  new Worker<DialJobData>(
    'calls.dial',
    async (job: Job<DialJobData>) => processDial(job, logger),
    { connection, concurrency: 10 },
  ),
  new Worker<BatchDialJobData>(
    'calls.batch-dial',
    async (job: Job<BatchDialJobData>) =>
      processBatchDial(job, dialQueue, rpoClient, logger),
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
  new Worker<BillParseJobData>(
    'bills.parse',
    async (job: Job<BillParseJobData>) =>
      processBillParse(job, reminderQueue, logger, config.ANTHROPIC_API_KEY),
    { connection, concurrency: 3 },
  ),
  new Worker<ReminderSendJobData>(
    'reminders.send',
    async (job: Job<ReminderSendJobData>) =>
      processReminderSend(
        job,
        {
          resendApiKey: config.RESEND_API_KEY,
          resendFromEmail: config.RESEND_FROM_EMAIL,
          twilioAccountSid: config.TWILIO_ACCOUNT_SID,
          twilioAuthToken: config.TWILIO_AUTH_TOKEN,
          twilioPhoneNumber: config.TWILIO_PHONE_NUMBER,
        },
        logger,
      ),
    { connection, concurrency: 5 },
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

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.warn({ signal }, 'shutting down workers');
  // Railway invia SIGKILL ~30s dopo SIGTERM: lasciamo budget di 25s al drain.
  const timer = setTimeout(() => {
    logger.error('shutdown timeout (25s), forcing exit');
    process.exit(1);
  }, 25_000);
  try {
    const results = await Promise.allSettled([
      ...workers.map((w) => w.close()),
      dialQueue.close(),
      recallQueue.close(),
      reminderQueue.close(),
    ]);
    for (const r of results) {
      if (r.status === 'rejected') logger.error({ err: r.reason }, 'shutdown task failed');
    }
    await connection.quit().catch((err) => logger.error({ err }, 'redis quit failed'));
  } finally {
    clearTimeout(timer);
    process.exit(0);
  }
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  logger.error({ reason }, 'unhandledRejection');
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'uncaughtException');
  void shutdown('uncaughtException');
});
