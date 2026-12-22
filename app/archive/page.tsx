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

const PAGE_SIZE = 1000;

type ArchiveArticleRow = Omit<ArchiveArticle, "highlights">;
type ArchiveHighlightRow = ArchiveHighlight & {
  article_id: string;
};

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
      <div className="mt-10 mb-16 flex w-full max-w-2xl flex-col justify-start px-4">
        <ArchiveSearch key={query} query={query} />
        {articles.length === 0 ? (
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
              No archived articles match “{query}”.
            </p>
            <Link
              href="/archive"
              className="self-start text-sm text-accent underline-offset-4 hover:underline"
            >
              Clear search
            </Link>
          </div>
        ) : (
          <div className="mt-8 border-t border-rule">
            {visible.map((article) => (
              <React.Fragment key={article.id}>
                <ArchiveEntry article={article} />
              </React.Fragment>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const getArchive = async (userId: string): Promise<ArchiveArticle[]> => {
  const supabase = await createClient();

  const [articles, highlights] = await Promise.all([
    fetchAllPages<ArchiveArticleRow>((from, to) =>
      supabase
        .from("articles")
        .select("id, url, title, site_name, notes, created_at, read_at")
        .eq("user_id", userId)
        .eq("status", "archived")
        .order("read_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAllPages<ArchiveHighlightRow>((from, to) =>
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
    highlights: highlightsByArticle.get(article.id) ?? [],
  }));
};

async function fetchAllPages<T>(
  loadPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await loadPage(offset, offset + PAGE_SIZE - 1);
    if (error) {
      throw new Error("Could not load your archive.");
    }

    const page = data ?? [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) {
      return rows;
    }
  }
}
