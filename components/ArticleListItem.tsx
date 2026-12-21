import type { QueueArticle } from "@/types/database";
import { format } from "date-fns";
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

  return (
    <div className="py-4">
      <p className="text-slate-500">
        {format(new Date(article.created_at), "do MMM, yyyy")}
        {readingTime ? ` · ${readingTime}` : ""}
        {` · ${sourceLabel(article)}`}
      </p>
      <a
        className="text-lg font-bold break-words"
        target="_blank"
        rel="noreferrer"
        href={article.url}
      >
        {article.title}
      </a>
      <div className="flex flex-wrap gap-3 mt-4">
        <ArchiveArticleButton articleId={article.id} />
      </div>
    </div>
  );
};
