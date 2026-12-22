"use client";

import { deleteHighlight, updateHighlightNote } from "@/app/actions";
import type { ReaderHighlight } from "@/types/database";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useServerAction } from "./useServerAction";

const NOTE_MAX = 1_000;

export function HighlightsList({
  highlights,
  canHighlight,
}: {
  highlights: ReaderHighlight[];
  canHighlight: boolean;
}) {
  const router = useRouter();
  const { isPending, error, run } = useServerAction();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const activeEditId = highlights.some((highlight) => highlight.id === editingId)
    ? editingId
    : null;

  const forgetDraft = (highlightId: string) => {
    setDrafts((current) => {
      if (!(highlightId in current)) {
        return current;
      }
      const next = { ...current };
      delete next[highlightId];
      return next;
    });
  };

  const startEdit = (highlight: ReaderHighlight) => {
    setEditingId(highlight.id);
    setDrafts((current) => {
      const next = { ...current };
      if (editingId && editingId !== highlight.id) {
        delete next[editingId];
      }
      if (editingId !== highlight.id) {
        next[highlight.id] = highlight.note ?? "";
      }
      return next;
    });
  };

  const cancelEdit = (highlightId: string) => {
    setEditingId((current) => (current === highlightId ? null : current));
    forgetDraft(highlightId);
  };

  const saveNote = (highlightId: string) => {
    run(
      () => updateHighlightNote({ highlightId, note: drafts[highlightId] ?? "" }),
      () => {
        setEditingId((current) => (current === highlightId ? null : current));
        forgetDraft(highlightId);
        router.refresh();
      },
    );
  };

  const remove = (highlightId: string) => {
    run(
      () => deleteHighlight({ highlightId }),
      () => {
        setEditingId((current) => (current === highlightId ? null : current));
        forgetDraft(highlightId);
        router.refresh();
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {highlights.length === 0 ? (
        <p className="text-sm text-muted">
          {canHighlight
            ? "No highlights yet. Select a passage to save one."
            : "No highlights yet."}
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {highlights.map((highlight) => {
            const editing = activeEditId === highlight.id;
            const draft = drafts[highlight.id] ?? highlight.note ?? "";
            return (
              <li
                key={highlight.id}
                className="border-l-2 border-accent pl-3"
              >
                <blockquote className="font-serif text-base leading-relaxed break-words whitespace-pre-wrap">
                  {highlight.quote}
                </blockquote>
                {editing ? (
                  <form
                    className="mt-2 flex flex-col gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      saveNote(highlight.id);
                    }}
                  >
                    <label className="sr-only" htmlFor={`highlight-note-${highlight.id}`}>
                      Highlight note
                    </label>
                    <input
                      id={`highlight-note-${highlight.id}`}
                      value={draft}
                      onChange={(event) =>
                        setDrafts((current) => ({
                          ...current,
                          [highlight.id]: event.target.value,
                        }))
                      }
                      maxLength={NOTE_MAX}
                      disabled={isPending}
                      placeholder="Optional note"
                      className="w-full border border-rule bg-transparent px-3 py-2 text-base outline-none focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60"
                    />
                    <div className="flex flex-wrap gap-4">
                      <button
                        type="submit"
                        disabled={isPending}
                        className="text-sm text-accent underline-offset-4 hover:underline disabled:opacity-60"
                      >
                        {isPending ? "Saving…" : "Save note"}
                      </button>
                      <button
                        type="button"
                        onClick={() => cancelEdit(highlight.id)}
                        disabled={isPending}
                        className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline disabled:opacity-60"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    {highlight.note ? (
                      <p className="mt-1 text-sm text-muted">{highlight.note}</p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap gap-4">
                      <button
                        type="button"
                        onClick={() => startEdit(highlight)}
                        disabled={isPending}
                        className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline disabled:opacity-60"
                      >
                        Edit note
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(highlight.id)}
                        disabled={isPending}
                        className="text-sm text-muted underline-offset-4 hover:text-accent hover:underline disabled:opacity-60"
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {error ? (
        <p className="text-sm text-accent" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
