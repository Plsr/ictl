import { AppNav } from "@/components/AppNav";
import { BookmarkletSetup } from "@/components/BookmarkletSetup";
import { QuickSave } from "@/components/QuickSave";
import { extractSharedUrl } from "@/lib/extract-shared-url";
import { sanitizeNextPath } from "@/lib/safe-next-path";
import {
  firstSearchParam,
  hasSaveQuery,
  savePathFromParams,
  type SaveSearchParams,
} from "@/lib/save-path";
import { createClient } from "@/utils/supabase/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Save · ictl",
  description: "Save an article to ictl from the browser or your phone.",
};

export default async function SavePage({
  searchParams,
}: {
  searchParams: Promise<SaveSearchParams>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const nextPath = sanitizeNextPath(savePathFromParams(params)) ?? "/save";
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  const urlParam = firstSearchParam(params.url);
  const textParam = firstSearchParam(params.text);
  const titleParam = firstSearchParam(params.title);
  const extractedUrl = extractSharedUrl({ url: urlParam, text: textParam });
  const saving = hasSaveQuery(params);

  return (
    <div className="flex w-full flex-1 flex-col items-center">
      <AppNav />
      <div className="mt-10 mb-16 flex w-full max-w-2xl flex-col justify-start px-4">
        {saving ? (
          <QuickSave
            extractedUrl={extractedUrl}
            initialUrl={extractedUrl ?? urlParam ?? textParam ?? ""}
            sharedTitle={titleParam}
          />
        ) : (
          <>
            <h1 className="font-serif text-3xl leading-tight text-foreground">
              Save from anywhere
            </h1>
            <p className="mt-3 mb-10 font-serif text-lg leading-7 text-muted">
              Keep a bookmarklet in the browser, or share a link from your
              phone. ictl fetches the page and files a readable copy.
            </p>
            <BookmarkletSetup />
          </>
        )}
      </div>
    </div>
  );
}
