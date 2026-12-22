import { AppNav } from "@/components/AppNav";
import { createClient } from "@/utils/supabase/server";
import { ArticleListItem } from "@/components/ArticleListItem";
import { SaveArticleForm } from "@/components/SaveArticleForm";
import type { QueueArticle } from "@/types/database";
import Link from "next/link";
import React from "react";

const getQueue = async (userId: string): Promise<QueueArticle[]> => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("articles")
    .select("id, url, title, site_name, reading_time_minutes, reading_progress, created_at")
    .eq("user_id", userId)
    .eq("status", "unread")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
};

export default async function Index() {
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
          <SaveFromBrowserLink />
        </div>
      </div>
    );
  }

  const articles = await getQueue(user.id);

  return (
    <div className="flex w-full flex-1 flex-col items-center">
      <AppNav />
      <div className="mt-10 mb-16 flex w-full max-w-2xl flex-col justify-start px-4">
        <SaveArticleForm />
        {articles.length === 0 ? (
          <p className="mt-10 font-serif text-lg text-muted">
            Your queue is empty. Paste a link above to save your first article.
          </p>
        ) : (
          <div className="mt-8 divide-y divide-rule">
            {articles.map((article) => (
              <React.Fragment key={article.id}>
                <ArticleListItem article={article} />
              </React.Fragment>
            ))}
          </div>
        )}
        <SaveFromBrowserLink />
      </div>
    </div>
  );
}

function SaveFromBrowserLink() {
  return (
    <p className="mt-16 text-sm text-muted">
      <Link
        href="/save"
        className="underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60"
      >
        Save from browser
      </Link>
    </p>
  );
}
