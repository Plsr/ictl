import AuthButton from "../components/AuthButton";
import { createClient } from "@/utils/supabase/server";
import { ArticleListItem } from "@/components/ArticleListItem";
import type { QueueArticle } from "@/types/database";
import React from "react";

const getQueue = async (): Promise<QueueArticle[]> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("articles")
    .select("id, url, title, site_name, reading_time_minutes, created_at")
    .eq("user_id", user.id)
    .eq("status", "unread")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
};

export default async function Index() {
  const articles = await getQueue();

  return (
    <div className="flex-1 w-full flex flex-col items-center">
      <nav className="w-full flex justify-center border-b border-b-foreground/10 min-h-16">
        <div className="w-full max-w-3xl flex justify-between items-center gap-4 px-4 py-3 text-sm">
          <span className="font-semibold tracking-tight shrink-0">ictl</span>
          <div className="min-w-0">
            <AuthButton />
          </div>
        </div>
      </nav>
      <div className="mt-6 mb-12 flex flex-col gap-y-8 justify-start w-full max-w-3xl px-4">
        {articles.length === 0 ? (
          <p className="text-slate-500">
            Your queue is empty. Saved articles will show up here.
          </p>
        ) : (
          articles.map((article) => (
            <React.Fragment key={article.id}>
              <ArticleListItem article={article} />
              <hr />
            </React.Fragment>
          ))
        )}
      </div>
    </div>
  );
}
