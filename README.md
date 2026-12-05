# single-queue

[![CI](https://github.com/zenkiedev/single-queue/actions/workflows/ci.yml/badge.svg)](https://github.com/zenkiedev/single-queue/actions/workflows/ci.yml)

A serial queue **per key** with **message deduplication by id**, for Node.js and TypeScript.

Think of messages in a chat: everything that arrives for `conversation-1` is handled in order, one message at a time, while `conversation-2` moves in parallel. If the same message arrives twice (a webhook retry, a broker redelivery), it is handled only once.

## How it works

- **One queue per key:** each key has its own promise chain. The next message starts only when the previous one finishes.
- **Keys run in parallel:** different keys never wait for each other.
- **Deduplication by id:** the `key + id` pair is remembered for a window (5 minutes by default). Checking and marking happen synchronously, so simultaneous calls with the same id never both get through.
- **A failure does not block the queue:** if the handler throws, the key keeps moving, the error goes to `onError` and the id is released so the message can be retried.
- **Input validated with Zod:** invalid messages and options are rejected right away.

## Usage

```ts
import { createSingleQueue } from 'single-queue';

type ChatMessage = { text: string };

const queue = createSingleQueue<ChatMessage>(
  async ({ key, payload }) => {
    await reply(key, payload.text);
  },
  {
    deduplicationWindowMs: 10 * 60_000,
    onError: (error, message) => logger.error({ error, message }),
  },
);

queue.enqueue({ key: 'conversation-1', id: 'message-1', payload: { text: 'hello' } });
// { status: 'enqueued' }

queue.enqueue({ key: 'conversation-1', id: 'message-1', payload: { text: 'hello' } });
// { status: 'duplicate' }

await queue.waitUntilIdle('conversation-1');
await queue.waitUntilIdle();
```

## API

### `createSingleQueue(handleMessage, options?)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `deduplicationWindowMs` | `number` | `300000` | How long an id is remembered as already seen |
| `onError` | `(error, message) => void` | logs with `console.error` | Called when the handler throws |
| `getCurrentTime` | `() => number` | `Date.now` | Injectable clock, useful in tests |

Returns:

- `enqueue(message)`: enqueues `{ key, id, payload }` and returns `{ status: 'enqueued' | 'duplicate' }`
- `waitUntilIdle(key?)`: resolves when the given key, or every key, has nothing left to process
- `activeKeyCount`: how many keys have pending or running messages

## Limitations

Deduplication lives in memory, inside a single process. With several instances of an application, the same id can get through once per instance. A shared store such as Redis would be the next step for that scenario.

## Development

```bash
pnpm install
pnpm test
pnpm test:coverage
pnpm build
```

Requires Node 24 or later.

## License

MIT
