import { messageSchema, optionsSchema, type Message, type QueueOptions } from './schemas';

export type MessageHandler<Payload> = (message: Message<Payload>) => Promise<void> | void;

export type EnqueueResult = { status: 'enqueued' | 'duplicate' };

export type SingleQueue<Payload> = {
  enqueue(message: Message<Payload>): EnqueueResult;
  waitUntilIdle(key?: string): Promise<void>;
  readonly activeKeyCount: number;
};

function buildDeduplicationKey(message: Message): string {
  return `${message.key}\u0000${message.id}`;
}

export function createSingleQueue<Payload = unknown>(
  handleMessage: MessageHandler<Payload>,
  options: QueueOptions = {},
): SingleQueue<Payload> {
  const { deduplicationWindowMs, getCurrentTime } = optionsSchema.parse(options);
  const expirationTimeByDeduplicationKey = new Map<string, number>();
  const lastTaskByKey = new Map<string, Promise<void>>();

  function markIfUnseen(deduplicationKey: string): boolean {
    const currentTime = getCurrentTime();
    const expirationTime = expirationTimeByDeduplicationKey.get(deduplicationKey);
    if (expirationTime !== undefined && expirationTime > currentTime) return false;

    expirationTimeByDeduplicationKey.set(deduplicationKey, currentTime + deduplicationWindowMs);
    return true;
  }

  function forgetKeyWhenItsLastTaskSettles(key: string, task: Promise<void>): void {
    void task.then(() => {
      if (lastTaskByKey.get(key) === task) lastTaskByKey.delete(key);
    });
  }

  function chainAfterPreviousTaskOfSameKey(message: Message<Payload>): void {
    const previousTask = lastTaskByKey.get(message.key) ?? Promise.resolve();
    const task = previousTask.then(() => handleMessage(message));
    lastTaskByKey.set(message.key, task);
    forgetKeyWhenItsLastTaskSettles(message.key, task);
  }

  function enqueue(message: Message<Payload>): EnqueueResult {
    messageSchema.parse(message);

    if (!markIfUnseen(buildDeduplicationKey(message))) {
      return { status: 'duplicate' };
    }

    chainAfterPreviousTaskOfSameKey(message);
    return { status: 'enqueued' };
  }

  async function waitUntilIdle(key?: string): Promise<void> {
    if (key !== undefined) {
      while (lastTaskByKey.has(key)) await lastTaskByKey.get(key);
      return;
    }
    while (lastTaskByKey.size > 0) await Promise.all(lastTaskByKey.values());
  }

  return {
    enqueue,
    waitUntilIdle,
    get activeKeyCount() {
      return lastTaskByKey.size;
    },
  };
}
