import { formatProgressMeta } from "@/lib/reading-progress";
import { safeHttpUrl } from "@/lib/safe-http-url";
import { articleTags, queuePathWithTag } from "@/lib/tags";
import type { QueueArticle } from "@/types/database";
import { format } from "date-fns";
import Link from "next/link";
import { ArchiveArticleButton } from "./ArchiveArticleButton";
import { TagLinks } from "./TagLinks";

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
  const tags = articleTags(article.tags);
  const meta = [
    sourceLabel(article),
    readingTime,
    formatProgressMeta(article.reading_progress),
    format(new Date(article.created_at), "d MMM yyyy"),
  ]
    .filter((part): part is string => Boolean(part))
    .join(" · ");

  return (
    <article className="py-5">
      <Link
        href={`/articles/${article.id}`}
        className="font-serif text-[1.35rem] leading-snug font-medium break-words text-foreground underline-offset-4 hover:underline"
      >
        {article.title}
      </Link>
      <p className="mt-2 text-[11px] tracking-[0.08em] uppercase text-muted">
        {meta}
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
        {tags.length > 0 ? (
          <>
            {" · "}
            <TagLinks tags={tags} hrefForTag={(tag) => queuePathWithTag(tag)} />
          </>
        ) : null}
      </p>
      <div className="mt-3">
        <ArchiveArticleButton articleId={article.id} />
      </div>
    </article>
  );
};
