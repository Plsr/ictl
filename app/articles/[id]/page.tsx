import { ArticleBody } from "@/components/ArticleBody";
import { ArticleNotes } from "@/components/ArticleNotes";
import AuthButton from "@/components/AuthButton";
import { CopyMarkdownButton } from "@/components/CopyMarkdownButton";
import { HighlightsList } from "@/components/HighlightsList";
import { NavLinks } from "@/components/NavLinks";
import { ReaderActions } from "@/components/ReaderActions";
import { ReaderRail } from "@/components/ReaderRail";
import { ReadingProgress } from "@/components/ReadingProgress";
import { TagEditor } from "@/components/TagEditor";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Wordmark } from "@/components/Wordmark";
import { hostnameWithoutWww, sanitizeArticleHtml } from "@/lib/extract-article";
import { formatArticleMarkdown } from "@/lib/markdown-export";
import { safeHttpUrl } from "@/lib/safe-http-url";
import { safeNextPath } from "@/lib/safe-next-path";
import { articleTags } from "@/lib/tags";
import type { ArticleStatus, ReaderHighlight } from "@/types/database";
import { createClient } from "@/utils/supabase/server";
import { format } from "date-fns";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const idIsUuid = z.uuid().safeParse(id).success;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const nextPath = safeNextPath(`/articles/${encodeURIComponent(id)}`) ?? "/";
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  if (!idIsUuid) {
    notFound();
  }

  const [articleResult, highlightsResult] = await Promise.all([
    supabase
      .from("articles")
      .select(
        "id, url, title, author, site_name, content_html, reading_time_minutes, reading_progress, status, notes, tags, created_at, read_at",
      )
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("highlights")
      .select("id, quote, note, start_offset, end_offset, prefix, suffix, created_at")
      .eq("article_id", id)
      .eq("user_id", user.id)
      .order("start_offset", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  if (articleResult.error || highlightsResult.error) {
    throw new Error("Could not load that article.");
  }

  const article = articleResult.data;
  if (!article) {
    notFound();
  }

  const highlights: ReaderHighlight[] = highlightsResult.data ?? [];
  const readableHtml = readableArticleHtml(article.content_html);
  const originalUrl = safeHttpUrl(article.url);
  const status: ArticleStatus = article.status === "archived" ? "archived" : "unread";
  const author = article.author?.trim() || null;
  const tags = articleTags(article.tags);
  const markdown = formatArticleMarkdown(
    {
      title: article.title,
      url: article.url,
      author: article.author,
      site_name: article.site_name,
      notes: article.notes,
      tags,
      created_at: article.created_at,
      read_at: article.read_at,
    },
    [...(highlightsResult.data ?? [])]
      .sort((left, right) => {
        const byTime = left.created_at.localeCompare(right.created_at);
        return byTime !== 0 ? byTime : left.start_offset - right.start_offset;
      })
      .map((highlight) => ({
        quote: highlight.quote,
        note: highlight.note,
      })),
  );

  return (
    <div className="w-full flex-1">
      <div className="sticky top-0 z-30 border-b border-rule bg-background/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="flex shrink-0 items-center gap-5">
            <Wordmark />
            <NavLinks />
          </div>
          <div className="flex min-w-0 items-center gap-1">
            <ThemeToggle />
            <AuthButton />
          </div>
        </div>
      </div>

      <div className="reader-main mx-auto w-full max-w-[65ch] px-4 pt-8 pb-24 xl:max-w-6xl">
        <div className="grid w-full grid-cols-1 gap-10 xl:grid-cols-[13rem_minmax(0,65ch)] xl:items-start xl:justify-center xl:gap-10">
          <ReaderRail>
            <header className="min-w-0 xl:border-t xl:border-rule xl:pt-4">
              <p className="mb-2 hidden text-[11px] tracking-[0.08em] uppercase text-muted xl:block">
                {status === "archived" ? "Archive" : "Queue"}
              </p>
              <h1 className="font-serif text-3xl leading-tight font-medium tracking-tight text-balance break-words sm:text-4xl xl:text-lg xl:leading-snug">
                {article.title}
              </h1>
              <p className="mt-3 text-[11px] leading-5 tracking-[0.08em] uppercase break-words text-muted xl:mt-3">
                {metaLine({
                  author,
                  site: siteLabel(article.site_name, article.url),
                  readingTime: readingTimeLabel(article.reading_time_minutes),
                  saved: `Saved ${format(new Date(article.created_at), "d MMM yyyy")}`,
                  archived: status === "archived",
                })}
              </p>
              {originalUrl ? (
                <div className="mt-3 flex flex-col items-start gap-1 border-t border-rule pt-3 xl:mt-3">
                  <a
                    href={originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center text-sm text-muted underline-offset-4 hover:text-foreground hover:underline xl:min-h-0"
                  >
                    Original
                  </a>
                  <a
                    href={originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block max-w-full text-sm break-words text-muted underline-offset-2 hover:underline xl:hidden"
                  >
                    {withWrapOpportunities(originalUrl)}
                  </a>
                  <a
                    href={originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hidden max-w-full text-xs leading-5 break-words text-muted underline-offset-2 hover:underline xl:block"
                  >
                    {withWrapOpportunities(hostnameWithoutWww(originalUrl))}
                  </a>
                </div>
              ) : null}
              <div className="mt-3 border-t border-rule pt-3">
                <ReaderActions articleId={article.id} status={status} />
              </div>
            </header>
          </ReaderRail>

          <div className="flex w-full max-w-[65ch] flex-col">
            <ReadingProgress
              key={article.id}
              articleId={article.id}
              initialProgress={article.reading_progress}
            />
            {readableHtml ? (
              <ArticleBody articleId={article.id} html={readableHtml} highlights={highlights} />
            ) : (
              <Fallback originalUrl={originalUrl} />
            )}

            <section aria-labelledby="notes-heading" className="mt-14 border-t border-rule pt-8">
              <h2 id="notes-heading" className="font-serif text-xl font-medium tracking-tight">
                Notes & Summary
              </h2>
              <p className="mt-1 mb-4 text-sm text-muted">
                A short takeaway you can find later.
              </p>
              <ArticleNotes
                key={`${article.id}:${article.notes ?? ""}`}
                articleId={article.id}
                notes={article.notes}
              />
            </section>

            <section aria-labelledby="tags-heading" className="mt-10">
              <h2 id="tags-heading" className="font-serif text-xl font-medium tracking-tight">
                Tags
              </h2>
              <p className="mt-1 mb-4 text-sm text-muted">
                Quiet labels for finding this later.
              </p>
              <TagEditor
                key={`${article.id}:${tags.join(",")}`}
                articleId={article.id}
                tags={tags}
                destination={status === "archived" ? "archive" : "queue"}
              />
            </section>

            <section aria-labelledby="highlights-heading" className="mt-10">
              <h2 id="highlights-heading" className="mb-4 font-serif text-xl font-medium tracking-tight">
                Highlights
              </h2>
              <HighlightsList
                key={article.id}
                highlights={highlights}
                canHighlight={readableHtml !== null}
              />
            </section>

            <p className="mt-10 flex flex-wrap items-baseline gap-x-5 gap-y-2 border-t border-rule pt-4">
              <a
                href={`/api/articles/${article.id}/export`}
                className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
              >
                Export .md
              </a>
              <CopyMarkdownButton markdown={markdown} />
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Fallback({ originalUrl }: { originalUrl: string | null }) {
  return (
    <div className="border border-rule px-5 py-6">
      <p className="font-serif text-lg leading-relaxed">
        A readable version of this page could not be extracted.
      </p>
      <p className="mt-2 text-sm leading-6 text-muted">
        Notes, archive, and delete still work. The original article is one click away.
      </p>
      {originalUrl ? (
        <a
          href={originalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex min-h-11 items-center text-sm text-accent underline-offset-4 hover:underline"
        >
          Open original article
        </a>
      ) : (
        <p className="mt-5 text-sm text-muted">The original link is unavailable.</p>
      )}
    </div>
  );
}

function readableArticleHtml(contentHtml: string | null): string | null {
  if (!contentHtml) {
    return null;
  }
  const sanitized = sanitizeArticleHtml(contentHtml);
  return sanitized.length > 0 ? sanitized : null;
}

function withWrapOpportunities(value: string) {
  return value.split(/([./?&=_-])/).map((part, index) => (
    <span key={`${index}-${part}`}>
      {part}
      {/[./?&=_-]/.test(part) ? <wbr /> : null}
    </span>
  ));
}

function siteLabel(siteName: string | null, url: string): string {
  const trimmed = siteName?.trim();
  if (trimmed) {
    return trimmed;
  }
  const safe = safeHttpUrl(url);
  return safe ? hostnameWithoutWww(safe) : url;
}

function readingTimeLabel(minutes: number | null): string | null {
  if (minutes === null || minutes < 1) {
    return null;
  }
  return minutes === 1 ? "1 min read" : `${minutes} min read`;
}

function metaLine({
  author,
  site,
  readingTime,
  saved,
  archived,
}: {
  author: string | null;
  site: string;
  readingTime: string | null;
  saved: string;
  archived: boolean;
}): string {
  return [author, site, readingTime, saved, archived ? "Archived" : null]
    .filter((part): part is string => Boolean(part))
    .join(" · ");
}
