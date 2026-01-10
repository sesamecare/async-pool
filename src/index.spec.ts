import { describe, expect, test } from 'vitest';

import { asyncPool } from './index';

describe('asyncPool', () => {
  test('should process all items from the generator', async () => {
    const items = [1, 2, 3, 4, 5];
    const processed: number[] = [];

    async function* generator() {
      for (const item of items) {
        yield item;
      }
    }

    await asyncPool(2, generator(), async (item) => {
      processed.push(item);
      return item * 2;
    });

    expect(processed).toEqual([1, 2, 3, 4, 5]);
  });

  test('should respect concurrency limit', async () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    let maxConcurrent = 0;
    let currentConcurrent = 0;
    const concurrency = 3;

    async function* generator() {
      for (const item of items) {
        yield item;
      }
    }

    await asyncPool(concurrency, generator(), async (item) => {
      currentConcurrent++;
      maxConcurrent = Math.max(maxConcurrent, currentConcurrent);
      await new Promise((resolve) => setTimeout(resolve, 10));
      currentConcurrent--;
      return item;
    });

    expect(maxConcurrent).toBeLessThanOrEqual(concurrency);
  });

  test('should handle concurrency limit of 1', async () => {
    const items = [1, 2, 3];
    const executionOrder: number[] = [];

    async function* generator() {
      for (const item of items) {
        yield item;
      }
    }

    await asyncPool(1, generator(), async (item) => {
      executionOrder.push(item);
      await new Promise((resolve) => setTimeout(resolve, 10));
      return item;
    });

    expect(executionOrder).toEqual([1, 2, 3]);
  });

  test('should handle empty generator', async () => {
    async function* emptyGenerator() {
      // No items
    }

    const processed: number[] = [];

    await asyncPool(2, emptyGenerator(), async (item) => {
      processed.push(item);
      return item;
    });

    expect(processed).toEqual([]);
  });

  test('should handle fewer items than concurrency limit', async () => {
    const items = [1, 2];
    const processed: number[] = [];

    async function* generator() {
      for (const item of items) {
        yield item;
      }
    }

    await asyncPool(5, generator(), async (item) => {
      processed.push(item);
      await new Promise((resolve) => setTimeout(resolve, 10));
      return item;
    });

    expect(processed.sort()).toEqual([1, 2]);
  });

  test('should handle errors in iterator function', async () => {
    const items = [1, 2, 3];

    async function* generator() {
      for (const item of items) {
        yield item;
      }
    }

    let errorCount = 0;

    await expect(
      asyncPool(2, generator(), async (item) => {
        if (item === 2) {
          errorCount++;
          throw new Error('Test error');
        }
        return item;
      }),
    ).rejects.toThrow('Test error');

    expect(errorCount).toBe(1);
  });

  test('should process items concurrently when concurrency limit allows', async () => {
    const items = [1, 2, 3, 4];
    const startTimes: Record<number, number> = {};
    const concurrency = 2;

    async function* generator() {
      for (const item of items) {
        yield item;
      }
    }

    await asyncPool(concurrency, generator(), async (item) => {
      startTimes[item] = Date.now();
      await new Promise((resolve) => setTimeout(resolve, 50));
      return item;
    });

    // Items 1 and 2 should start around the same time (within concurrency limit)
    const timeDiff12 = Math.abs(startTimes[2] - startTimes[1]);
    // Items 3 and 4 should start after items 1 and 2 complete
    expect(startTimes[3] > startTimes[1]).toBe(true);
    expect(startTimes[4] > startTimes[1]).toBe(true);
    // Time difference between items 1 and 2 should be small (they run concurrently)
    expect(timeDiff12).toBeLessThan(30);
  });

  test('should wait for all items to complete before resolving', async () => {
    const items = [1, 2, 3];
    const completed: number[] = [];

    async function* generator() {
      for (const item of items) {
        yield item;
      }
    }

    await asyncPool(2, generator(), async (item) => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      completed.push(item);
      return item;
    });

    expect(completed.sort()).toEqual([1, 2, 3]);
  });

  test('should handle async generator that yields over time', async () => {
    async function* delayedGenerator() {
      for (let i = 1; i <= 4; i++) {
        await new Promise((resolve) => setTimeout(resolve, 10));
        yield i;
      }
    }

    const processed: number[] = [];

    await asyncPool(2, delayedGenerator(), async (item) => {
      processed.push(item);
      return item * 2;
    });

    expect(processed).toEqual([1, 2, 3, 4]);
  });

  test('should return correct values from iterator function', async () => {
    const items = [1, 2, 3];
    const results: number[] = [];

    async function* generator() {
      for (const item of items) {
        yield item;
      }
    }

    await asyncPool(2, generator(), async (item) => {
      const result = item * 2;
      results.push(result);
      return result;
    });

    expect(results.sort((a, b) => a - b)).toEqual([2, 4, 6]);
  });
});
