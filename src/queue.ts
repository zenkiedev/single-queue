import { DeduplicationStore } from './deduplication-store';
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
  const { deduplicationWindowMs, getCurrentTime, onError } = optionsSchema.parse(options);
  const seenMessages = new DeduplicationStore(deduplicationWindowMs, getCurrentTime);
  const lastTaskByKey = new Map<string, Promise<void>>();

  async function handleAndAllowRetryOnFailure(
    message: Message<Payload>,
    deduplicationKey: string,
  ): Promise<void> {
    try {
      await handleMessage(message);
    } catch (error) {
      seenMessages.forget(deduplicationKey);
      onError(error, message);
    }
  }

  function forgetKeyWhenItsLastTaskSettles(key: string, task: Promise<void>): void {
    void task.then(() => {
      if (lastTaskByKey.get(key) === task) lastTaskByKey.delete(key);
    });
  }

  function chainAfterPreviousTaskOfSameKey(
    message: Message<Payload>,
    deduplicationKey: string,
  ): void {
    const previousTask = lastTaskByKey.get(message.key) ?? Promise.resolve();
    const task = previousTask.then(() => handleAndAllowRetryOnFailure(message, deduplicationKey));
    lastTaskByKey.set(message.key, task);
    forgetKeyWhenItsLastTaskSettles(message.key, task);
  }

  function enqueue(message: Message<Payload>): EnqueueResult {
    messageSchema.parse(message);
    const deduplicationKey = buildDeduplicationKey(message);

    if (!seenMessages.markIfUnseen(deduplicationKey)) {
      return { status: 'duplicate' };
    }

    chainAfterPreviousTaskOfSameKey(message, deduplicationKey);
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
