import { AppNav } from "@/components/AppNav";
import { ArchiveEntry } from "@/components/ArchiveEntry";
import { ArchiveSearch } from "@/components/ArchiveSearch";
import {
  archivePathWithQuery,
  filterArchiveEntries,
  normalizeArchiveQuery,
} from "@/lib/archive-search";
import { safeNextPath } from "@/lib/safe-next-path";
import type { ArchiveArticle, ArchiveHighlight } from "@/types/database";
import { createClient } from "@/utils/supabase/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import React from "react";

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const query = normalizeArchiveQuery((await searchParams).q);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const nextPath = safeNextPath(archivePathWithQuery(query)) ?? "/archive";
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  const articles = await getArchive(user.id);
  const visible = filterArchiveEntries(articles, query);

  return (
    <div className="flex w-full flex-1 flex-col items-center">
      <AppNav />
      <div className="mt-6 mb-12 flex w-full max-w-3xl flex-col justify-start gap-y-6 px-4">
        <ArchiveSearch key={query} query={query} />
        {articles.length === 0 ? (
          <p className="text-slate-500">
            Nothing archived yet. Finish an article in the{" "}
            <Link href="/" className="underline-offset-2 hover:underline">
              Queue
            </Link>{" "}
            to keep it here.
          </p>
        ) : visible.length === 0 ? (
          <div className="flex flex-col gap-3">
            <p className="text-slate-500">
              No archived articles match “{query}”.
            </p>
            <Link
              href="/archive"
              className="self-start rounded-md bg-btn-background px-3 py-1.5 text-sm font-medium hover:bg-btn-background-hover"
            >
              Clear search
            </Link>
          </div>
        ) : (
          visible.map((article) => (
            <React.Fragment key={article.id}>
              <ArchiveEntry article={article} />
              <hr />
            </React.Fragment>
          ))
        )}
      </div>
    </div>
  );
}

const getArchive = async (userId: string): Promise<ArchiveArticle[]> => {
  const supabase = await createClient();

  const [articlesResult, highlightsResult] = await Promise.all([
    supabase
      .from("articles")
      .select("id, url, title, site_name, notes, created_at, read_at")
      .eq("user_id", userId)
      .eq("status", "archived")
      .order("read_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("highlights")
      .select("id, article_id, quote, note, start_offset, created_at")
      .eq("user_id", userId)
      .order("start_offset", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  if (articlesResult.error || highlightsResult.error) {
    throw new Error("Could not load your archive.");
  }

  const highlightsByArticle = new Map<string, ArchiveHighlight[]>();
  for (const highlight of highlightsResult.data ?? []) {
    const current = highlightsByArticle.get(highlight.article_id) ?? [];
    current.push({
      id: highlight.id,
      quote: highlight.quote,
      note: highlight.note,
    });
    highlightsByArticle.set(highlight.article_id, current);
  }

  return (articlesResult.data ?? []).map((article) => ({
    ...article,
    highlights: highlightsByArticle.get(article.id) ?? [],
  }));
};
