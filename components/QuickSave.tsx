"use client";

import { saveArticle } from "@/app/actions";
import { saveArticleOnce } from "@/lib/save-once";
import type { QueueArticle } from "@/types/database";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const fieldClass =
  "min-w-0 flex-1 border-0 bg-transparent px-0 py-2 font-serif text-lg text-foreground outline-none placeholder:text-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60";

const actionClass =
  "inline-flex min-h-11 items-center text-sm text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60 disabled:opacity-60";

type Status = "saving" | "saved" | "error";

export function QuickSave({
  extractedUrl,
  initialUrl,
  sharedTitle,
}: {
  extractedUrl: string | null;
  initialUrl: string;
  sharedTitle: string | null;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [status, setStatus] = useState<Status>(extractedUrl ? "saving" : "error");
  const [error, setError] = useState<string | null>(
    extractedUrl ? null : "No valid http or https URL was found.",
  );
  const [article, setArticle] = useState<QueueArticle | null>(null);
  const [pending, setPending] = useState(Boolean(extractedUrl));

  useEffect(() => {
    if (!extractedUrl) {
      return;
    }

    let cancelled = false;

    void saveArticleOnce(extractedUrl, saveArticle)
      .then((result) => {
        if (cancelled) {
          return;
        }
        if (!result.ok) {
          setStatus("error");
          setError(result.error);
          setPending(false);
          return;
        }
        setArticle(result.article);
        setStatus("saved");
        setPending(false);
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        setStatus("error");
        setError("Could not save that article.");
        setPending(false);
      });

    return () => {
      cancelled = true;
    };
  }, [extractedUrl]);

  const retry = (formData: FormData) => {
    const nextUrl = String(formData.get("url") ?? "").trim();
    setUrl(nextUrl);
    setPending(true);
    setStatus("saving");
    setError(null);

    void saveArticle(nextUrl)
      .then((result) => {
        if (!result.ok) {
          setStatus("error");
          setError(result.error);
          setPending(false);
          return;
        }
        setArticle(result.article);
        setStatus("saved");
        setPending(false);
      })
      .catch(() => {
        setStatus("error");
        setError("Could not save that article.");
        setPending(false);
      });
  };

  if (status === "saved" && article) {
    return <SavedCard article={article} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-[11px] tracking-[0.08em] uppercase text-muted">
          {status === "saving" ? "Saving…" : "Error"}
        </p>
        <h1 className="mt-2 font-serif text-3xl leading-tight text-foreground">
          {status === "saving"
            ? sharedTitle?.trim() || "Saving this article"
            : "Could not save that link"}
        </h1>
        {status === "saving" ? (
          <p className="mt-3 font-serif text-lg text-muted" role="status">
            Fetching and extracting the article…
          </p>
        ) : null}
        {error ? (
          <p className="mt-3 text-sm leading-6 text-accent" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      {status === "error" ? (
        <form action={retry} className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 border-b border-rule pb-3 focus-within:border-accent sm:flex-row sm:items-end">
            <label className="sr-only" htmlFor="quick-save-url">
              Article URL
            </label>
            <input
              id="quick-save-url"
              name="url"
              type="text"
              inputMode="url"
              autoComplete="url"
              placeholder="Paste a link to save"
              required
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              disabled={pending}
              className={fieldClass}
            />
            <button type="submit" disabled={pending} className={actionClass}>
              {pending ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function SavedCard({ article }: { article: QueueArticle }) {
  const router = useRouter();
  const domain = article.site_name?.trim() || hostnameFromUrl(article.url);

  const closeTab = () => {
    window.close();
    window.setTimeout(() => {
      if (!window.closed) {
        router.push("/");
      }
    }, 150);
  };

  return (
    <div className="border border-rule bg-surface px-6 py-8">
      <p className="text-[11px] tracking-[0.08em] uppercase text-muted">Saved</p>
      <h1 className="mt-3 font-serif text-3xl leading-tight text-foreground">
        {article.title}
      </h1>
      <p className="mt-3 text-[11px] tracking-[0.08em] uppercase text-muted">
        {domain}
      </p>
      <div className="mt-8 flex flex-col items-start gap-2">
        <Link href={`/articles/${article.id}`} className={actionClass}>
          Read now →
        </Link>
        <Link href="/" className={actionClass}>
          Back to Queue
        </Link>
        <button type="button" onClick={closeTab} className={actionClass}>
          Close tab
        </button>
      </div>
    </div>
  );
}

function hostnameFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
