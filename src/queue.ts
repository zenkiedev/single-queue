import { messageSchema, type Message } from './schemas';

export type MessageHandler<Payload> = (message: Message<Payload>) => Promise<void> | void;

export type EnqueueResult = { status: 'enqueued' | 'duplicate' };

export type SingleQueue<Payload> = {
  enqueue(message: Message<Payload>): EnqueueResult;
};

function buildDeduplicationKey(message: Message): string {
  return `${message.key}\u0000${message.id}`;
}

export function createSingleQueue<Payload = unknown>(
  handleMessage: MessageHandler<Payload>,
): SingleQueue<Payload> {
  const seenDeduplicationKeys = new Set<string>();

  function enqueue(message: Message<Payload>): EnqueueResult {
    messageSchema.parse(message);
    const deduplicationKey = buildDeduplicationKey(message);

    if (seenDeduplicationKeys.has(deduplicationKey)) {
      return { status: 'duplicate' };
    }
    seenDeduplicationKeys.add(deduplicationKey);

    void Promise.resolve().then(() => handleMessage(message));
    return { status: 'enqueued' };
  }

  return { enqueue };
}
