"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { plainTextFromHtml } from "@/lib/article-text";
import {
  extractArticleFromHtml,
  fallbackArticle,
  sanitizeArticleHtml,
} from "@/lib/extract-article";
import {
  HIGHLIGHT_CONTEXT_RADIUS,
  contextAround,
} from "@/lib/highlight-anchoring";
import {
  ArticleFetchError,
  UrlSecurityError,
  fetchSafeArticleHtml,
  parseAndNormalizeHttpUrl,
} from "@/lib/url-security";
import { TAGS_MAX_COUNT, normalizeTagsUncapped } from "@/lib/tags";
import type { QueueArticle } from "@/types/database";
import { createClient } from "@/utils/supabase/server";

const articleIdSchema = z.uuid();
const saveUrlSchema = z.string();

export type SaveArticleResult =
  | { ok: true; article: QueueArticle }
  | { ok: false; error: string };

export type ArchiveArticleResult =
  | { ok: true }
  | { ok: false; error: string };

export type ActionResult = { ok: true } | { ok: false; error: string };

const articleActionSchema = z.object({
  articleId: z.uuid(),
});

const toggleStatusSchema = z.object({
  articleId: z.uuid(),
  status: z.enum(["unread", "archived"]),
});

const updateNotesSchema = z.object({
  articleId: z.uuid(),
  notes: z.string().max(10_000).nullable().optional(),
});

const updateTagsSchema = z.object({
  articleId: z.uuid(),
  tags: z.union([z.string().max(2_000), z.array(z.string().max(64)).max(40)]),
});

const highlightNoteSchema = z.object({
  highlightId: z.uuid(),
  note: z.string().max(1_000).nullable().optional(),
});

const deleteHighlightSchema = z.object({
  highlightId: z.uuid(),
});

const createHighlightSchema = z
  .object({
    articleId: z.uuid(),
    quote: z.string().min(1).max(200_000),
    note: z.string().max(1_000).nullable().optional(),
    startOffset: z.number().int().nonnegative().max(500_000),
    endOffset: z.number().int().nonnegative().max(500_000),
    prefix: z.string().max(64).nullable().optional(),
    suffix: z.string().max(64).nullable().optional(),
  })
  .refine((value) => value.endOffset > value.startOffset, {
    message: "Invalid highlight range.",
  })
  .refine((value) => value.quote.trim().length > 0, {
    message: "Highlight quote is empty.",
  });

export async function saveArticle(rawUrl: unknown): Promise<SaveArticleResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Sign in to save articles." };
  }

  const parsedUrl = saveUrlSchema.safeParse(rawUrl);
  if (!parsedUrl.success) {
    return { ok: false, error: "Enter a valid http or https URL." };
  }

  let normalizedUrl: string;
  try {
    normalizedUrl = parseAndNormalizeHttpUrl(parsedUrl.data).href;
  } catch (error) {
    return { ok: false, error: userFacingUrlError(error) };
  }

  const existing = await findExistingArticle(supabase, user.id, normalizedUrl);
  if (existing) {
    return { ok: false, error: duplicateArticleMessage(existing.status) };
  }

  let extracted = fallbackArticle(null, normalizedUrl);

  try {
    const fetched = await fetchSafeArticleHtml(normalizedUrl);
    if (fetched.ok) {
      extracted = extractArticleFromHtml(fetched.html, fetched.finalUrl);
    } else {
      extracted = fallbackArticle(fetched.html, normalizedUrl);
    }
  } catch (error) {
    if (error instanceof UrlSecurityError) {
      return { ok: false, error: error.message };
    }

    if (!(error instanceof ArticleFetchError)) {
      return { ok: false, error: "Could not save that article." };
    }
  }

  const { data, error } = await supabase
    .from("articles")
    .insert({
      user_id: user.id,
      url: normalizedUrl,
      title: extracted.title,
      author: extracted.author,
      site_name: extracted.siteName,
      content_html: extracted.contentHtml,
      excerpt: extracted.excerpt,
      word_count: extracted.wordCount,
      reading_time_minutes: extracted.readingTimeMinutes,
      status: "unread",
    })
    .select("id, url, title, site_name, reading_time_minutes, reading_progress, created_at, tags")
    .single();

  if (error) {
    if (error.code === "23505") {
      const duplicate = await findExistingArticle(
        supabase,
        user.id,
        normalizedUrl
      );
      return {
        ok: false,
        error: duplicateArticleMessage(duplicate?.status ?? "unread"),
      };
    }

    return { ok: false, error: "Could not save that article." };
  }

  revalidatePath("/");
  return { ok: true, article: data };
}

export async function archiveArticle(
  articleId: unknown
): Promise<ArchiveArticleResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Sign in to archive articles." };
  }

  const parsedId = articleIdSchema.safeParse(articleId);
  if (!parsedId.success) {
    return { ok: false, error: "Invalid article." };
  }

  const { data, error } = await supabase
    .from("articles")
    .update({
      status: "archived",
      read_at: new Date().toISOString(),
    })
    .eq("id", parsedId.data)
    .eq("user_id", user.id)
    .eq("status", "unread")
    .select("id");

  if (error || !data || data.length === 0) {
    return { ok: false, error: "Could not archive that article." };
  }

  revalidatePath("/");
  revalidatePath("/archive");
  revalidatePath(`/articles/${parsedId.data}`);
  return { ok: true };
}

export async function toggleArticleStatus(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  if (!user) {
    return { ok: false, error: "Sign in to update articles." };
  }

  const parsed = toggleStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid article." };
  }

  const readAt =
    parsed.data.status === "archived" ? new Date().toISOString() : null;

  const { data, error } = await supabase
    .from("articles")
    .update({
      status: parsed.data.status,
      read_at: readAt,
    })
    .eq("id", parsed.data.articleId)
    .eq("user_id", user.id)
    .select("id");

  if (error || !data || data.length === 0) {
    return { ok: false, error: "Could not update that article." };
  }

  revalidateArticle(parsed.data.articleId);
  return { ok: true };
}

export async function deleteArticle(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  if (!user) {
    return { ok: false, error: "Sign in to delete articles." };
  }

  const parsed = articleActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid article." };
  }

  const { data, error } = await supabase
    .from("articles")
    .delete()
    .eq("id", parsed.data.articleId)
    .eq("user_id", user.id)
    .select("id");

  if (error || !data || data.length === 0) {
    return { ok: false, error: "Could not delete that article." };
  }

  revalidateArticle(parsed.data.articleId);
  return { ok: true };
}

export async function updateArticleNotes(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  if (!user) {
    return { ok: false, error: "Sign in to edit notes." };
  }

  const parsed = updateNotesSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid note." };
  }

  const { data, error } = await supabase
    .from("articles")
    .update({
      notes: emptyToNull(parsed.data.notes),
    })
    .eq("id", parsed.data.articleId)
    .eq("user_id", user.id)
    .select("id");

  if (error || !data || data.length === 0) {
    return { ok: false, error: "Could not save that note." };
  }

  revalidateArticle(parsed.data.articleId);
  return { ok: true };
}

export async function updateArticleTags(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  if (!user) {
    return { ok: false, error: "Sign in to edit tags." };
  }

  const parsed = updateTagsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid tags." };
  }

  const tags = normalizeTagsUncapped(parsed.data.tags);
  if (tags.length > TAGS_MAX_COUNT) {
    return { ok: false, error: "Use at most 20 tags." };
  }

  const { data, error } = await supabase
    .from("articles")
    .update({ tags })
    .eq("id", parsed.data.articleId)
    .eq("user_id", user.id)
    .select("id");

  if (error) {
    return { ok: false, error: "Could not save those tags." };
  }

  if (!data || data.length === 0) {
    return { ok: false, error: "Article not found." };
  }

  revalidateArticle(parsed.data.articleId);
  return { ok: true };
}

export async function createHighlight(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  if (!user) {
    return { ok: false, error: "Sign in to save highlights." };
  }

  const parsed = createHighlightSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid highlight." };
  }

  const { data: article, error: articleError } = await supabase
    .from("articles")
    .select("id, content_html")
    .eq("id", parsed.data.articleId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (articleError || !article) {
    return { ok: false, error: "Article not found." };
  }

  if (!article.content_html) {
    return { ok: false, error: "This article has no readable text to highlight." };
  }

  const plain = plainTextFromHtml(sanitizeArticleHtml(article.content_html));
  const { startOffset, endOffset, quote } = parsed.data;
  if (plain.slice(startOffset, endOffset) !== quote) {
    return { ok: false, error: "That passage could not be highlighted." };
  }

  const context = contextAround(plain, startOffset, endOffset, HIGHLIGHT_CONTEXT_RADIUS);

  const { error } = await supabase.from("highlights").insert({
    article_id: article.id,
    user_id: user.id,
    quote,
    note: emptyToNull(parsed.data.note),
    start_offset: startOffset,
    end_offset: endOffset,
    prefix: context.prefix.length > 0 ? context.prefix : null,
    suffix: context.suffix.length > 0 ? context.suffix : null,
  });

  if (error) {
    return { ok: false, error: "Could not save that highlight." };
  }

  revalidateArticle(article.id);
  return { ok: true };
}

export async function updateHighlightNote(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  if (!user) {
    return { ok: false, error: "Sign in to edit highlights." };
  }

  const parsed = highlightNoteSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid highlight." };
  }

  const { data, error } = await supabase
    .from("highlights")
    .update({
      note: emptyToNull(parsed.data.note),
    })
    .eq("id", parsed.data.highlightId)
    .eq("user_id", user.id)
    .select("article_id");

  if (error || !data || data.length === 0) {
    return { ok: false, error: "Could not update that note." };
  }

  const articleId = data[0]?.article_id;
  if (articleId) {
    revalidateArticle(articleId);
  } else {
    revalidatePath("/");
    revalidatePath("/archive");
  }
  return { ok: true };
}

export async function deleteHighlight(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  if (!user) {
    return { ok: false, error: "Sign in to delete highlights." };
  }

  const parsed = deleteHighlightSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid highlight." };
  }

  const { data, error } = await supabase
    .from("highlights")
    .delete()
    .eq("id", parsed.data.highlightId)
    .eq("user_id", user.id)
    .select("article_id");

  if (error || !data || data.length === 0) {
    return { ok: false, error: "Could not delete that highlight." };
  }

  const articleId = data[0]?.article_id;
  if (articleId) {
    revalidateArticle(articleId);
  } else {
    revalidatePath("/");
    revalidatePath("/archive");
  }
  return { ok: true };
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { supabase, user };
}

function revalidateArticle(articleId: string) {
  revalidatePath("/");
  revalidatePath("/archive");
  revalidatePath(`/articles/${articleId}`);
}

function emptyToNull(value: string | null | undefined): string | null {
  if (value == null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function findExistingArticle(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  url: string
) {
  const { data } = await supabase
    .from("articles")
    .select("id, status")
    .eq("user_id", userId)
    .eq("url", url)
    .maybeSingle();

  return data;
}

function duplicateArticleMessage(status: string): string {
  return status === "archived"
    ? "Already in your archive"
    : "Already in your queue";
}

function userFacingUrlError(error: unknown): string {
  if (error instanceof UrlSecurityError) {
    return error.message;
  }

  return "Enter a valid http or https URL.";
}
