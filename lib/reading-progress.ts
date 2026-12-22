export const READING_PROGRESS_SAVE_DELTA = 2;
export const READING_PROGRESS_RESUME_MIN = 5;
export const READING_PROGRESS_RESUME_MAX = 98;
export const READING_PROGRESS_RESUME_TOP_PX = 50;

export type ReadingProgressMetrics = {
  scrollY: number;
  viewportHeight: number;
  proseTop: number;
  proseHeight: number;
};

export type RestoreScrollMetrics = Omit<ReadingProgressMetrics, "scrollY"> & {
  maxScrollY: number;
};

export function clampReadingProgress(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function computeReadingProgress(metrics: ReadingProgressMetrics): number {
  const { scrollY, viewportHeight, proseTop, proseHeight } = metrics;
  if (![scrollY, viewportHeight, proseTop, proseHeight].every(Number.isFinite)) {
    return 0;
  }

  const scrollableHeight = proseHeight - viewportHeight;
  if (scrollableHeight <= 0) {
    return 0;
  }

  const raw = ((scrollY - proseTop) / scrollableHeight) * 100;
  return clampReadingProgress(raw);
}

export function scrollYForProgress(
  progress: number,
  metrics: RestoreScrollMetrics,
): number {
  const { viewportHeight, proseTop, proseHeight, maxScrollY } = metrics;
  if (
    ![progress, viewportHeight, proseTop, proseHeight, maxScrollY].every(
      Number.isFinite,
    )
  ) {
    return 0;
  }

  const maxY = Math.max(0, maxScrollY);
  const scrollableHeight = proseHeight - viewportHeight;
  if (scrollableHeight <= 0) {
    return clampScrollY(proseTop, maxY);
  }

  const clampedProgress = clampReadingProgress(progress);
  const target = proseTop + (clampedProgress / 100) * scrollableHeight;
  return clampScrollY(target, maxY);
}

export function shouldResumeProgress(
  progress: number,
  hasHash: boolean,
  scrollY = 0,
): boolean {
  return (
    !hasHash &&
    Number.isFinite(progress) &&
    Number.isFinite(scrollY) &&
    progress >= READING_PROGRESS_RESUME_MIN &&
    progress < READING_PROGRESS_RESUME_MAX &&
    scrollY < READING_PROGRESS_RESUME_TOP_PX
  );
}

export function isLayoutScrollTick(
  previous: { scrollHeight: number; innerHeight: number },
  next: { scrollHeight: number; innerHeight: number },
): boolean {
  if (
    ![
      previous.scrollHeight,
      previous.innerHeight,
      next.scrollHeight,
      next.innerHeight,
    ].every(Number.isFinite)
  ) {
    return false;
  }
  return (
    previous.scrollHeight !== next.scrollHeight ||
    previous.innerHeight !== next.innerHeight
  );
}

export function formatProgressMeta(progress: number): string | null {
  if (!Number.isFinite(progress) || progress <= 0 || progress >= 100) {
    return null;
  }
  return `${Math.round(progress)}% READ`;
}

export function shouldSaveReadingProgress(
  previous: number,
  next: number,
): boolean {
  if (!Number.isFinite(previous) || !Number.isFinite(next)) {
    return false;
  }
  const from = clampReadingProgress(previous);
  const to = clampReadingProgress(next);
  if (from === to) {
    return false;
  }
  if (to === 100) {
    return true;
  }
  return Math.abs(to - from) >= READING_PROGRESS_SAVE_DELTA;
}

function clampScrollY(scrollY: number, maxScrollY: number): number {
  if (!Number.isFinite(scrollY) || !Number.isFinite(maxScrollY)) {
    return 0;
  }
  return Math.min(Math.max(0, scrollY), Math.max(0, maxScrollY));
}
