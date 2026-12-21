import { safeHttpUrl } from "@/lib/safe-http-url";
import type { QueueArticle } from "@/types/database";
import { format } from "date-fns";
import Link from "next/link";
import { ArchiveArticleButton } from "./ArchiveArticleButton";

type Props = {
  article: QueueArticle;
};

const sourceLabel = (article: QueueArticle) => {
  if (article.site_name) {
    return article.site_name;
  }

  try {
    return new URL(article.url).hostname.replace(/^www\./, "");
  } catch {
    return article.url;
  }
};

export const ArticleListItem = ({ article }: Props) => {
  const readingTime =
    article.reading_time_minutes === null
      ? null
      : `${article.reading_time_minutes} min`;

  const originalUrl = safeHttpUrl(article.url);

  return (
    <div className="py-4">
      <p className="text-slate-500">
        {format(new Date(article.created_at), "do MMM, yyyy")}
        {readingTime ? ` · ${readingTime}` : ""}
        {` · ${sourceLabel(article)}`}
        {originalUrl ? (
          <>
            {" · "}
            <a
              href={originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-2 hover:underline"
            >
              Original
            </a>
          </>
        ) : null}
      </p>
      <Link
        href={`/articles/${article.id}`}
        className="text-lg font-bold break-words hover:underline"
      >
        {article.title}
      </Link>
      <div className="flex flex-wrap gap-3 mt-4">
        <ArchiveArticleButton articleId={article.id} />
      </div>
    </div>
  );
};
