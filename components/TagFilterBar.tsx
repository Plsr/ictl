import Link from "next/link";

export function TagFilterBar({
  tags,
  activeTag,
  allHref,
  hrefForTag,
  className = "mt-6",
}: {
  tags: string[];
  activeTag: string | null;
  allHref: string;
  hrefForTag: (tag: string) => string;
  className?: string;
}) {
  if (tags.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label="Filter by tag"
      className={`flex flex-wrap items-baseline gap-x-4 gap-y-2 text-sm ${className}`.trim()}
    >
      <Link
        href={allHref}
        aria-current={activeTag ? undefined : "page"}
        className={
          activeTag
            ? "text-muted underline-offset-4 hover:text-foreground hover:underline"
            : "text-accent underline underline-offset-4"
        }
      >
        All
      </Link>
      {tags.map((tag) => {
        const active = activeTag === tag;
        return (
          <Link
            key={tag}
            href={hrefForTag(tag)}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "text-accent underline underline-offset-4"
                : "text-muted underline-offset-4 hover:text-accent hover:underline"
            }
          >
            #{tag}
          </Link>
        );
      })}
    </nav>
  );
}
