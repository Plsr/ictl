"use client";

import { updateArticleNotes } from "@/app/actions";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useServerAction } from "./useServerAction";

const NOTES_MAX = 10_000;

export function ArchiveNoteEditor({
  articleId,
  notes,
  beside,
  below,
}: {
  articleId: string;
  notes: string | null;
  beside?: ReactNode;
  below?: ReactNode;
}) {
  const router = useRouter();
  const { isPending, error, setError, run } = useServerAction();
  const saved = notes ?? "";
  const [editing, setEditing] = useState(false);
  const [committed, setCommitted] = useState(saved);
  const [draft, setDraft] = useState(saved);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const syncedNotes = useRef(saved);

  useEffect(() => {
    if (editing || saved === syncedNotes.current) {
      return;
    }
    syncedNotes.current = saved;
    setCommitted(saved);
    setDraft(saved);
  }, [editing, saved]);

  useEffect(() => {
    if (!editing) {
      return;
    }
    const textarea = textareaRef.current;
    if (!textarea) {
      return;
    }
    textarea.focus();
    const end = textarea.value.length;
    textarea.setSelectionRange(end, end);
  }, [editing]);

  const closeEditor = () => {
    setEditing(false);
    setDraft(committed);
    setError(null);
  };

  const save = () => {
    run(
      () => updateArticleNotes({ articleId, notes: draft }),
      () => {
        const next = draft.trim();
        syncedNotes.current = next;
        setCommitted(next);
        setDraft(next);
        setEditing(false);
        router.refresh();
      },
    );
  };

  if (!editing) {
    return (
      <div className="mt-3 flex flex-col gap-2">
        {committed ? (
          <p className="font-serif text-[0.98rem] leading-7 whitespace-pre-wrap break-words">
            {committed}
          </p>
        ) : null}
        <div className="flex flex-wrap items-baseline gap-4">
          <button
            type="button"
            onClick={() => {
              setDraft(committed);
              setError(null);
              setEditing(true);
            }}
            className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
          >
            {committed ? "Edit note" : "Add note"}
          </button>
          {beside}
        </div>
        {below}
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-col gap-2">
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <label className="sr-only" htmlFor={`archive-note-${articleId}`}>
          Article note
        </label>
        <textarea
          ref={textareaRef}
          id={`archive-note-${articleId}`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={NOTES_MAX}
          rows={3}
          placeholder="What do you want to remember?"
          disabled={isPending}
          className="w-full resize-y border border-rule bg-transparent px-3 py-2 font-serif text-base leading-relaxed outline-none focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60"
        />
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={isPending}
            className="text-sm text-accent underline-offset-4 hover:underline disabled:opacity-60"
          >
            {isPending ? "Saving…" : "Save note"}
          </button>
          <button
            type="button"
            onClick={closeEditor}
            disabled={isPending}
            className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline disabled:opacity-60"
          >
            Cancel
          </button>
          {beside}
          {error ? (
            <p className="text-sm text-accent" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </form>
      {below}
    </div>
  );
}
