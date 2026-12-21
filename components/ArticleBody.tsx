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
import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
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

const MOVE_THRESHOLD_PX = 4;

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
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const pointerMoved = useRef(false);
  const ignoreNextSelection = useRef(false);
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const { isPending, error, setError, run } = useServerAction();
  const activePopover =
    popover &&
    (popover.mode === "create" ||
      highlights.some((highlight) => highlight.id === popover.highlightId))
      ? popover
      : null;

  useEffect(() => {
    const root = containerRef.current;
    if (!root) {
      return;
    }
    renderArticleHtml(root, html, highlights);
  }, [html, highlights]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) {
      return;
    }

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

        const draft = readSelection(root, point);
        if (draft) {
          setPopover((current) =>
            current?.mode === "create" &&
            current.startOffset === draft.startOffset &&
            current.endOffset === draft.endOffset
              ? current
              : draft,
          );
          setError(null);
          return;
        }

        if (pointerMoved.current) {
          return;
        }

        if (target instanceof Element && target.closest("mark[data-highlight-id]")) {
          return;
        }

        setPopover(null);
      });
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }
      setPopover(null);
      window.getSelection()?.removeAllRanges();
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== "Shift" && !event.key.startsWith("Arrow")) {
        return;
      }
      const draft = readSelection(root);
      if (draft) {
        setPopover((current) =>
          current?.mode === "create" &&
          current.startOffset === draft.startOffset &&
          current.endOffset === draft.endOffset
            ? current
            : draft,
        );
        setError(null);
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
    };
  }, [setError]);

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
    if (!mark || !root?.contains(mark)) {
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
    setError(null);
    setPopover({
      mode: "edit",
      highlightId: highlight.id,
      ...popoverPosition(mark.getBoundingClientRect()),
    });
  };

  const close = () => {
    setPopover(null);
    window.getSelection()?.removeAllRanges();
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
          setPopover(null);
          window.getSelection()?.removeAllRanges();
          router.refresh();
        },
      );
      return;
    }

    const highlightId = activePopover.highlightId;
    run(
      () => updateHighlightNote({ highlightId, note }),
      () => {
        setPopover(null);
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
        setPopover(null);
        router.refresh();
      },
    );
  };

  return (
    <>
      {/* html is sanitized with sanitizeArticleHtml before it reaches this
          component. React does not reconcile these children; the effect below
          rebuilds them from that string whenever highlights change. */}
      <div
        ref={containerRef}
        className="article-prose reader-serif"
        onClick={onClick}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {activePopover && (activePopover.mode === "create" || editing) ? (
        <div
          ref={popoverRef}
          className="fixed z-40 max-h-[70vh] overflow-y-auto rounded-lg border border-foreground/15 bg-background p-3 shadow-lg"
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
      <blockquote className="reader-serif max-h-24 overflow-hidden text-sm leading-relaxed">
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
        className="w-full rounded-md border bg-inherit px-3 py-2 text-base"
      />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {onDelete ? (
          <button
            type="button"
            onClick={onDelete}
            disabled={isPending}
            className="mr-auto rounded-md px-2 py-1.5 text-sm text-rose-600 disabled:opacity-60"
          >
            Delete highlight
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          disabled={isPending}
          className="rounded-md px-2 py-1.5 text-sm hover:bg-btn-background disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-btn-background px-3 py-1.5 text-sm font-medium hover:bg-btn-background-hover disabled:opacity-60"
        >
          {isPending ? "Saving…" : mode === "create" ? "Highlight" : "Save note"}
        </button>
      </div>
      {error ? (
        <p className="text-sm text-rose-600" role="alert">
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

  const start = domPointToOffset(root, range.startContainer, range.startOffset);
  const end = domPointToOffset(root, range.endContainer, range.endOffset);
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
