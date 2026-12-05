import { createSingleQueue } from '../src';

describe('handler failures', () => {
  it('keeps processing the key after a failure', async () => {
    const processedIds: string[] = [];
    const onError = jest.fn();
    const queue = createSingleQueue(
      async ({ id }) => {
        if (id === 'broken') throw new Error('handler exploded');
        processedIds.push(id);
      },
      { onError },
    );

    queue.enqueue({ key: 'conversation-1', id: 'broken', payload: null });
    queue.enqueue({ key: 'conversation-1', id: 'next', payload: null });
    await queue.waitUntilIdle();

    expect(processedIds).toEqual(['next']);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'handler exploded' }),
      expect.objectContaining({ id: 'broken' }),
    );
  });

  it('allows the failed message to be enqueued again', async () => {
    let attemptCount = 0;
    const queue = createSingleQueue(
      async () => {
        attemptCount++;
        if (attemptCount === 1) throw new Error('flaky handler');
      },
      { onError: () => {} },
    );
    const message = { key: 'conversation-1', id: 'message-1', payload: null };

    queue.enqueue(message);
    await queue.waitUntilIdle();

    expect(queue.enqueue(message).status).toBe('enqueued');
    await queue.waitUntilIdle();
    expect(attemptCount).toBe(2);
  });
});
