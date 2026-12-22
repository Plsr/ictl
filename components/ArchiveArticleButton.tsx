"use client";

import { archiveArticle } from "@/app/actions";
import { useRouter } from "next/navigation";
import { useState } from "react";

export const ArchiveArticleButton = ({
  articleId,
}: {
  articleId: string;
}) => {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleArchiveClick = async (id: string) => {
    if (isPending) {
      return;
    }

    setIsPending(true);
    setError(null);
    try {
      const result = await archiveArticle(id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={isPending}
        onClick={() => handleArchiveClick(articleId)}
        className="self-start text-sm text-accent underline-offset-4 hover:underline disabled:opacity-60"
      >
        {isPending ? "Archiving…" : "Archive"}
      </button>
      {error ? (
        <p className="text-sm text-accent" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
};
