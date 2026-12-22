"use client";

import { updateArticleNotes } from "@/app/actions";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useServerAction } from "./useServerAction";

const NOTES_MAX = 10_000;

export function ArticleNotes({
  articleId,
  notes,
}: {
  articleId: string;
  notes: string | null;
}) {
  const router = useRouter();
  const { isPending, error, run } = useServerAction();
  const [draft, setDraft] = useState(notes ?? "");
  const unchanged = draft.trim() === (notes ?? "").trim();

  const save = () => {
    if (unchanged) {
      return;
    }
    run(
      () => updateArticleNotes({ articleId, notes: draft }),
      () => {
        router.refresh();
      },
    );
  };

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <label className="sr-only" htmlFor="article-notes">
        Notes and summary
      </label>
      <textarea
        id="article-notes"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        maxLength={NOTES_MAX}
        rows={5}
        placeholder="What do you want to remember?"
        disabled={isPending}
        className="w-full resize-y rounded-md border bg-inherit px-3 py-2 text-base leading-relaxed"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isPending || unchanged}
          className="rounded-md bg-surface px-3 py-1.5 text-sm font-medium text-foreground hover:bg-btn-background-hover disabled:bg-surface disabled:text-muted"
        >
          {isPending ? "Saving…" : "Save notes"}
        </button>
        {error ? (
          <p className="text-sm text-accent" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
