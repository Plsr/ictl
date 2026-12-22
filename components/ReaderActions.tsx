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
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={changeStatus}
          disabled={isPending || confirmingDelete}
          className="min-h-11 scroll-mt-20 rounded-md px-2 py-1.5 text-teal-500 hover:bg-btn-background disabled:opacity-60"
        >
          {isPending && !confirmingDelete
            ? "Saving…"
            : nextStatus === "archived"
              ? "Archive"
              : "Move to Unread"}
        </button>
        {confirmingDelete ? (
          <>
            <span className="px-1 text-slate-500">Delete this article?</span>
            <button
              type="button"
              onClick={removeArticle}
              disabled={isPending}
              className="min-h-11 scroll-mt-20 rounded-md px-2 py-1.5 text-rose-600 hover:bg-btn-background disabled:opacity-60"
            >
              {isPending ? "Deleting…" : "Delete"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              disabled={isPending}
              className="min-h-11 scroll-mt-20 rounded-md px-2 py-1.5 hover:bg-btn-background disabled:opacity-60"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            disabled={isPending}
            className="min-h-11 scroll-mt-20 rounded-md px-2 py-1.5 hover:bg-btn-background disabled:opacity-60"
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
