import { shouldSaveReadingProgress } from "./reading-progress";

export type ProgressSaveQueue = {
  lastSaved: number;
  pending: number | null;
  inFlight: number | null;
  clearedWhileInFlight: boolean;
};

export function createProgressSaveQueue(lastSaved: number): ProgressSaveQueue {
  return {
    lastSaved,
    pending: null,
    inFlight: null,
    clearedWhileInFlight: false,
  };
}

export function queueProgressSave(
  queue: ProgressSaveQueue,
  next: number,
): ProgressSaveQueue {
  if (!shouldSaveReadingProgress(queue.lastSaved, next)) {
    return {
      ...queue,
      pending: null,
      clearedWhileInFlight:
        queue.inFlight !== null ? true : queue.clearedWhileInFlight,
    };
  }
  return {
    ...queue,
    pending: next,
    clearedWhileInFlight: false,
  };
}

export function beginProgressSave(queue: ProgressSaveQueue): {
  queue: ProgressSaveQueue;
  value: number | null;
} {
  if (queue.inFlight !== null || queue.pending === null) {
    return { queue, value: null };
  }
  if (!shouldSaveReadingProgress(queue.lastSaved, queue.pending)) {
    return {
      queue: { ...queue, pending: null, clearedWhileInFlight: false },
      value: null,
    };
  }
  return {
    queue: {
      ...queue,
      inFlight: queue.pending,
      clearedWhileInFlight: false,
    },
    value: queue.pending,
  };
}

export function finishProgressSave(
  queue: ProgressSaveQueue,
  attempted: number,
  ok: boolean,
): ProgressSaveQueue {
  const inFlight = queue.inFlight === attempted ? null : queue.inFlight;
  if (!ok) {
    return {
      lastSaved: queue.lastSaved,
      pending: queue.clearedWhileInFlight
        ? queue.pending
        : (queue.pending ?? attempted),
      inFlight,
      clearedWhileInFlight: false,
    };
  }
  return {
    lastSaved: attempted,
    pending: queue.pending === attempted ? null : queue.pending,
    inFlight,
    clearedWhileInFlight: false,
  };
}

export function abortProgressSave(queue: ProgressSaveQueue): ProgressSaveQueue {
  if (queue.inFlight === null) {
    return queue;
  }
  return {
    lastSaved: queue.lastSaved,
    pending: queue.clearedWhileInFlight
      ? queue.pending
      : (queue.pending ?? queue.inFlight),
    inFlight: null,
    clearedWhileInFlight: false,
  };
}

export function shouldDrainQueueAfterSave(
  ok: boolean,
  queue: ProgressSaveQueue,
): boolean {
  return (
    ok &&
    queue.pending !== null &&
    shouldSaveReadingProgress(queue.lastSaved, queue.pending)
  );
}

export function isCurrentSaveGeneration(
  requestGeneration: number,
  currentGeneration: number,
  aborted: boolean,
): boolean {
  return !aborted && requestGeneration === currentGeneration;
}
