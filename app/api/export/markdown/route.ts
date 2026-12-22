import { loadArchiveMarkdownEntries } from "@/lib/archive-export";
import { formatArchiveMarkdown } from "@/lib/markdown-export";
import { markdownAttachmentResponse } from "@/lib/markdown-response";
import { createClient } from "@/utils/supabase/server";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);

  try {
    const entries = await loadArchiveMarkdownEntries(
      supabase,
      user.id,
      url.searchParams.get("q"),
      url.searchParams.get("tag"),
    );
    return markdownAttachmentResponse(
      formatArchiveMarkdown(entries),
      "ictl-archive.md",
    );
  } catch {
    return Response.json({ error: "Could not export the archive" }, { status: 500 });
  }
}
