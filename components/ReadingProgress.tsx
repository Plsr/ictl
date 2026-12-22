"use client";

import {
  computeReadingProgress,
  scrollYForProgress,
  shouldResumeProgress,
  shouldSaveReadingProgress,
  type ReadingProgressMetrics,
} from "@/lib/reading-progress";
import { useEffect, useRef, useState } from "react";

const PROSE_SELECTOR = ".article-prose";
const SAVE_DEBOUNCE_MS = 1750;
const RESTORE_ATTEMPTS = 30;

export function ReadingProgress({
  articleId,
  initialProgress,
}: {
  articleId: string;
  initialProgress: number;
}) {
  const savedProgress = Number.isFinite(initialProgress) ? initialProgress : 0;
  const [progress, setProgress] = useState(savedProgress);
  const [resumedAt, setResumedAt] = useState<number | null>(null);
  const lastSavedRef = useRef(savedProgress);
  const pendingRef = useRef<number | null>(null);
  const userScrolledRef = useRef(false);
  const programmaticRef = useRef(false);
  const restoredRef = useRef(false);
  const cueShownRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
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

    const persist = (next: number, keepalive: boolean) => {
      pendingRef.current = null;
      lastSavedRef.current = next;
      void fetch(articlePath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ progress: next }),
        keepalive,
      });
    };

    const flush = (keepalive: boolean) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      const pending = pendingRef.current;
      if (pending === null) {
        return;
      }
      persist(pending, keepalive);
    };

    const scheduleSave = (next: number) => {
      if (!userScrolledRef.current) {
        return;
      }
      if (!shouldSaveReadingProgress(lastSavedRef.current, next)) {
        return;
      }
      pendingRef.current = next;
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      debounceRef.current = setTimeout(() => {
        debounceRef.current = null;
        const pending = pendingRef.current;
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

    const restoreIfNeeded = () => {
      if (restoredRef.current || userScrolledRef.current) {
        restoredRef.current = true;
        return true;
      }
      const hasHash = Boolean(window.location.hash);
      if (!shouldResumeProgress(savedProgress, hasHash)) {
        restoredRef.current = true;
        setProgress(readProgress());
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
      programmaticRef.current = true;
      window.scrollTo(0, target);
      restoredRef.current = true;
      setProgress(savedProgress);
      if (!cueShownRef.current) {
        cueShownRef.current = true;
        setResumedAt(savedProgress);
      }
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          programmaticRef.current = false;
        });
      });
      return true;
    };

    const previousRestoration = history.scrollRestoration;
    if (shouldResumeProgress(savedProgress, Boolean(window.location.hash))) {
      history.scrollRestoration = "manual";
    }

    let attempts = 0;
    let frame = 0;
    const attemptRestore = () => {
      attempts += 1;
      if (restoreIfNeeded()) {
        return;
      }
      if (attempts < RESTORE_ATTEMPTS) {
        frame = requestAnimationFrame(attemptRestore);
        return;
      }
      restoredRef.current = true;
    };
    frame = requestAnimationFrame(attemptRestore);

    const prose = document.querySelector(PROSE_SELECTOR);
    const resizeObserver =
      prose instanceof HTMLElement
        ? new ResizeObserver(() => {
            if (
              !userScrolledRef.current &&
              shouldResumeProgress(savedProgress, Boolean(window.location.hash))
            ) {
              restoredRef.current = false;
              restoreIfNeeded();
              return;
            }
            if (userScrolledRef.current) {
              updateFromScroll();
            }
          })
        : null;
    if (prose instanceof HTMLElement && resizeObserver) {
      resizeObserver.observe(prose);
    }

    const onScroll = () => {
      if (programmaticRef.current) {
        setProgress(readProgress());
        return;
      }
      if (!restoredRef.current) {
        userScrolledRef.current = true;
        restoredRef.current = true;
        updateFromScroll();
        return;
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
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      history.scrollRestoration = previousRestoration;
      flush(true);
    };
  }, [articleId, savedProgress]);

  const jumpToTop = () => {
    userScrolledRef.current = true;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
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
        <p className="sticky top-20 z-20 mb-6 bg-background py-2 text-[11px] tracking-[0.08em] uppercase text-muted">
          <button
            type="button"
            onClick={() => setResumedAt(null)}
            className="underline-offset-2 hover:text-foreground hover:underline"
          >
            Resumed at {resumedAt}%
          </button>
          {" · "}
          <button
            type="button"
            onClick={jumpToTop}
            className="underline-offset-2 hover:text-foreground hover:underline"
          >
            Back to top
          </button>
        </p>
      ) : null}
    </>
  );
}
