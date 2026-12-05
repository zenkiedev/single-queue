import { DeduplicationStore } from '../src/deduplication-store';

describe('DeduplicationStore', () => {
  it('removes expired keys so memory does not grow forever', () => {
    let currentTime = 0;
    const store = new DeduplicationStore(100, () => currentTime);

    for (let messageNumber = 0; messageNumber < 1_000; messageNumber++) {
      store.markIfUnseen(`message-${messageNumber}`);
    }
    expect(store.size).toBe(1_000);

    currentTime = 100;
    store.markIfUnseen('new-message');
    expect(store.size).toBe(1);
  });

  it('forget releases the key immediately', () => {
    const store = new DeduplicationStore(1_000, () => 0);

    expect(store.markIfUnseen('message-1')).toBe(true);
    expect(store.markIfUnseen('message-1')).toBe(false);
    store.forget('message-1');
    expect(store.markIfUnseen('message-1')).toBe(true);
  });
});
