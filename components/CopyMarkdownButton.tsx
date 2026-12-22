"use client";

import { useState } from "react";

export function CopyMarkdownButton({ markdown }: { markdown: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const copy = async () => {
    setError(null);
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Could not copy Markdown.");
    }
  };

  return (
    <span className="inline-flex flex-wrap items-baseline gap-3">
      <button
        type="button"
        onClick={() => {
          void copy();
        }}
        className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
      >
        {copied ? "Copied" : "Copy Markdown"}
      </button>
      {error ? (
        <span className="text-sm text-accent" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}
