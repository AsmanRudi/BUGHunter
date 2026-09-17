export type TaskFunction<T> = () => Promise<T>;

export class AsyncQueue {
  private concurrency: number;
  private running: number = 0;
  private queue: { taskFn: TaskFunction<any>; resolve: (value: any) => void; reject: (reason?: any) => void }[] = [];
  private isPaused: boolean = false;
  private abortSignal?: AbortSignal;
  private queueEmptyResolve?: () => void;
  private queueEmptyPromise?: Promise<void>;

  constructor(concurrency: number = 5, abortSignal?: AbortSignal) {
    this.concurrency = concurrency;
    this.abortSignal = abortSignal;
    if (this.abortSignal) {
      this.abortSignal.addEventListener('abort', () => {
        this.clearQueue(new Error('Queue aborted'));
      });
    }
  }

  public enqueue<T>(taskFn: TaskFunction<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      if (this.abortSignal?.aborted) {
        return reject(new Error('Queue aborted'));
      }
      this.queue.push({ taskFn, resolve, reject });
      this.processNext();
    });
  }

  public pause() {
    this.isPaused = true;
  }

  public resume() {
    this.isPaused = false;
    this.processNext();
  }

  public get pending() {
    return this.queue.length;
  }

  public get active() {
    return this.running;
  }

  public async waitUntilEmpty(): Promise<void> {
    if (this.running === 0 && this.queue.length === 0) {
      return Promise.resolve();
    }
    if (!this.queueEmptyPromise) {
      this.queueEmptyPromise = new Promise(resolve => {
        this.queueEmptyResolve = resolve;
      });
    }
    return this.queueEmptyPromise;
  }

  private processNext() {
    if (this.isPaused) return;
    if (this.abortSignal?.aborted) {
      this.clearQueue(new Error('Queue aborted'));
      return;
    }

    while (this.running < this.concurrency && this.queue.length > 0) {
      const item = this.queue.shift();
      if (!item) continue;

      this.running++;
      item.taskFn()
        .then(result => {
          this.running--;
          item.resolve(result);
          this.checkEmpty();
          this.processNext();
        })
        .catch(err => {
          this.running--;
          item.reject(err);
          this.checkEmpty();
          this.processNext();
        });
    }
  }

  private checkEmpty() {
    if (this.running === 0 && this.queue.length === 0) {
      if (this.queueEmptyResolve) {
        this.queueEmptyResolve();
        this.queueEmptyResolve = undefined;
        this.queueEmptyPromise = undefined;
      }
    }
  }

  private clearQueue(error: Error) {
    while (this.queue.length > 0) {
      const item = this.queue.shift();
      if (item) item.reject(error);
    }
    this.checkEmpty();
  }
}
