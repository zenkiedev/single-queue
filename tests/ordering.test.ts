import { createSingleQueue } from '../src';

const sleep = (durationMs: number) => new Promise((resolve) => setTimeout(resolve, durationMs));

describe('queue per key', () => {
  it('processes messages of the same key in order, one at a time', async () => {
    const events: string[] = [];
    let runningCount = 0;
    let peakRunningCount = 0;

    const queue = createSingleQueue<number>(async ({ id, payload: durationMs }) => {
      runningCount++;
      peakRunningCount = Math.max(peakRunningCount, runningCount);
      events.push(`start:${id}`);
      await sleep(durationMs);
      events.push(`end:${id}`);
      runningCount--;
    });

    queue.enqueue({ key: 'conversation-1', id: 'first', payload: 30 });
    queue.enqueue({ key: 'conversation-1', id: 'second', payload: 5 });
    queue.enqueue({ key: 'conversation-1', id: 'third', payload: 1 });
    await queue.waitUntilIdle();

    expect(peakRunningCount).toBe(1);
    expect(events).toEqual([
      'start:first',
      'end:first',
      'start:second',
      'end:second',
      'start:third',
      'end:third',
    ]);
  });

  it('processes different keys in parallel', async () => {
    let runningCount = 0;
    let peakRunningCount = 0;

    const queue = createSingleQueue(async () => {
      runningCount++;
      peakRunningCount = Math.max(peakRunningCount, runningCount);
      await sleep(20);
      runningCount--;
    });

    queue.enqueue({ key: 'conversation-1', id: 'first', payload: null });
    queue.enqueue({ key: 'conversation-2', id: 'first', payload: null });
    queue.enqueue({ key: 'conversation-3', id: 'first', payload: null });
    expect(queue.activeKeyCount).toBe(3);

    await queue.waitUntilIdle();

    expect(peakRunningCount).toBe(3);
    expect(queue.activeKeyCount).toBe(0);
  });

  it('waits only for the given key when one is passed', async () => {
    const finishedKeys: string[] = [];
    const queue = createSingleQueue<number>(async ({ key, payload: durationMs }) => {
      await sleep(durationMs);
      finishedKeys.push(key);
    });

    queue.enqueue({ key: 'fast', id: 'first', payload: 1 });
    queue.enqueue({ key: 'slow', id: 'first', payload: 50 });
    await queue.waitUntilIdle('fast');

    expect(finishedKeys).toEqual(['fast']);
    await queue.waitUntilIdle();
    expect(finishedKeys).toEqual(['fast', 'slow']);
  });
});
