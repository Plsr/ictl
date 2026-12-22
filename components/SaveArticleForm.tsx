"use client";

import { saveArticle } from "@/app/actions";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export const SaveArticleForm = ({
  clearTagFilterOnSave = false,
}: {
  clearTagFilterOnSave?: boolean;
}) => {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (formData: FormData) => {
    setError(null);
    startTransition(async () => {
      const result = await saveArticle(formData.get("url"));
      if (!result.ok) {
        setError(result.error);
        return;
      }

      setUrl("");
      if (clearTagFilterOnSave) {
        router.push("/");
      }
      router.refresh();
    });
  };

  return (
    <form action={handleSubmit} className="flex flex-col gap-2">
      <div className="flex flex-col gap-3 border-b border-rule pb-3 focus-within:border-accent sm:flex-row sm:items-end">
        <label className="sr-only" htmlFor="article-url">
          Article URL
        </label>
        <input
          id="article-url"
          name="url"
          type="text"
          inputMode="url"
          autoComplete="url"
          placeholder="Paste a link to save"
          required
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          disabled={pending}
          className="min-w-0 flex-1 border-0 bg-transparent px-0 py-2 font-serif text-lg text-foreground outline-none placeholder:text-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60"
        />
        <button
          type="submit"
          disabled={pending}
          className="self-start text-sm text-accent underline-offset-4 hover:underline disabled:opacity-60 sm:self-auto sm:pb-2"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
      {pending ? (
        <p className="text-sm text-muted">Fetching and extracting the article…</p>
      ) : null}
      {error ? (
        <p className="text-sm text-accent" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
};
