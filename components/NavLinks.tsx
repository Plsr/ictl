"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const linkClass = (active: boolean) =>
  [
    "inline-flex min-h-11 items-center px-1 py-1.5 text-sm underline-offset-4",
    active
      ? "text-foreground underline"
      : "text-muted hover:text-foreground hover:underline",
  ].join(" ");

export function NavLinks() {
  const pathname = usePathname();
  const queueActive = pathname === "/";
  const archiveActive = pathname === "/archive";

  return (
    <div className="flex items-center gap-3">
      <Link
        href="/"
        aria-current={queueActive ? "page" : undefined}
        className={linkClass(queueActive)}
      >
        Queue
      </Link>
      <Link
        href="/archive"
        aria-current={archiveActive ? "page" : undefined}
        className={linkClass(archiveActive)}
      >
        Archive
      </Link>
    </div>
  );
}
