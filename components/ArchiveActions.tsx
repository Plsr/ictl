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
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={moveToQueue}
          disabled={isPending || confirmingDelete}
          className="rounded-md py-1 text-sm text-teal-500 hover:bg-btn-background disabled:opacity-60"
        >
          {isPending && !confirmingDelete ? "Saving…" : "Move to Queue"}
        </button>
        {confirmingDelete ? (
          <>
            <span className="text-sm text-slate-500">Delete this article?</span>
            <button
              type="button"
              onClick={removeArticle}
              disabled={isPending}
              className="rounded-md py-1 text-sm text-rose-600 hover:bg-btn-background disabled:opacity-60"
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
              className="rounded-md py-1 text-sm hover:bg-btn-background disabled:opacity-60"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            disabled={isPending}
            className="rounded-md py-1 text-sm hover:bg-btn-background disabled:opacity-60"
          >
            Delete
          </button>
        )}
      </div>
      {error ? (
        <p className="text-sm text-rose-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
