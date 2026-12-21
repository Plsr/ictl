"use client";

import { archivePathWithQuery, normalizeArchiveQuery } from "@/lib/archive-search";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ArchiveSearch({ query }: { query: string }) {
  const router = useRouter();
  const [value, setValue] = useState(query);
  const active = normalizeArchiveQuery(query).length > 0;

  return (
    <form
      className="flex flex-row gap-2"
      action="/archive"
      method="get"
      onSubmit={(event) => {
        event.preventDefault();
        router.push(archivePathWithQuery(value));
      }}
    >
      <label className="sr-only" htmlFor="archive-search">
        Search archive
      </label>
      <input
        id="archive-search"
        name="q"
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search archive"
        autoComplete="off"
        className="min-w-0 flex-1 rounded-md border bg-inherit px-4 py-2 text-base"
      />
      <div className="flex shrink-0 gap-2">
        <button
          type="submit"
          className="rounded-md bg-btn-background px-4 py-2 text-sm font-medium hover:bg-btn-background-hover"
        >
          Search
        </button>
        {active ? (
          <Link
            href="/archive"
            className="inline-flex items-center rounded-md px-3 py-2 text-sm hover:bg-btn-background"
          >
            Clear
          </Link>
        ) : null}
      </div>
    </form>
  );
}
