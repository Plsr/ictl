import { ArchiveActions } from "@/components/ArchiveActions";
import { ArchiveNoteEditor } from "@/components/ArchiveNoteEditor";
import { TagEditor } from "@/components/TagEditor";
import { TagLinks } from "@/components/TagLinks";
import { archivePathWithFilters } from "@/lib/archive-search";
import { hostnameWithoutWww } from "@/lib/extract-article";
import { safeHttpUrl } from "@/lib/safe-http-url";
import { articleTags } from "@/lib/tags";
import type { ArchiveArticle } from "@/types/database";
import { format } from "date-fns";
import Link from "next/link";

export function ArchiveEntry({
  article,
  query,
}: {
  article: ArchiveArticle;
  query: string;
}) {
  const originalUrl = safeHttpUrl(article.url);
  const site = siteLabel(article.site_name, article.url);
  const tags = articleTags(article.tags);
  const hrefForTag = (tag: string) => archivePathWithFilters(query, tag);
  const dateLabel = article.read_at
    ? `Read ${format(new Date(article.read_at), "d MMM yyyy")}`
    : `Saved ${format(new Date(article.created_at), "d MMM yyyy")}`;

  return (
    <article className="py-5">
      <Link
        href={`/articles/${article.id}`}
        className="font-serif text-[1.35rem] leading-snug font-medium break-words text-foreground underline-offset-4 hover:underline"
      >
        {article.title}
      </Link>
      <p className="mt-2 text-[11px] tracking-[0.08em] uppercase text-muted">
        {site} · {dateLabel}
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
            <TagLinks tags={tags} hrefForTag={hrefForTag} />
          </>
        ) : null}
      </p>
      <ArchiveNoteEditor
        key={`${article.id}:${article.notes ?? ""}`}
        articleId={article.id}
        notes={article.notes}
      />
      <TagEditor
        key={`${article.id}:${tags.join(",")}`}
        articleId={article.id}
        tags={tags}
        destination="archive"
        archiveQuery={query}
        compact
      />
      {article.highlights.length > 0 ? (
        <ul className="mt-4 flex flex-col gap-3">
          {article.highlights.map((highlight) => (
            <li key={highlight.id} className="border-l border-accent pl-3">
              <blockquote className="font-serif text-[0.98rem] leading-relaxed break-words whitespace-pre-wrap">
                {highlight.quote}
              </blockquote>
              {highlight.note ? (
                <p className="mt-1 text-sm break-words text-muted">{highlight.note}</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <ArchiveActions articleId={article.id} />
    </article>
  );
}

function siteLabel(siteName: string | null, url: string): string {
  const trimmed = siteName?.trim();
  if (trimmed) {
    return trimmed;
  }
  const safe = safeHttpUrl(url);
  return safe ? hostnameWithoutWww(safe) : url;
}
