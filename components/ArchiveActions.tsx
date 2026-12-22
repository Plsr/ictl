"use client";

import { deleteArticle, toggleArticleStatus } from "@/app/actions";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useServerAction } from "./useServerAction";

export function ArchiveActions({ articleId }: { articleId: string }) {
  const router = useRouter();
  const { isPending, error, setError, run } = useServerAction();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const moveToQueue = () => {
    run(
      () => toggleArticleStatus({ articleId, status: "unread" }),
      () => {
        router.refresh();
      },
    );
  };

  const removeArticle = () => {
    run(
      () => deleteArticle({ articleId }),
      () => {
        router.refresh();
      },
    );
  };

  return (
    <div className="mt-3 flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={moveToQueue}
          disabled={isPending || confirmingDelete}
          className="text-sm text-accent underline-offset-4 hover:underline disabled:opacity-60"
        >
          {isPending && !confirmingDelete ? "Saving…" : "Move to Queue"}
        </button>
        {confirmingDelete ? (
          <>
            <span className="text-sm text-muted">Delete this article?</span>
            <button
              type="button"
              onClick={removeArticle}
              disabled={isPending}
              className="text-sm text-accent underline-offset-4 hover:underline disabled:opacity-60"
            >
              {isPending ? "Deleting…" : "Delete"}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmingDelete(false);
                setError(null);
              }}
              disabled={isPending}
              className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline disabled:opacity-60"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            disabled={isPending}
            className="text-sm text-muted underline-offset-4 hover:text-accent hover:underline disabled:opacity-60"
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
