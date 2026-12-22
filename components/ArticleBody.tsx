"use client";

import {
  createHighlight,
  deleteHighlight,
  updateHighlightNote,
} from "@/app/actions";
import { contextAround } from "@/lib/highlight-anchoring";
import { domPointToOffset, plainText, renderArticleHtml } from "@/lib/highlight-dom";
import type { ReaderHighlight } from "@/types/database";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type MouseEvent } from "react";
import { useServerAction } from "./useServerAction";

type PopoverPosition = {
  top: number;
  left: number;
  width: number;
};

type CreatePopover = PopoverPosition & {
  mode: "create";
  quote: string;
  startOffset: number;
  endOffset: number;
  prefix: string;
  suffix: string;
};

type EditPopover = PopoverPosition & {
  mode: "edit";
  highlightId: string;
};

type PopoverState = CreatePopover | EditPopover;
type PopoverMode = "idle" | PopoverState["mode"];

type SelectionAnchor =
  | { kind: "range"; range: Range }
  | { kind: "element"; element: HTMLElement };

const MOVE_THRESHOLD_PX = 4;
const SELECTION_SETTLE_MS = 200;

export function ArticleBody({
  articleId,
  html,
  highlights,
}: {
  articleId: string;
  html: string;
  highlights: ReaderHighlight[];
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<SelectionAnchor | null>(null);
  const modeRef = useRef<PopoverMode>("idle");
  const markup = useMemo(() => ({ __html: html }), [html]);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const pointerMoved = useRef(false);
  const ignoreNextSelection = useRef(false);
  const selectionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const { isPending, error, setError, run } = useServerAction();
  const editHighlightMissing =
    popover?.mode === "edit" &&
    !highlights.some((highlight) => highlight.id === popover.highlightId);
  if (editHighlightMissing) {
    setPopover(null);
  }
  const activePopover = editHighlightMissing ? null : popover;
  const popoverAnchorKey = activePopover
    ? activePopover.mode === "edit"
      ? `edit:${activePopover.highlightId}`
      : `create:${activePopover.startOffset}:${activePopover.endOffset}`
    : null;

  const dismissPopover = useCallback((clearSelection: boolean) => {
    modeRef.current = "idle";
    anchorRef.current = null;
    setPopover(null);
    if (clearSelection) {
      window.getSelection()?.removeAllRanges();
    }
  }, []);

  const showCreate = useCallback(
    (draft: CreatePopover, range: Range | null): boolean => {
      if (modeRef.current === "edit") {
        return false;
      }
      const nextRange = range?.cloneRange() ?? null;
      setPopover((current) => {
        if (current?.mode === "edit" && modeRef.current === "edit") {
          return current;
        }
        modeRef.current = "create";
        if (nextRange) {
          anchorRef.current = { kind: "range", range: nextRange };
        }
        if (
          current?.mode === "create" &&
          current.startOffset === draft.startOffset &&
          current.endOffset === draft.endOffset
        ) {
          return current;
        }
        return draft;
      });
      setError(null);
      return true;
    },
    [setError],
  );

  useEffect(() => {
    if (modeRef.current !== "edit") {
      return;
    }
    const stillEditing =
      popover?.mode === "edit" &&
      highlights.some((highlight) => highlight.id === popover.highlightId);
    if (!stillEditing) {
      modeRef.current = "idle";
      anchorRef.current = null;
    }
  }, [highlights, popover]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) {
      return;
    }
    renderArticleHtml(root, html, highlights);
  }, [html, highlights]);

  useEffect(() => {
    if (!popoverAnchorKey) {
      return;
    }

    let frame = 0;
    const updatePosition = () => {
      const rect = anchorClientRect(anchorRef.current);
      if (!rect) {
        return;
      }
      if (isOutsideViewport(rect)) {
        if (popoverRef.current?.contains(document.activeElement)) {
          return;
        }
        dismissPopover(false);
        return;
      }
      const next = popoverPosition(rect);
      setPopover((current) => {
        if (!current) {
          return current;
        }
        if (current.top === next.top && current.left === next.left && current.width === next.width) {
          return current;
        }
        return { ...current, ...next };
      });
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updatePosition);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("scroll", schedule, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("scroll", schedule, { capture: true });
    };
  }, [dismissPopover, popoverAnchorKey]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) {
      return;
    }

    const publishSelection = (point?: { x: number; y: number }) => {
      const selection = window.getSelection();
      const draft = readSelection(root, point);
      if (!draft) {
        return false;
      }
      // An open editor keeps the selection. Returning false here used to look
      // like a click outside and dismiss the editor.
      if (modeRef.current === "edit") {
        return true;
      }
      const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
      return showCreate(draft, range);
    };

    const onPointerDown = (event: PointerEvent) => {
      pointerStart.current = { x: event.clientX, y: event.clientY };
      pointerMoved.current = false;
    };

    const onPointerMove = (event: PointerEvent) => {
      const start = pointerStart.current;
      if (!start) {
        return;
      }
      if (
        Math.abs(event.clientX - start.x) > MOVE_THRESHOLD_PX ||
        Math.abs(event.clientY - start.y) > MOVE_THRESHOLD_PX
      ) {
        pointerMoved.current = true;
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && popoverRef.current?.contains(target)) {
        return;
      }

      const point = { x: event.clientX, y: event.clientY };
      requestAnimationFrame(() => {
        if (ignoreNextSelection.current) {
          ignoreNextSelection.current = false;
          return;
        }

        if (publishSelection(point)) {
          return;
        }

        if (pointerMoved.current) {
          return;
        }

        if (target instanceof Element && target.closest("mark[data-highlight-id]")) {
          return;
        }

        dismissPopover(true);
      });
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }
      dismissPopover(true);
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== "Shift" && !event.key.startsWith("Arrow")) {
        return;
      }
      publishSelection();
    };

    const onSelectionChange = () => {
      if (selectionTimer.current) {
        clearTimeout(selectionTimer.current);
      }
      selectionTimer.current = setTimeout(() => {
        if (ignoreNextSelection.current || modeRef.current === "edit") {
          return;
        }
        publishSelection();
      }, SELECTION_SETTLE_MS);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    document.addEventListener("selectionchange", onSelectionChange);
    return () => {
      if (selectionTimer.current) {
        clearTimeout(selectionTimer.current);
      }
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("selectionchange", onSelectionChange);
    };
  }, [dismissPopover, showCreate]);

  const editing =
    activePopover?.mode === "edit"
      ? highlights.find((highlight) => highlight.id === activePopover.highlightId) ?? null
      : null;

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    if (pointerMoved.current) {
      return;
    }
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    const mark = target.closest("mark[data-highlight-id]");
    const root = containerRef.current;
    if (!mark || !(mark instanceof HTMLElement) || !root?.contains(mark)) {
      return;
    }

    event.preventDefault();
    const highlightId = mark.getAttribute("data-highlight-id");
    const highlight = highlights.find((item) => item.id === highlightId);
    if (!highlight) {
      return;
    }

    ignoreNextSelection.current = true;
    window.getSelection()?.removeAllRanges();
    modeRef.current = "edit";
    anchorRef.current = { kind: "element", element: mark };
    setError(null);
    setPopover({
      mode: "edit",
      highlightId: highlight.id,
      ...popoverPosition(mark.getBoundingClientRect()),
    });
  };

  const close = () => {
    dismissPopover(true);
  };

  const save = (note: string) => {
    if (!activePopover || isPending) {
      return;
    }

    if (activePopover.mode === "create") {
      const draft = activePopover;
      run(
        () =>
          createHighlight({
            articleId,
            quote: draft.quote,
            note,
            startOffset: draft.startOffset,
            endOffset: draft.endOffset,
            prefix: draft.prefix,
            suffix: draft.suffix,
          }),
        () => {
          dismissPopover(true);
          router.refresh();
        },
      );
      return;
    }

    const highlightId = activePopover.highlightId;
    run(
      () => updateHighlightNote({ highlightId, note }),
      () => {
        dismissPopover(false);
        router.refresh();
      },
    );
  };

  const remove = () => {
    if (!activePopover || activePopover.mode !== "edit" || isPending) {
      return;
    }
    const highlightId = activePopover.highlightId;
    run(
      () => deleteHighlight({ highlightId }),
      () => {
        dismissPopover(false);
        router.refresh();
      },
    );
  };

  return (
    <>
      {/* The markup object is stable while `html` is unchanged, so popover
          updates do not make React rewrite innerHTML and erase the marks.
          The effect still applies those marks after paint. */}
      <div
        ref={containerRef}
        className="article-prose font-serif"
        onClick={onClick}
        suppressHydrationWarning
        dangerouslySetInnerHTML={markup}
      />
      {activePopover && (activePopover.mode === "create" || editing) ? (
        <div
          ref={popoverRef}
          className="fixed z-40 max-h-[70vh] overflow-y-auto rounded-lg border border-rule bg-surface p-3 shadow-lg"
          style={{
            top: activePopover.top,
            left: activePopover.left,
            width: activePopover.width,
          }}
          role="dialog"
          aria-label={activePopover.mode === "create" ? "Save highlight" : "Edit highlight"}
        >
          <HighlightPopover
            key={
              activePopover.mode === "create"
                ? `create:${activePopover.startOffset}:${activePopover.endOffset}`
                : `edit:${activePopover.highlightId}`
            }
            mode={activePopover.mode}
            quote={activePopover.mode === "create" ? activePopover.quote : editing?.quote ?? ""}
            initialNote={activePopover.mode === "edit" ? editing?.note ?? "" : ""}
            isPending={isPending}
            error={error}
            onSubmit={save}
            onDelete={activePopover.mode === "edit" ? remove : undefined}
            onClose={close}
          />
        </div>
      ) : null}
    </>
  );
}

function HighlightPopover({
  mode,
  quote,
  initialNote,
  isPending,
  error,
  onSubmit,
  onDelete,
  onClose,
}: {
  mode: "create" | "edit";
  quote: string;
  initialNote: string;
  isPending: boolean;
  error: string | null;
  onSubmit: (note: string) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const inputId = useId();
  const [note, setNote] = useState(initialNote);

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(note);
      }}
    >
      <blockquote className="font-serif max-h-24 overflow-y-auto text-sm leading-relaxed break-words whitespace-pre-wrap">
        {quote}
      </blockquote>
      <label className="sr-only" htmlFor={inputId}>
        Highlight note
      </label>
      <input
        id={inputId}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        maxLength={1000}
        disabled={isPending}
        placeholder="Optional note"
        autoComplete="off"
        className="w-full border border-rule bg-transparent px-3 py-2 text-base outline-none focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60"
      />
      <div className="flex flex-wrap items-center justify-end gap-4">
        {onDelete ? (
          <button
            type="button"
            onClick={onDelete}
            disabled={isPending}
            className="mr-auto text-sm text-muted underline-offset-4 hover:text-accent hover:underline disabled:opacity-60"
          >
            Delete highlight
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          disabled={isPending}
          className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="text-sm text-accent underline-offset-4 hover:underline disabled:opacity-60"
        >
          {isPending ? "Saving…" : mode === "create" ? "Highlight" : "Save note"}
        </button>
      </div>
      {error ? (
        <p className="text-sm text-accent" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function readSelection(
  root: HTMLElement,
  point?: { x: number; y: number },
): CreatePopover | null {
  const active = document.activeElement;
  if (
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    active instanceof HTMLSelectElement
  ) {
    return null;
  }

  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return null;
  }

  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) {
    return null;
  }

  const start = domPointToOffset(root, range.startContainer, range.startOffset, "start");
  const end = domPointToOffset(root, range.endContainer, range.endOffset, "end");
  if (start === null || end === null || start === end) {
    return null;
  }

  const from = Math.min(start, end);
  const to = Math.max(start, end);
  const text = plainText(root);
  const quote = text.slice(from, to);
  if (quote.trim().length === 0) {
    return null;
  }

  const context = contextAround(text, from, to);
  const rect = range.getBoundingClientRect();
  const anchor =
    rect.width === 0 && rect.height === 0 && point
      ? new DOMRect(point.x, point.y, 0, 0)
      : rect;

  return {
    mode: "create",
    quote,
    startOffset: from,
    endOffset: to,
    prefix: context.prefix,
    suffix: context.suffix,
    ...popoverPosition(anchor),
  };
}

function anchorClientRect(anchor: SelectionAnchor | null): DOMRect | null {
  if (!anchor) {
    return null;
  }
  if (anchor.kind === "element") {
    if (!anchor.element.isConnected) {
      return null;
    }
    return anchor.element.getBoundingClientRect();
  }
  if (!anchor.range.startContainer.isConnected) {
    return null;
  }
  const rect = anchor.range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0 && rect.top === 0 && rect.left === 0) {
    return null;
  }
  return rect;
}

function isOutsideViewport(rect: DOMRect): boolean {
  return (
    rect.bottom <= 0 ||
    rect.top >= window.innerHeight ||
    rect.right <= 0 ||
    rect.left >= window.innerWidth
  );
}

function popoverPosition(rect: DOMRect): PopoverPosition {
  const margin = 8;
  const width = Math.min(288, Math.max(220, window.innerWidth - margin * 2));
  const estimatedHeight = 220;
  let left = rect.left + rect.width / 2 - width / 2;
  left = Math.max(margin, Math.min(left, window.innerWidth - width - margin));

  let top = rect.bottom + margin;
  if (top + estimatedHeight > window.innerHeight) {
    top = Math.max(margin, rect.top - estimatedHeight - margin);
  }

  return { top, left, width };
}
