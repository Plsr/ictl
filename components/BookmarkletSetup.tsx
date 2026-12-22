"use client";

import { BOOKMARKLET_LABEL, bookmarkletHref } from "@/lib/bookmarklet";
import { useEffect, useRef, useState } from "react";

const actionClass =
  "inline-flex min-h-11 items-center text-sm text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60";

export function BookmarkletSetup() {
  const linkRef = useRef<HTMLAnchorElement>(null);
  const hrefRef = useRef(bookmarkletHref(undefined));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const href = bookmarkletHref(window.location.origin);
    hrefRef.current = href;
    linkRef.current?.setAttribute("href", href);
  }, []);

  const copyBookmarklet = async () => {
    try {
      await navigator.clipboard.writeText(hrefRef.current);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <p className="text-[11px] tracking-[0.08em] uppercase text-muted">
          Bookmarklet
        </p>
        <a
          ref={linkRef}
          href="/save"
          draggable
          onClick={(event) => event.preventDefault()}
          className="inline-flex min-h-11 w-fit cursor-grab items-center border border-rule bg-surface px-4 py-2 font-serif text-lg italic text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60 active:cursor-grabbing"
        >
          {BOOKMARKLET_LABEL}
        </a>
        <p className="text-sm leading-6 text-muted">
          Drag this link to your bookmarks bar. Clicking it here does nothing;
          use it from another page.
        </p>
        <button type="button" onClick={copyBookmarklet} className={actionClass}>
          {copied ? "Copied" : "Copy bookmarklet"}
        </button>
      </div>

      <div className="flex flex-col gap-3 border-t border-rule pt-8">
        <h2 className="font-serif text-xl text-foreground">From the browser</h2>
        <ol className="list-decimal space-y-2 pl-5 font-serif text-base leading-7 text-foreground">
          <li>Show the bookmarks bar if it is hidden.</li>
          <li>
            Drag <span className="italic">{BOOKMARKLET_LABEL}</span> onto the
            bar.
          </li>
          <li>Open an article and click the bookmark to save it.</li>
        </ol>
      </div>

      <div className="flex flex-col gap-3 border-t border-rule pt-8">
        <h2 className="font-serif text-xl text-foreground">From your phone</h2>
        <ol className="list-decimal space-y-2 pl-5 font-serif text-base leading-7 text-foreground">
          <li>Install ictl from the browser menu: Add to Home Screen.</li>
          <li>Open an article, tap Share, and choose ictl.</li>
          <li>ictl opens, saves the link, and keeps a readable copy.</li>
        </ol>
      </div>
    </div>
  );
}
