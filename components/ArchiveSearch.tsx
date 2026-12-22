"use client";

import {
  archivePathWithFilters,
  normalizeArchiveQuery,
} from "@/lib/archive-search";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ArchiveSearch({
  query,
  tag,
}: {
  query: string;
  tag: string | null;
}) {
  const router = useRouter();
  const [value, setValue] = useState(query);
  const active = normalizeArchiveQuery(query).length > 0;

  return (
    <form
      className="flex flex-col gap-3 border-b border-rule pb-3 focus-within:border-accent sm:flex-row sm:items-end"
      action="/archive"
      method="get"
      onSubmit={(event) => {
        event.preventDefault();
        router.push(archivePathWithFilters(value, tag));
      }}
    >
      {tag ? <input type="hidden" name="tag" value={tag} /> : null}
      <label className="sr-only" htmlFor="archive-search">
        Search archive
      </label>
      <input
        id="archive-search"
        name="q"
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search titles, notes, and highlights"
        autoComplete="off"
        className="min-w-0 flex-1 border-0 bg-transparent px-0 py-2 font-serif text-lg text-foreground outline-none placeholder:text-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-accent/60"
      />
      <div className="flex shrink-0 items-center gap-4 sm:pb-2">
        <button
          type="submit"
          className="text-sm text-accent underline-offset-4 hover:underline"
        >
          Search
        </button>
        {active ? (
          <Link
            href={archivePathWithFilters("", tag)}
            className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
          >
            Clear
          </Link>
        ) : null}
      </div>
    </form>
  );
}
