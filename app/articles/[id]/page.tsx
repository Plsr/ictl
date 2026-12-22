import { ArticleBody } from "@/components/ArticleBody";
import { ArticleNotes } from "@/components/ArticleNotes";
import AuthButton from "@/components/AuthButton";
import { HighlightsList } from "@/components/HighlightsList";
import { NavLinks } from "@/components/NavLinks";
import { ReaderActions } from "@/components/ReaderActions";
import { hostnameWithoutWww, sanitizeArticleHtml } from "@/lib/extract-article";
import { safeHttpUrl } from "@/lib/safe-http-url";
import { safeNextPath } from "@/lib/safe-next-path";
import type { ArticleStatus, ReaderHighlight } from "@/types/database";
import { createClient } from "@/utils/supabase/server";
import { format } from "date-fns";
import Link from "next/link";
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
        "id, url, title, author, site_name, content_html, reading_time_minutes, status, notes, created_at",
      )
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("highlights")
      .select("id, quote, note, start_offset, end_offset, prefix, suffix")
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

  return (
    <div className="w-full flex-1 scroll-pt-20">
      <div className="sticky top-0 z-30 border-b border-foreground/10 bg-background/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <div className="flex shrink-0 items-center gap-3">
            <Link
              href="/"
              className="shrink-0 text-sm font-semibold tracking-tight"
            >
              ictl
            </Link>
            <NavLinks />
          </div>
          <div className="min-w-0">
            <AuthButton compact />
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[65ch] px-4 pt-8 pb-24 xl:max-w-6xl">
        <div className="grid w-full grid-cols-1 gap-10 xl:grid-cols-[minmax(16rem,22rem)_minmax(0,65ch)] xl:items-start xl:justify-center xl:gap-12">
          <header className="scroll-mt-20 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
            <h1 className="reader-serif text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl xl:text-3xl">
              {article.title}
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              {metaLine({
                author,
                site: siteLabel(article.site_name, article.url),
                readingTime: readingTimeLabel(article.reading_time_minutes),
                saved: `Saved ${format(new Date(article.created_at), "do MMM, yyyy")}`,
                archived: status === "archived",
              })}
            </p>
            {originalUrl ? (
              <div className="mt-3 flex flex-col items-start gap-1">
                <a
                  href={originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 scroll-mt-20 items-center rounded-md px-2 py-1.5 text-sm underline-offset-2 hover:bg-btn-background hover:underline"
                >
                  Original
                </a>
                <a
                  href={originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block max-w-full scroll-mt-20 px-2 text-sm break-all text-slate-500 underline-offset-2 hover:underline"
                >
                  {originalUrl}
                </a>
              </div>
            ) : null}
            <div className="mt-4">
              <ReaderActions articleId={article.id} status={status} />
            </div>
          </header>

          <div className="flex w-full max-w-[65ch] flex-col">
            {readableHtml ? (
              <ArticleBody articleId={article.id} html={readableHtml} highlights={highlights} />
            ) : (
              <Fallback originalUrl={originalUrl} />
            )}

            <section aria-labelledby="notes-heading" className="mt-14 border-t border-foreground/10 pt-8">
              <h2 id="notes-heading" className="text-lg font-semibold tracking-tight">
                Notes & Summary
              </h2>
              <p className="mt-1 mb-4 text-sm text-slate-500">
                A short takeaway you can find later.
              </p>
              <ArticleNotes
                key={`${article.id}:${article.notes ?? ""}`}
                articleId={article.id}
                notes={article.notes}
              />
            </section>

            <section aria-labelledby="highlights-heading" className="mt-10">
              <h2 id="highlights-heading" className="mb-4 text-lg font-semibold tracking-tight">
                Highlights
              </h2>
              <HighlightsList
                key={article.id}
                highlights={highlights}
                canHighlight={readableHtml !== null}
              />
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

function Fallback({ originalUrl }: { originalUrl: string | null }) {
  return (
    <div className="rounded-lg border border-foreground/15 bg-foreground/[0.03] px-5 py-6">
      <p className="text-lg leading-relaxed">
        A readable version of this page could not be extracted.
      </p>
      <p className="mt-2 text-sm leading-6 text-slate-500">
        Notes, archive, and delete still work. The original article is one click away.
      </p>
      {originalUrl ? (
        <a
          href={originalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex min-h-11 items-center rounded-md bg-btn-background px-4 py-2 text-sm font-medium hover:bg-btn-background-hover"
        >
          Open original article
        </a>
      ) : (
        <p className="mt-5 text-sm text-slate-500">The original link is unavailable.</p>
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
