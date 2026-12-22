import { fetchAllPages } from "@/lib/fetch-all-pages";
import { parseArticleId } from "@/lib/progress-request";
import {
  formatArticleMarkdown,
  slugifyFilename,
} from "@/lib/markdown-export";
import { markdownAttachmentResponse } from "@/lib/markdown-response";
import { articleTags } from "@/lib/tags";
import { createClient } from "@/utils/supabase/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const articleId = parseArticleId(id);
  if (!articleId) {
    return Response.json({ error: "Invalid article id" }, { status: 400 });
  }

  const articleResult = await supabase
    .from("articles")
    .select(
      "id, url, title, author, site_name, notes, tags, created_at, read_at",
    )
    .eq("id", articleId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (articleResult.error) {
    return Response.json({ error: "Could not export that article" }, { status: 500 });
  }

  const article = articleResult.data;
  if (!article) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  let highlights: { quote: string; note: string | null }[];
  try {
    highlights = await fetchAllPages<{
      quote: string;
      note: string | null;
    }>(
      (from, to) =>
        supabase
          .from("highlights")
          .select("quote, note, created_at, id")
          .eq("article_id", articleId)
          .eq("user_id", user.id)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      "Could not export that article",
    );
  } catch {
    return Response.json({ error: "Could not export that article" }, { status: 500 });
  }

  const markdown = formatArticleMarkdown(
    {
      title: article.title,
      url: article.url,
      author: article.author,
      site_name: article.site_name,
      notes: article.notes,
      tags: articleTags(article.tags),
      created_at: article.created_at,
      read_at: article.read_at,
    },
    highlights.map((highlight) => ({
      quote: highlight.quote,
      note: highlight.note,
    })),
  );

  return markdownAttachmentResponse(
    markdown,
    `${slugifyFilename(article.title)}.md`,
  );
}
