export class DeduplicationStore {
  private readonly expirationTimeByKeyInInsertionOrder = new Map<string, number>();

  constructor(
    private readonly windowMs: number,
    private readonly getCurrentTime: () => number,
  ) {}

  markIfUnseen(key: string): boolean {
    const currentTime = this.getCurrentTime();
    this.removeExpiredEntriesStartingFromOldest(currentTime);

    const expirationTime = this.expirationTimeByKeyInInsertionOrder.get(key);
    if (expirationTime !== undefined && expirationTime > currentTime) return false;

    this.moveToNewestPosition(key, currentTime + this.windowMs);
    return true;
  }

  forget(key: string): void {
    this.expirationTimeByKeyInInsertionOrder.delete(key);
  }

  get size(): number {
    return this.expirationTimeByKeyInInsertionOrder.size;
  }

  private moveToNewestPosition(key: string, expirationTime: number): void {
    this.expirationTimeByKeyInInsertionOrder.delete(key);
    this.expirationTimeByKeyInInsertionOrder.set(key, expirationTime);
  }

  private removeExpiredEntriesStartingFromOldest(currentTime: number): void {
    for (const [key, expirationTime] of this.expirationTimeByKeyInInsertionOrder) {
      if (expirationTime > currentTime) break;
      this.expirationTimeByKeyInInsertionOrder.delete(key);
    }
  }
}
