import { z } from 'zod';

const FIVE_MINUTES_IN_MS = 5 * 60_000;

const isFunction = (value: unknown) => typeof value === 'function';

export const messageSchema = z.object({
  key: z.string().min(1, 'key is required'),
  id: z.string().min(1, 'id is required'),
  payload: z.unknown(),
});

export type Message<Payload = unknown> = {
  key: string;
  id: string;
  payload: Payload;
};

export type ErrorHandler = (error: unknown, message: Message) => void;

function logHandlerFailure(error: unknown, message: Message): void {
  console.error(`[single-queue] handler failed for ${message.key}/${message.id}`, error);
}

export const optionsSchema = z.object({
  deduplicationWindowMs: z.number().int().positive().default(FIVE_MINUTES_IN_MS),
  getCurrentTime: z.custom<() => number>(isFunction).default(() => Date.now),
  onError: z.custom<ErrorHandler>(isFunction).default(() => logHandlerFailure),
});

export type QueueOptions = z.input<typeof optionsSchema>;
