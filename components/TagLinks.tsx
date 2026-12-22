import Link from "next/link";

export function TagLinks({
  tags,
  hrefForTag,
}: {
  tags: string[];
  hrefForTag: (tag: string) => string;
}) {
  if (tags.length === 0) {
    return null;
  }

  return (
    <>
      {tags.map((tag, index) => (
        <span key={tag}>
          {index > 0 ? " · " : null}
          <Link
            href={hrefForTag(tag)}
            className="normal-case tracking-normal text-muted underline-offset-2 hover:text-accent hover:underline"
          >
            #{tag}
          </Link>
        </span>
      ))}
    </>
  );
}
