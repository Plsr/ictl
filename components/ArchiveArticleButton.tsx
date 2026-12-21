"use client";

import { archiveArticle } from "@/app/actions";
import { CheckIcon } from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";
import { useState } from "react";

export const ArchiveArticleButton = ({
  articleId,
}: {
  articleId: string;
}) => {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const handleArchiveClick = async (id: string) => {
    setError(null);
    const result = await archiveArticle(id);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-1">
      <button
        onClick={() => handleArchiveClick(articleId)}
        className="flex flex-row items-center gap-1 text-teal-400"
      >
        <CheckIcon className="w-4 h-4" />
        Archive
      </button>
      {error ? (
        <p className="text-sm text-rose-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
};
