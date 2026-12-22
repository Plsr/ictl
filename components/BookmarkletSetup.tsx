"use client";

import { BOOKMARKLET_LABEL, bookmarkletHref } from "@/lib/bookmarklet";
import { useRef, useState, useSyncExternalStore } from "react";

const actionClass =
  "inline-flex min-h-11 items-center text-sm text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60";

const bookmarkletClass =
  "inline-flex min-h-11 w-fit items-center border border-rule bg-surface px-4 py-2 font-serif text-lg italic text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60";

function subscribe() {
  return () => {};
}

export function BookmarkletSetup() {
  const hrefRef = useRef(bookmarkletHref(undefined));
  const [copied, setCopied] = useState(false);
  const isReady = useSyncExternalStore(subscribe, () => true, () => false);

  const attachBookmarklet = (node: HTMLAnchorElement | null) => {
    if (!node) {
      return;
    }
    const href = bookmarkletHref(window.location.origin);
    hrefRef.current = href;
    node.setAttribute("href", href);
  };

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
        {isReady ? (
          <a
            ref={attachBookmarklet}
            draggable
            onClick={(event) => event.preventDefault()}
            className={`${bookmarkletClass} cursor-grab active:cursor-grabbing`}
          >
            {BOOKMARKLET_LABEL}
          </a>
        ) : (
          <span
            aria-disabled="true"
            className={`${bookmarkletClass} cursor-default opacity-70`}
          >
            {BOOKMARKLET_LABEL}
          </span>
        )}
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
          <li>
            On Android / Chrome, install ictl to the home screen. Then share a
            link and choose ictl. That uses the browser share sheet.
          </li>
          <li>
            On iOS / Safari, ictl does not appear in the share sheet. Use the
            bookmarklet, or paste the link into Queue.
          </li>
        </ol>
      </div>
    </div>
  );
}
