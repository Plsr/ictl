"use client";

import { toggleArticleStatus, deleteArticle } from "@/app/actions";
import type { ArticleStatus } from "@/types/database";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useServerAction } from "./useServerAction";

export function ReaderActions({
  articleId,
  status,
}: {
  articleId: string;
  status: ArticleStatus;
}) {
  const router = useRouter();
  const { isPending, error, run } = useServerAction();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const nextStatus: ArticleStatus = status === "archived" ? "unread" : "archived";

  const changeStatus = () => {
    run(
      () => toggleArticleStatus({ articleId, status: nextStatus }),
      () => {
        router.refresh();
      },
    );
  };

  const removeArticle = () => {
    run(
      () => deleteArticle({ articleId }),
      () => {
        router.push("/");
      },
    );
  };

  return (
    <div className="flex flex-col items-stretch gap-1">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 xl:flex-col xl:items-start">
        <button
          type="button"
          onClick={changeStatus}
          disabled={isPending || confirmingDelete}
          className="min-h-11 text-left text-sm text-accent underline-offset-4 hover:underline disabled:opacity-60 xl:min-h-0"
        >
          {isPending && !confirmingDelete
            ? "Saving…"
            : nextStatus === "archived"
              ? "Archive"
              : "Move to Unread"}
        </button>
        {confirmingDelete ? (
          <>
            <span className="flex min-h-11 items-center text-sm text-muted xl:min-h-0 xl:text-xs">
              Delete this article?
            </span>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              disabled={isPending}
              className="min-h-11 text-left text-sm text-muted underline-offset-4 hover:text-foreground hover:underline disabled:opacity-60 xl:min-h-0"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={removeArticle}
              disabled={isPending}
              className="min-h-11 text-left text-sm text-accent underline-offset-4 hover:underline disabled:opacity-60 xl:min-h-0"
            >
              {isPending ? "Deleting…" : "Delete"}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            disabled={isPending}
            className="min-h-11 text-left text-sm text-muted underline-offset-4 hover:text-accent hover:underline disabled:opacity-60 xl:min-h-0"
          >
            Delete
          </button>
        )}
      </div>
      {error ? (
        <p className="text-sm text-accent" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
