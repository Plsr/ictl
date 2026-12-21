"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const linkClass = (active: boolean) =>
  [
    "inline-flex min-h-11 items-center rounded-md px-2 py-1.5 text-sm",
    active
      ? "font-semibold text-foreground"
      : "text-slate-500 hover:bg-btn-background hover:text-foreground",
  ].join(" ");

export function NavLinks() {
  const pathname = usePathname();
  const queueActive = pathname === "/";
  const archiveActive = pathname === "/archive";

  return (
    <div className="flex items-center gap-1">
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
