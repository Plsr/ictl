import { AppNav } from "@/components/AppNav";
import { ArchiveEntry } from "@/components/ArchiveEntry";
import { ArchiveSearch } from "@/components/ArchiveSearch";
import { TagFilterBar } from "@/components/TagFilterBar";
import {
  archivePathWithFilters,
  filterArchiveEntries,
  markdownExportPath,
  normalizeArchiveQuery,
} from "@/lib/archive-search";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { safeNextPath } from "@/lib/safe-next-path";
import {
  articleTags,
  normalizeTagParam,
  uniqueSortedTags,
} from "@/lib/tags";
import type { ArchiveArticle, ArchiveHighlight } from "@/types/database";
import { createClient } from "@/utils/supabase/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import React from "react";

type ArchiveArticleRow = Omit<ArchiveArticle, "highlights">;
type ArchiveHighlightRow = ArchiveHighlight & {
  article_id: string;
};

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; tag?: string | string[] }>;
}) {
  const params = await searchParams;
  const query = normalizeArchiveQuery(params.q);
  const tag = normalizeTagParam(params.tag);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const nextPath =
      safeNextPath(archivePathWithFilters(query, tag)) ?? "/archive";
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  const [articles, tags, archiveCount] = await Promise.all([
    getArchive(user.id, tag),
    getArchiveTags(user.id),
    getArchiveCount(user.id),
  ]);
  const visible = filterArchiveEntries(articles, query);
  const exportHref = markdownExportPath(query, tag);
  const clearHref = archivePathWithFilters("", null);

  return (
    <div className="flex w-full flex-1 flex-col items-center">
      <AppNav />
      <div className="mt-10 mb-16 flex w-full max-w-2xl flex-col justify-start px-4">
        <ArchiveSearch key={`${query}:${tag ?? ""}`} query={query} tag={tag} />
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
          <TagFilterBar
            tags={tags}
            activeTag={tag}
            allHref={archivePathWithFilters(query, null)}
            hrefForTag={(value) => archivePathWithFilters(query, value)}
            className=""
          />
          {archiveCount > 0 ? (
            <a
              href={exportHref}
              className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
            >
              Export .md
            </a>
          ) : null}
        </div>
        {archiveCount === 0 ? (
          <p className="mt-10 font-serif text-lg text-muted">
            Nothing archived yet. Finish an article in the{" "}
            <Link href="/" className="underline-offset-2 hover:underline">
              Queue
            </Link>{" "}
            to keep it here.
          </p>
        ) : visible.length === 0 ? (
          <div className="mt-10 flex flex-col gap-3">
            <p className="font-serif text-lg text-muted">
              {emptyArchiveMessage(query, tag)}
            </p>
            <Link
              href={query && !tag ? archivePathWithFilters("", tag) : clearHref}
              className="self-start text-sm text-accent underline-offset-4 hover:underline"
            >
              {query && !tag ? "Clear search" : "Clear filter"}
            </Link>
          </div>
        ) : (
          <div className="mt-8 divide-y divide-rule">
            {visible.map((article) => (
              <React.Fragment key={article.id}>
                <ArchiveEntry article={article} query={query} />
              </React.Fragment>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function emptyArchiveMessage(query: string, tag: string | null): string {
  if (query && tag) {
    return `No archived articles match “${query}” and #${tag}.`;
  }
  if (tag) {
    return `No archived articles tagged #${tag}.`;
  }
  return `No archived articles match “${query}”.`;
}

const getArchive = async (
  userId: string,
  tag: string | null,
): Promise<ArchiveArticle[]> => {
  const supabase = await createClient();

  const [articles, highlights] = await Promise.all([
    fetchAllPages<ArchiveArticleRow>(
      (from, to) => {
        let request = supabase
          .from("articles")
          .select("id, url, title, site_name, notes, created_at, read_at, tags")
          .eq("user_id", userId)
          .eq("status", "archived")
          .order("read_at", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(from, to);

        if (tag) {
          request = request.contains("tags", [tag]);
        }

        return request;
      },
      "Could not load your archive.",
    ),
    fetchAllPages<ArchiveHighlightRow>(
      (from, to) =>
        supabase
          .from("highlights")
          .select(
            "id, article_id, quote, note, start_offset, end_offset, created_at, articles!inner(status)",
          )
          .eq("user_id", userId)
          .eq("articles.status", "archived")
          .order("start_offset", { ascending: true })
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      "Could not load your archive.",
    ),
  ]);

  const highlightsByArticle = new Map<string, ArchiveHighlight[]>();
  for (const highlight of highlights) {
    const current = highlightsByArticle.get(highlight.article_id) ?? [];
    current.push({
      id: highlight.id,
      quote: highlight.quote,
      note: highlight.note,
    });
    highlightsByArticle.set(highlight.article_id, current);
  }

  return articles.map((article) => ({
    ...article,
    tags: articleTags(article.tags),
    highlights: highlightsByArticle.get(article.id) ?? [],
  }));
};

const getArchiveTags = async (userId: string): Promise<string[]> => {
  const supabase = await createClient();
  const data = await fetchAllPages<{ tags: string[] | null }>(
    (from, to) =>
      supabase
        .from("articles")
        .select("tags")
        .eq("user_id", userId)
        .eq("status", "archived")
        .order("id", { ascending: true })
        .range(from, to),
    "Could not load your archive.",
  );

  return uniqueSortedTags(data.map((row) => articleTags(row.tags)));
};

const getArchiveCount = async (userId: string): Promise<number> => {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("articles")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "archived");

  if (error) {
    throw new Error("Could not load your archive.");
  }

  return count ?? 0;
};
