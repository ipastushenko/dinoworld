/**
 * Work that must happen on the main thread (making GPU buffers from worker results, swapping
 * land pieces) runs here a little each frame, within a time budget, so no frame gets long.
 */
export class FrameQueue {
  private tasks: (() => void)[] = [];
  private head = 0;

  push(task: () => void): void {
    this.tasks.push(task);
  }

  get size(): number {
    return this.tasks.length - this.head;
  }

  /** Runs tasks until the budget (milliseconds) is used up; at least one task per frame. */
  run(budgetMs: number): void {
    const end = performance.now() + budgetMs;
    let first = true;
    while (this.head < this.tasks.length && (first || performance.now() < end)) {
      const task = this.tasks[this.head];
      this.tasks[this.head] = noop;
      this.head++;
      task?.();
      first = false;
    }
    if (this.head > 64 && this.head * 2 > this.tasks.length) {
      this.tasks = this.tasks.slice(this.head);
      this.head = 0;
    }
  }
}

const noop = () => undefined;

/** The one queue of the jungle scene. */
export const frameQueue = new FrameQueue();
/** Budget per frame, milliseconds. */
export const FRAME_BUDGET = 2.5;
