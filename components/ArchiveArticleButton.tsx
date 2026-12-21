"use client";

import { archiveArticle } from "@/app/actions";
import { CheckIcon } from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";

export const ArchiveArticleButton = ({
  articleId,
}: {
  articleId: string;
}) => {
  const router = useRouter();
  const handleArchiveClick = async (id: string) => {
    await archiveArticle(id);
    router.refresh();
  };
  return (
    <button
      onClick={() => handleArchiveClick(articleId)}
      className="flex flex-row items-center gap-1 text-teal-400"
    >
      <CheckIcon className="w-4 h-4" />
      Archive
    </button>
  );
};
