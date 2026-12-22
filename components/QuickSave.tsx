"use client";

import { saveArticle } from "@/app/actions";
import type { QueueArticle } from "@/types/database";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

const fieldClass =
  "min-w-0 flex-1 border-0 bg-transparent px-0 py-2 font-serif text-lg text-foreground outline-none placeholder:text-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60";

const primaryActionClass =
  "inline-flex min-h-11 items-center text-sm text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60 disabled:opacity-60";

const quietActionClass =
  "inline-flex min-h-11 items-center text-sm text-muted underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60";

type Status = "confirm" | "saving" | "saved" | "error";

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
  const [status, setStatus] = useState<Status>(extractedUrl ? "confirm" : "error");
  const [error, setError] = useState<string | null>(
    extractedUrl ? null : "No valid http or https URL was found.",
  );
  const [article, setArticle] = useState<QueueArticle | null>(null);
  const [pending, setPending] = useState(false);
  const saveLock = useRef(false);
  const title = sharedTitle?.trim() || null;

  const submit = (formData: FormData) => {
    if (saveLock.current) {
      return;
    }

    const nextUrl = String(formData.get("url") ?? "").trim();
    saveLock.current = true;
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
          saveLock.current = false;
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
        saveLock.current = false;
      });
  };

  if (status === "saved" && article) {
    return <SavedCard article={article} />;
  }

  if (status === "saving") {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <p className="text-[11px] tracking-[0.08em] uppercase text-muted">
            Saving…
          </p>
          <h1 className="mt-2 font-serif text-3xl leading-tight break-words text-foreground">
            {title || "Saving this article"}
          </h1>
          <p className="mt-3 font-serif text-lg text-muted" role="status">
            Fetching and extracting the article…
          </p>
        </div>
      </div>
    );
  }

  const confirming = status === "confirm";

  return (
    <div className="border border-rule bg-surface px-6 py-8">
      <p className="text-[11px] tracking-[0.08em] uppercase text-muted">
        {confirming ? "Save" : "Error"}
      </p>
      <h1 className="mt-3 font-serif text-3xl leading-tight break-words text-foreground">
        {confirming ? title || "Save this article" : "Could not save that link"}
      </h1>
      {confirming ? (
        <p className="mt-3 font-serif text-lg leading-7 text-muted">
          Check the link, then save it to your Queue.
        </p>
      ) : null}
      {error ? (
        <p className="mt-3 text-sm leading-6 text-accent" role="alert">
          {error}
        </p>
      ) : null}

      <form action={submit} className="mt-8 flex flex-col gap-5">
        <div className="flex flex-col gap-3 border-b border-rule pb-3 focus-within:border-accent">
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
        </div>
        <button
          type="submit"
          disabled={pending}
          autoFocus={confirming}
          className={`${primaryActionClass} self-start`}
        >
          {pending ? "Saving…" : "Save to Queue →"}
        </button>
      </form>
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
      <h1 className="mt-3 font-serif text-3xl leading-tight break-words text-foreground">
        {article.title}
      </h1>
      <p className="mt-3 text-[11px] tracking-[0.08em] uppercase text-muted">
        {domain}
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link href={`/articles/${article.id}`} className={primaryActionClass}>
          Read now →
        </Link>
        <Link href="/" className={quietActionClass}>
          Back to Queue
        </Link>
        <button type="button" onClick={closeTab} className={quietActionClass}>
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
