"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  extractArticleFromHtml,
  fallbackArticle,
} from "@/lib/extract-article";
import {
  ArticleFetchError,
  UrlSecurityError,
  fetchSafeArticleHtml,
  parseAndNormalizeHttpUrl,
} from "@/lib/url-security";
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
    .select("id, url, title, site_name, reading_time_minutes, created_at")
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
  return { ok: true };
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
