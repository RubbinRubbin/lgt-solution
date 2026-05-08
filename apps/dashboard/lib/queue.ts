import 'server-only';
import { Queue } from 'bullmq';
import { Redis as IORedis } from 'ioredis';

const QUEUE_NAMES = {
  CALLS_DIAL: 'calls.dial',
  CALLS_BATCH_DIAL: 'calls.batch-dial',
  CALLS_RECALL: 'calls.recall',
  CALENDAR_CREATE_EVENT: 'calendar.create-event',
  BILLS_PARSE: 'bills.parse',
  REMINDERS_SEND: 'reminders.send',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

declare global {
  // eslint-disable-next-line no-var
  var __redis: IORedis | undefined;
  // eslint-disable-next-line no-var
  var __queues: Map<string, Queue> | undefined;
}

function getRedis(): IORedis {
  if (!globalThis.__redis) {
    const url = process.env.REDIS_URL;
    if (!url) throw new Error('REDIS_URL is required');
    globalThis.__redis = new IORedis(url, { maxRetriesPerRequest: null });
  }
  return globalThis.__redis;
}

function getQueue(name: QueueName): Queue {
  if (!globalThis.__queues) globalThis.__queues = new Map();
  let q = globalThis.__queues.get(name);
  if (!q) {
    q = new Queue(name, { connection: getRedis() });
    globalThis.__queues.set(name, q);
  }
  return q;
}

export interface BatchDialJobData {
  listId: string;
  scriptType: 'REFERRAL' | 'RIATTIVAZIONE' | 'WIN_BACK';
  callsPerMinute?: number;
}

export async function enqueueBatchDial(data: BatchDialJobData): Promise<string> {
  const job = await getQueue(QUEUE_NAMES.CALLS_BATCH_DIAL).add('batch', data, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5_000 },
    removeOnComplete: { age: 7 * 86_400 },
  });
  return job.id ?? '';
}

export interface BillParseJobData {
  billId: string;
}

export async function enqueueBillParse(data: BillParseJobData): Promise<string> {
  const job = await getQueue(QUEUE_NAMES.BILLS_PARSE).add('parse', data, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 10_000 },
    removeOnComplete: { age: 7 * 86_400 },
  });
  return job.id ?? '';
}
