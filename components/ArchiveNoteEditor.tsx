"use client";

import { updateArticleNotes } from "@/app/actions";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useServerAction } from "./useServerAction";

const NOTES_MAX = 10_000;

export function ArchiveNoteEditor({
  articleId,
  notes,
}: {
  articleId: string;
  notes: string | null;
}) {
  const router = useRouter();
  const { isPending, error, setError, run } = useServerAction();
  const saved = notes ?? "";
  const [editing, setEditing] = useState(false);
  const [committed, setCommitted] = useState(saved);
  const [draft, setDraft] = useState(saved);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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
        setCommitted(next);
        setDraft(next);
        setEditing(false);
        router.refresh();
      },
    );
  };

  if (!editing) {
    return (
      <div className="mt-2 flex flex-col gap-2">
        {committed ? (
          <p className="whitespace-pre-wrap break-words text-sm leading-6">{committed}</p>
        ) : null}
        <button
          type="button"
          onClick={() => {
            setDraft(committed);
            setError(null);
            setEditing(true);
          }}
          className="self-start rounded-md py-1 text-sm text-slate-600 hover:bg-btn-background"
        >
          {committed ? "Edit note" : "Add note"}
        </button>
      </div>
    );
  }

  return (
    <form
      className="mt-2 flex flex-col gap-2"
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
        className="w-full resize-y rounded-md border bg-inherit px-3 py-2 text-base leading-relaxed"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-btn-background px-3 py-1.5 text-sm font-medium hover:bg-btn-background-hover disabled:opacity-60"
        >
          {isPending ? "Saving…" : "Save note"}
        </button>
        <button
          type="button"
          onClick={closeEditor}
          disabled={isPending}
          className="rounded-md px-3 py-1.5 text-sm hover:bg-btn-background disabled:opacity-60"
        >
          Cancel
        </button>
        {error ? (
          <p className="text-sm text-rose-600" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
