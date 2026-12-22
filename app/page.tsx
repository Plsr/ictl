import { AppNav } from "@/components/AppNav";
import { createClient } from "@/utils/supabase/server";
import { ArticleListItem } from "@/components/ArticleListItem";
import { SaveArticleForm } from "@/components/SaveArticleForm";
import { TagFilterBar } from "@/components/TagFilterBar";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import {
  articleTags,
  normalizeTagParam,
  queuePathWithTag,
  uniqueSortedTags,
} from "@/lib/tags";
import type { QueueArticle } from "@/types/database";
import Link from "next/link";
import React from "react";

const getQueue = async (
  userId: string,
  tag: string | null,
): Promise<QueueArticle[]> => {
  const supabase = await createClient();

  const data = await fetchAllPages<QueueArticle>(
    (from, to) => {
      let request = supabase
        .from("articles")
        .select(
          "id, url, title, site_name, reading_time_minutes, reading_progress, created_at, tags",
        )
        .eq("user_id", userId)
        .eq("status", "unread")
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to);

      if (tag) {
        request = request.contains("tags", [tag]);
      }

      return request;
    },
    "Could not load your queue.",
  );

  return data.map((article) => ({
    ...article,
    tags: articleTags(article.tags),
  }));
};

const getQueueTags = async (userId: string): Promise<string[]> => {
  const supabase = await createClient();
  const data = await fetchAllPages<{ tags: string[] | null }>(
    (from, to) =>
      supabase
        .from("articles")
        .select("tags")
        .eq("user_id", userId)
        .eq("status", "unread")
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to),
    "Could not load your queue.",
  );

  return uniqueSortedTags(data.map((row) => articleTags(row.tags)));
};

export default async function Index({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string | string[] }>;
}) {
  const tag = normalizeTagParam((await searchParams).tag);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="flex w-full flex-1 flex-col items-center">
        <AppNav />
        <div className="mt-10 mb-16 flex w-full max-w-2xl flex-col justify-start gap-y-8 px-4">
          <p className="font-serif text-lg text-muted">
            Sign in to save articles and see your queue.
          </p>
          <SaveFromBrowserLink className="text-sm text-muted" />
        </div>
      </div>
    );
  }

  const [articles, tags] = await Promise.all([
    getQueue(user.id, tag),
    getQueueTags(user.id),
  ]);

  return (
    <div className="flex w-full flex-1 flex-col items-center">
      <AppNav />
      <div className="mt-10 mb-16 flex w-full max-w-2xl flex-col justify-start px-4">
        <SaveArticleForm clearTagFilterOnSave={Boolean(tag)} />
        <SaveFromBrowserLink className="mt-3 text-sm text-muted" />
        <TagFilterBar
          tags={tags}
          activeTag={tag}
          allHref="/"
          hrefForTag={(value) => queuePathWithTag(value)}
        />
        {articles.length === 0 && !tag ? (
          <p className="mt-10 font-serif text-lg text-muted">
            Your queue is empty. Paste a link above to save your first article.
          </p>
        ) : articles.length === 0 ? (
          <div className="mt-10 flex flex-col gap-3">
            <p className="font-serif text-lg text-muted">
              No unread articles tagged #{tag}.
            </p>
            <Link
              href="/"
              className="self-start text-sm text-accent underline-offset-4 hover:underline"
            >
              Clear filter
            </Link>
          </div>
        ) : (
          <div className="mt-8 divide-y divide-rule">
            {articles.map((article) => (
              <React.Fragment key={article.id}>
                <ArticleListItem article={article} />
              </React.Fragment>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SaveFromBrowserLink({ className }: { className: string }) {
  return (
    <p className={className}>
      <Link
        href="/save"
        className="underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60"
      >
        Save from browser
      </Link>
    </p>
  );
}
