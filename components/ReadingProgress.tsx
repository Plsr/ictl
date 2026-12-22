"use client";

import {
  computeReadingProgress,
  isLayoutScrollTick,
  scrollYForProgress,
  shouldResumeProgress,
  shouldSaveReadingProgress,
  type ReadingProgressMetrics,
} from "@/lib/reading-progress";
import {
  abortProgressSave,
  beginProgressSave,
  createProgressSaveQueue,
  finishProgressSave,
  isCurrentSaveGeneration,
  queueProgressSave,
  shouldDrainQueueAfterSave,
  type ProgressSaveQueue,
} from "@/lib/reading-progress-save";
import { useEffect, useRef, useState } from "react";

const PROSE_SELECTOR = ".article-prose";
const SAVE_DEBOUNCE_MS = 1750;
const RESTORE_ATTEMPTS = 30;
const CUE_DISMISS_MS = 6000;
const SCROLL_KEYS = new Set([
  "ArrowDown",
  "ArrowUp",
  "PageDown",
  "PageUp",
  "Home",
  "End",
  " ",
  "Spacebar",
]);

export function ReadingProgress({
  articleId,
  initialProgress,
}: {
  articleId: string;
  initialProgress: number;
}) {
  const savedProgress = Number.isFinite(initialProgress) ? initialProgress : 0;
  const savedProgressRef = useRef(savedProgress);
  const [sessionArticleId, setSessionArticleId] = useState(articleId);
  const [progress, setProgress] = useState(savedProgress);
  const [resumedAt, setResumedAt] = useState<number | null>(null);
  const queueRef = useRef<ProgressSaveQueue>(createProgressSaveQueue(savedProgress));
  const userScrolledRef = useRef(false);
  const programmaticScrollRef = useRef(false);
  const programmaticTargetRef = useRef<number | null>(null);
  const autoResumeActiveRef = useRef(false);
  const armedRef = useRef(false);
  const cueShownRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sendGenerationRef = useRef(0);
  const lastScrollHeightRef = useRef(0);
  const lastInnerHeightRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  if (sessionArticleId !== articleId) {
    setSessionArticleId(articleId);
    setProgress(savedProgress);
    setResumedAt(null);
  }

  useEffect(() => {
    savedProgressRef.current = savedProgress;
  }, [savedProgress]);

  useEffect(() => {
    if (resumedAt === null) {
      return;
    }
    const timer = window.setTimeout(() => {
      setResumedAt(null);
    }, CUE_DISMISS_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [resumedAt]);

  useEffect(() => {
    const savedProgress = savedProgressRef.current;
    queueRef.current = createProgressSaveQueue(savedProgress);
    userScrolledRef.current = false;
    programmaticScrollRef.current = false;
    programmaticTargetRef.current = null;
    autoResumeActiveRef.current = false;
    armedRef.current = false;
    cueShownRef.current = false;
    lastScrollHeightRef.current = document.documentElement.scrollHeight;
    lastInnerHeightRef.current = window.innerHeight;
    lastScrollYRef.current = window.scrollY;

    const articlePath = `/api/articles/${articleId}/progress`;

    const readMetrics = (): ReadingProgressMetrics | null => {
      const prose = document.querySelector(PROSE_SELECTOR);
      if (!(prose instanceof HTMLElement)) {
        return null;
      }
      const rect = prose.getBoundingClientRect();
      return {
        scrollY: window.scrollY,
        viewportHeight: window.innerHeight,
        proseTop: rect.top + window.scrollY,
        proseHeight: rect.height,
      };
    };

    const maxScrollY = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const readProgress = () => {
      const metrics = readMetrics();
      return metrics ? computeReadingProgress(metrics) : savedProgress;
    };

    const rememberViewport = () => {
      lastScrollHeightRef.current = document.documentElement.scrollHeight;
      lastInnerHeightRef.current = window.innerHeight;
      lastScrollYRef.current = window.scrollY;
    };

    const clearDebounce = () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };

    const send = async (next: number, keepalive: boolean) => {
      const generation = ++sendGenerationRef.current;
      abortRef.current?.abort();
      const controller = keepalive ? null : new AbortController();
      abortRef.current = controller;
      let succeeded = false;

      const isCurrent = () =>
        isCurrentSaveGeneration(
          generation,
          sendGenerationRef.current,
          Boolean(controller?.signal.aborted),
        );

      try {
        const response = await fetch(articlePath, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ progress: next }),
          keepalive,
          signal: controller?.signal,
        });
        if (!isCurrent()) {
          return;
        }
        succeeded = response.ok;
        queueRef.current = finishProgressSave(
          queueRef.current,
          next,
          response.ok,
        );
      } catch (error) {
        if (!isCurrent()) {
          return;
        }
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        queueRef.current = finishProgressSave(queueRef.current, next, false);
      } finally {
        if (!isCurrent()) {
          return;
        }
        abortRef.current = null;
        if (!shouldDrainQueueAfterSave(succeeded, queueRef.current)) {
          return;
        }
        const started = beginProgressSave(queueRef.current);
        queueRef.current = started.queue;
        if (started.value !== null) {
          void send(started.value, false);
        }
      }
    };

    const persist = (next: number, keepalive: boolean) => {
      queueRef.current = queueProgressSave(queueRef.current, next);
      if (keepalive) {
        abortRef.current?.abort();
        queueRef.current = abortProgressSave(queueRef.current);
        queueRef.current = queueProgressSave(queueRef.current, next);
        const started = beginProgressSave(queueRef.current);
        queueRef.current = started.queue;
        if (started.value !== null) {
          void send(started.value, true);
        }
        return;
      }
      if (queueRef.current.inFlight !== null) {
        return;
      }
      const started = beginProgressSave(queueRef.current);
      queueRef.current = started.queue;
      if (started.value !== null) {
        void send(started.value, false);
      }
    };

    const flush = (keepalive: boolean) => {
      clearDebounce();
      const pending = queueRef.current.pending;
      if (pending === null && queueRef.current.inFlight === null) {
        return;
      }
      const next = pending ?? queueRef.current.inFlight;
      if (next === null) {
        return;
      }
      persist(next, keepalive);
    };

    const scheduleSave = (next: number) => {
      if (!userScrolledRef.current) {
        return;
      }
      queueRef.current = queueProgressSave(queueRef.current, next);
      if (!shouldSaveReadingProgress(queueRef.current.lastSaved, next)) {
        clearDebounce();
        return;
      }
      clearDebounce();
      debounceRef.current = setTimeout(() => {
        debounceRef.current = null;
        const pending = queueRef.current.pending;
        if (pending === null) {
          return;
        }
        persist(pending, false);
      }, SAVE_DEBOUNCE_MS);
    };

    const updateFromScroll = () => {
      const next = readProgress();
      setProgress(next);
      scheduleSave(next);
    };

    const prose = document.querySelector(PROSE_SELECTOR);

    const endAutoResume = () => {
      autoResumeActiveRef.current = false;
      resizeObserverRef.current?.disconnect();
      resizeObserverRef.current = null;
      setResumedAt(null);
    };

    const scrollProgrammatically = (top: number, behavior: ScrollBehavior = "auto") => {
      programmaticScrollRef.current = true;
      programmaticTargetRef.current = top;
      window.scrollTo({ top, behavior });
      requestAnimationFrame(() => {
        if (
          programmaticTargetRef.current !== null &&
          Math.abs(window.scrollY - programmaticTargetRef.current) <= 1
        ) {
          programmaticScrollRef.current = false;
          programmaticTargetRef.current = null;
          rememberViewport();
        }
      });
    };

    const canResumeNow = () =>
      shouldResumeProgress(
        savedProgress,
        Boolean(window.location.hash),
        window.scrollY,
      );

    const restoreIfNeeded = () => {
      if (!autoResumeActiveRef.current) {
        return true;
      }
      const metrics = readMetrics();
      if (!metrics || metrics.proseHeight <= 0) {
        return false;
      }
      const target = scrollYForProgress(savedProgress, {
        viewportHeight: metrics.viewportHeight,
        proseTop: metrics.proseTop,
        proseHeight: metrics.proseHeight,
        maxScrollY: maxScrollY(),
      });
      scrollProgrammatically(target);
      setProgress(savedProgress);
      if (!cueShownRef.current) {
        cueShownRef.current = true;
        setResumedAt(savedProgress);
      }
      return true;
    };

    const previousRestoration = history.scrollRestoration;
    if (canResumeNow()) {
      history.scrollRestoration = "manual";
      autoResumeActiveRef.current = true;
    }

    let attempts = 0;
    let frame = 0;
    const attemptRestore = () => {
      attempts += 1;
      if (!autoResumeActiveRef.current || restoreIfNeeded()) {
        rememberViewport();
        armedRef.current = true;
        return;
      }
      if (attempts < RESTORE_ATTEMPTS) {
        frame = requestAnimationFrame(attemptRestore);
        return;
      }
      rememberViewport();
      armedRef.current = true;
    };
    frame = requestAnimationFrame(attemptRestore);

    if (prose instanceof HTMLElement) {
      resizeObserverRef.current = new ResizeObserver(() => {
        lastScrollHeightRef.current = document.documentElement.scrollHeight;
        lastInnerHeightRef.current = window.innerHeight;
        if (!autoResumeActiveRef.current) {
          return;
        }
        restoreIfNeeded();
      });
      resizeObserverRef.current.observe(prose);
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (!SCROLL_KEYS.has(event.key) || isEditableTarget(event.target)) {
        return;
      }
      endAutoResume();
    };

    const onUserIntent = () => {
      endAutoResume();
    };

    const onScroll = () => {
      const currentScrollHeight = document.documentElement.scrollHeight;
      const currentInnerHeight = window.innerHeight;
      const currentScrollY = window.scrollY;
      const layoutChanged = isLayoutScrollTick(
        {
          scrollHeight: lastScrollHeightRef.current,
          innerHeight: lastInnerHeightRef.current,
        },
        {
          scrollHeight: currentScrollHeight,
          innerHeight: currentInnerHeight,
        },
      );
      lastScrollHeightRef.current = currentScrollHeight;
      lastInnerHeightRef.current = currentInnerHeight;

      setProgress(readProgress());

      if (!armedRef.current) {
        lastScrollYRef.current = currentScrollY;
        return;
      }

      if (programmaticScrollRef.current) {
        lastScrollYRef.current = currentScrollY;
        if (
          programmaticTargetRef.current !== null &&
          Math.abs(currentScrollY - programmaticTargetRef.current) <= 1
        ) {
          programmaticScrollRef.current = false;
          programmaticTargetRef.current = null;
        }
        return;
      }

      if (layoutChanged) {
        lastScrollYRef.current = currentScrollY;
        return;
      }

      if (currentScrollY === lastScrollYRef.current) {
        return;
      }

      lastScrollYRef.current = currentScrollY;
      if (autoResumeActiveRef.current) {
        endAutoResume();
      }
      userScrolledRef.current = true;
      updateFromScroll();
    };

    const onPageHide = () => {
      flush(true);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flush(true);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", onUserIntent, { passive: true });
    window.addEventListener("touchmove", onUserIntent, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserverRef.current?.disconnect();
      resizeObserverRef.current = null;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onUserIntent);
      window.removeEventListener("touchmove", onUserIntent);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      history.scrollRestoration = previousRestoration;
      sendGenerationRef.current += 1;
      abortRef.current?.abort();
      abortRef.current = null;
      flush(true);
    };
  }, [articleId]);

  const jumpToTop = () => {
    userScrolledRef.current = true;
    autoResumeActiveRef.current = false;
    resizeObserverRef.current?.disconnect();
    resizeObserverRef.current = null;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    programmaticScrollRef.current = true;
    programmaticTargetRef.current = 0;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    setResumedAt(null);
  };

  const fill = Math.min(100, Math.max(0, progress)) / 100;

  return (
    <>
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-rule/40"
        role="progressbar"
        aria-label="Reading progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
      >
        <div
          className="h-full origin-left bg-accent transition-transform duration-150 ease-out motion-reduce:transition-none"
          style={{ transform: `scaleX(${fill})` }}
        />
      </div>
      {resumedAt !== null ? (
        <div className="fixed right-6 bottom-5 z-40 flex items-center gap-2 border border-rule bg-surface/95 px-3 py-1.5 text-xs shadow-sm backdrop-blur-sm">
          <span className="text-muted">Resumed at {resumedAt}%</span>
          <button
            type="button"
            onClick={jumpToTop}
            className="text-accent underline-offset-2 hover:underline"
          >
            Back to top
          </button>
          <button
            type="button"
            onClick={() => setResumedAt(null)}
            aria-label="Dismiss resumed cue"
            className="text-muted underline-offset-2 hover:text-foreground hover:underline"
          >
            ×
          </button>
        </div>
      ) : null}
    </>
  );
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable
  );
}
