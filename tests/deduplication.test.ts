import { createSingleQueue } from '../src';

const waitForPendingCallbacks = () => new Promise((resolve) => setImmediate(resolve));

describe('deduplication', () => {
  it('processes the first message and reports the repeated one as duplicate', async () => {
    const handler = jest.fn();
    const queue = createSingleQueue(handler);

    const firstResult = queue.enqueue({ key: 'conversation-1', id: 'message-1', payload: 'hello' });
    const secondResult = queue.enqueue({ key: 'conversation-1', id: 'message-1', payload: 'hello' });
    await waitForPendingCallbacks();

    expect(firstResult.status).toBe('enqueued');
    expect(secondResult.status).toBe('duplicate');
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('rejects duplicates enqueued at the same time', async () => {
    const handler = jest.fn();
    const queue = createSingleQueue(handler);

    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        Promise.resolve().then(() =>
          queue.enqueue({ key: 'conversation-1', id: 'message-1', payload: null }),
        ),
      ),
    );
    await waitForPendingCallbacks();

    expect(results.filter((result) => result.status === 'enqueued')).toHaveLength(1);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('treats the same id under different keys as different messages', async () => {
    const handler = jest.fn();
    const queue = createSingleQueue(handler);

    queue.enqueue({ key: 'conversation-1', id: 'message-1', payload: null });
    queue.enqueue({ key: 'conversation-2', id: 'message-1', payload: null });
    await waitForPendingCallbacks();

    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('validates the message with zod', () => {
    const queue = createSingleQueue(jest.fn());

    expect(() => queue.enqueue({ key: '', id: 'message-1', payload: null })).toThrow(
      'key is required',
    );
  });
});
