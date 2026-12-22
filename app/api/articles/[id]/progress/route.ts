import {
  parseArticleId,
  parseProgressJson,
} from "@/lib/progress-request";
import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";

export async function POST(
  request: Request,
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

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const progress = parseProgressJson(rawBody);
  if (progress === null) {
    return Response.json({ error: "Invalid progress" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("articles")
    .update({
      reading_progress: progress,
      last_read_at: new Date().toISOString(),
    })
    .eq("id", articleId)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return Response.json({ error: "Could not save progress" }, { status: 500 });
  }

  if (!data) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  revalidatePath("/");
  revalidatePath(`/articles/${articleId}`);

  return Response.json({ ok: true, reading_progress: progress });
}
