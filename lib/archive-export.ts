import {
  filterArchiveEntries,
  normalizeArchiveQuery,
} from "@/lib/archive-search";
import type { MarkdownExportEntry } from "@/lib/markdown-export";
import { articleTags, normalizeTagParam } from "@/lib/tags";
import type { ArchiveHighlight } from "@/types/database";
import type { createClient } from "@/utils/supabase/server";

const PAGE_SIZE = 1000;

type ArchiveExportArticle = {
  id: string;
  url: string;
  title: string;
  author: string | null;
  site_name: string | null;
  notes: string | null;
  tags: string[] | null;
  created_at: string;
  read_at: string | null;
};

type ArchiveExportHighlight = ArchiveHighlight & {
  article_id: string;
  created_at: string;
  start_offset: number;
};

export async function loadArchiveMarkdownEntries(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  query: string | string[] | null | undefined,
  tagParam: string | string[] | null | undefined,
): Promise<MarkdownExportEntry[]> {
  const tag = normalizeTagParam(tagParam);
  const search = normalizeArchiveQuery(query);

  const articles = await fetchAllPages<ArchiveExportArticle>((from, to) => {
    let request = supabase
      .from("articles")
      .select(
        "id, url, title, author, site_name, notes, tags, created_at, read_at",
      )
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
  });

  const highlights = await fetchAllPages<ArchiveExportHighlight>((from, to) =>
    supabase
      .from("highlights")
      .select(
        "id, article_id, quote, note, start_offset, created_at, articles!inner(status)",
      )
      .eq("user_id", userId)
      .eq("articles.status", "archived")
      .order("created_at", { ascending: true })
      .order("start_offset", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to),
  );

  const highlightsByArticle = new Map<string, ArchiveExportHighlight[]>();
  for (const highlight of highlights) {
    const current = highlightsByArticle.get(highlight.article_id) ?? [];
    current.push(highlight);
    highlightsByArticle.set(highlight.article_id, current);
  }

  const entries = articles.map((article) => ({
    title: article.title,
    notes: article.notes,
    site_name: article.site_name,
    url: article.url,
    article: {
      title: article.title,
      url: article.url,
      author: article.author,
      site_name: article.site_name,
      notes: article.notes,
      tags: articleTags(article.tags),
      created_at: article.created_at,
      read_at: article.read_at,
    },
    highlights: (highlightsByArticle.get(article.id) ?? []).map((highlight) => ({
      quote: highlight.quote,
      note: highlight.note,
    })),
  }));

  return filterArchiveEntries(entries, search).map((entry) => ({
    article: entry.article,
    highlights: entry.highlights,
  }));
}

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
