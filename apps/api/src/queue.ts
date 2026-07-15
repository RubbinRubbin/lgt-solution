import { Queue } from 'bullmq';
import { Redis as IORedis } from 'ioredis';

export const QUEUE_NAMES = {
  CALLS_DIAL: 'calls.dial',
  CALLS_BATCH_DIAL: 'calls.batch-dial',
  CALLS_RECALL: 'calls.recall',
  CALENDAR_CREATE_EVENT: 'calendar.create-event',
  BILLS_PARSE: 'bills.parse',
  REMINDERS_SEND: 'reminders.send',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

let _redis: IORedis | undefined;
const _queues = new Map<QueueName, Queue>();

export function getRedis(redisUrl: string): IORedis {
  if (!_redis) {
    _redis = new IORedis(redisUrl, { maxRetriesPerRequest: null });
  }
  return _redis;
}

export function getQueue(name: QueueName, redisUrl: string): Queue {
  let q = _queues.get(name);
  if (!q) {
    q = new Queue(name, { connection: getRedis(redisUrl) });
    _queues.set(name, q);
  }
  return q;
}

export interface CallDialJobData {
  internalCallId: string;
  contactId: string;
  scriptType: 'REFERRAL' | 'RIATTIVAZIONE' | 'WIN_BACK';
  attemptNumber: number;
}

export interface CallBatchDialJobData {
  listId: string;
  scriptType: 'REFERRAL' | 'RIATTIVAZIONE' | 'WIN_BACK';
  /** Max chiamate al minuto (rate-limit provider + courtesy) */
  callsPerMinute?: number;
}

export interface CallRecallJobData {
  internalCallId: string;
}

export interface CalendarCreateEventJobData {
  appointmentId: string;
}
