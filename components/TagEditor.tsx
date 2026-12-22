"use client";

import { updateArticleTags } from "@/app/actions";
import { archivePathWithFilters } from "@/lib/archive-search";
import {
  TAGS_MAX_COUNT,
  parseTagDraft,
  queuePathWithTag,
} from "@/lib/tags";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useServerAction } from "./useServerAction";

export function TagEditor({
  articleId,
  tags,
  destination,
  archiveQuery = "",
  compact = false,
  onPendingChange,
}: {
  articleId: string;
  tags: string[];
  destination: "queue" | "archive";
  archiveQuery?: string;
  compact?: boolean;
  onPendingChange?: (pending: boolean) => void;
}) {
  const hrefForTag = (tag: string) =>
    destination === "archive"
      ? archivePathWithFilters(archiveQuery, tag)
      : queuePathWithTag(tag);
  const router = useRouter();
  const { isPending, error, setError, run } = useServerAction();

  useEffect(() => {
    onPendingChange?.(isPending);
    return () => onPendingChange?.(false);
  }, [isPending, onPendingChange]);

  const [draft, setDraft] = useState("");
  const [currentTags, setCurrentTags] = useState(tags);
  const tagsKey = tags.join("\0");
  const syncedTagsKey = useRef(tagsKey);

  useEffect(() => {
    if (tagsKey === syncedTagsKey.current) {
      return;
    }
    syncedTagsKey.current = tagsKey;
    setCurrentTags(tags);
  }, [tags, tagsKey]);

  const save = (next: string[]) => {
    run(
      () => updateArticleTags({ articleId, tags: next }),
      () => {
        setCurrentTags(next);
        setDraft("");
        router.refresh();
      },
    );
  };

  const addFromDraft = (raw = draft) => {
    const incoming = parseTagDraft(raw);

    if (incoming.length === 0) {
      if (raw.trim().length > 0) {
        setError("Use letters, numbers, hyphens, or underscores.");
      }
      return;
    }

    const next = parseTagDraft([...currentTags, ...incoming].join(","));
    if (next.length > TAGS_MAX_COUNT) {
      setError("Use at most 20 tags.");
      return;
    }

    save(next);
  };

  const remove = (tag: string) => {
    save(currentTags.filter((current) => current !== tag));
  };

  return (
    <div className={compact ? "mt-3 flex flex-col gap-2" : "flex flex-col gap-3"}>
      {currentTags.length > 0 ? (
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
          {currentTags.map((tag) => (
            <span key={tag} className="inline-flex items-baseline gap-1">
              <Link
                href={hrefForTag(tag)}
                className="text-muted underline-offset-4 hover:text-accent hover:underline"
              >
                #{tag}
              </Link>
              <button
                type="button"
                onClick={() => remove(tag)}
                disabled={isPending}
                aria-label={`Remove tag ${tag}`}
                className="text-muted hover:text-accent disabled:opacity-60"
              >
                ×
              </button>
            </span>
          ))}
        </p>
      ) : compact ? null : (
        <p className="text-sm text-muted">No tags yet.</p>
      )}

      <form
        className="flex flex-wrap items-baseline gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          addFromDraft();
        }}
      >
        <label className="sr-only" htmlFor={`article-tags-${articleId}`}>
          Add a tag
        </label>
        <input
          id={`article-tags-${articleId}`}
          value={draft}
          onChange={(event) => {
            const value = event.target.value;
            if (value.includes(",")) {
              setDraft(value);
              addFromDraft(value);
              return;
            }
            setDraft(value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              addFromDraft();
            }
          }}
          disabled={isPending}
          placeholder={compact ? "Add tags" : "Add a tag"}
          autoComplete="off"
          className="min-w-[8rem] flex-1 border-0 border-b border-rule bg-transparent px-0 py-1 text-sm text-foreground outline-none placeholder:text-muted/80 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60"
        />
        <button
          type="submit"
          disabled={isPending || draft.trim().length === 0}
          className="text-sm text-accent underline-offset-4 hover:underline disabled:text-muted disabled:no-underline"
        >
          {isPending ? "Saving…" : "Add"}
        </button>
      </form>
      {error ? (
        <p className="text-sm text-accent" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
