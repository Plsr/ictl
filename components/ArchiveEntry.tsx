import { ArchiveActions } from "@/components/ArchiveActions";
import { ArchiveNoteEditor } from "@/components/ArchiveNoteEditor";
import { hostnameWithoutWww } from "@/lib/extract-article";
import { safeHttpUrl } from "@/lib/safe-http-url";
import type { ArchiveArticle } from "@/types/database";
import { format } from "date-fns";
import Link from "next/link";

export function ArchiveEntry({ article }: { article: ArchiveArticle }) {
  const originalUrl = safeHttpUrl(article.url);
  const site = siteLabel(article.site_name, article.url);
  const dateLabel = article.read_at
    ? `Read ${format(new Date(article.read_at), "d MMM yyyy")}`
    : `Saved ${format(new Date(article.created_at), "d MMM yyyy")}`;

  return (
    <article className="border-b border-rule py-5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Link
          href={`/articles/${article.id}`}
          className="font-serif text-[1.35rem] leading-snug font-medium break-words text-foreground underline-offset-4 hover:underline"
        >
          {article.title}
        </Link>
        {originalUrl ? (
          <a
            href={originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] tracking-[0.08em] uppercase text-muted underline-offset-2 hover:underline"
          >
            Original
          </a>
        ) : null}
      </div>
      <p className="mt-2 text-[11px] tracking-[0.08em] uppercase text-muted">
        {site} · {dateLabel}
      </p>
      <ArchiveNoteEditor
        key={`${article.id}:${article.notes ?? ""}`}
        articleId={article.id}
        notes={article.notes}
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
