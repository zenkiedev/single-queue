import { createSingleQueue } from '../src';

describe('deduplication window', () => {
  it('accepts the same id again once the window has passed', async () => {
    let currentTime = 0;
    const handler = jest.fn();
    const queue = createSingleQueue(handler, {
      deduplicationWindowMs: 1_000,
      getCurrentTime: () => currentTime,
    });
    const message = { key: 'conversation-1', id: 'message-1', payload: null };

    expect(queue.enqueue(message).status).toBe('enqueued');

    currentTime = 999;
    expect(queue.enqueue(message).status).toBe('duplicate');

    currentTime = 1_000;
    expect(queue.enqueue(message).status).toBe('enqueued');

    await queue.waitUntilIdle();
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('rejects invalid options', () => {
    expect(() => createSingleQueue(jest.fn(), { deduplicationWindowMs: 0 })).toThrow();
    expect(() => createSingleQueue(jest.fn(), { deduplicationWindowMs: 1.5 })).toThrow();
  });
});
