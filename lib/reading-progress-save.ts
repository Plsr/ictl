import { shouldSaveReadingProgress } from "./reading-progress";

export type ProgressSaveQueue = {
  lastSaved: number;
  pending: number | null;
  inFlight: number | null;
};

export function createProgressSaveQueue(lastSaved: number): ProgressSaveQueue {
  return {
    lastSaved,
    pending: null,
    inFlight: null,
  };
}

export function queueProgressSave(
  queue: ProgressSaveQueue,
  next: number,
): ProgressSaveQueue {
  if (!shouldSaveReadingProgress(queue.lastSaved, next)) {
    return { ...queue, pending: null };
  }
  return { ...queue, pending: next };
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
      queue: { ...queue, pending: null },
      value: null,
    };
  }
  return {
    queue: { ...queue, inFlight: queue.pending },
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
      pending: queue.pending ?? attempted,
      inFlight,
    };
  }
  return {
    lastSaved: attempted,
    pending: queue.pending === attempted ? null : queue.pending,
    inFlight,
  };
}

export function abortProgressSave(queue: ProgressSaveQueue): ProgressSaveQueue {
  if (queue.inFlight === null) {
    return queue;
  }
  return {
    lastSaved: queue.lastSaved,
    pending: queue.pending ?? queue.inFlight,
    inFlight: null,
  };
}
