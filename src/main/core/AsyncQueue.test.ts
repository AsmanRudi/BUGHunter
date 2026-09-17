import { describe, it, expect } from 'vitest';
import { AsyncQueue } from './AsyncQueue';

describe('AsyncQueue', () => {
  it('should process tasks with max concurrency', async () => {
    const queue = new AsyncQueue(2);
    let activeWorkers = 0;
    let maxWorkers = 0;

    const task = async () => {
      activeWorkers++;
      if (activeWorkers > maxWorkers) maxWorkers = activeWorkers;
      await new Promise(r => setTimeout(r, 10));
      activeWorkers--;
      return true;
    };

    const tasks = [queue.enqueue(task), queue.enqueue(task), queue.enqueue(task), queue.enqueue(task)];
    await Promise.all(tasks);

    expect(maxWorkers).toBeLessThanOrEqual(2);
    expect(queue.pending).toBe(0);
    expect(queue.active).toBe(0);
  });

  it('should wait until empty', async () => {
    const queue = new AsyncQueue(2);
    let done = false;
    queue.enqueue(async () => {
      await new Promise(r => setTimeout(r, 20));
      done = true;
    });

    await queue.waitUntilEmpty();
    expect(done).toBe(true);
  });

  it('should abort queue', async () => {
    const controller = new AbortController();
    const queue = new AsyncQueue(2, controller.signal);

    const promise = queue.enqueue(async () => {
      await new Promise(r => setTimeout(r, 100));
    });

    const promise2 = queue.enqueue(async () => {
      await new Promise(r => setTimeout(r, 100));
    });

    const promise3 = queue.enqueue(async () => {
      await new Promise(r => setTimeout(r, 100));
    });

    controller.abort();
    // promise3 will reject because it was in queue (concurrency = 2)
    await expect(promise3).rejects.toThrow('Queue aborted');
  });
});
