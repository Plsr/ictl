export const FILENAME_SLUG_MAX = 64;

export type MarkdownExportHighlight = {
  quote: string;
  note: string | null;
};

export type MarkdownExportArticle = {
  title: string;
  url: string;
  author: string | null;
  site_name: string | null;
  notes: string | null;
  tags: string[];
  created_at: string;
  read_at: string | null;
};

export type MarkdownExportEntry = {
  article: MarkdownExportArticle;
  highlights: MarkdownExportHighlight[];
};

/** Safe ASCII filename slug, bounded length, with an `article` fallback. */
export function slugifyFilename(title: string): string {
  const ascii = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x00-\x7F]/g, "");

  let slug = ascii
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (slug.length > FILENAME_SLUG_MAX) {
    slug = slug.slice(0, FILENAME_SLUG_MAX).replace(/-+$/g, "");
  }

  return slug.length > 0 ? slug : "article";
}

export function formatArticleMarkdown(
  article: MarkdownExportArticle,
  highlights: MarkdownExportHighlight[],
): string {
  const lines: string[] = [`# ${article.title.trim() || "Untitled"}`, ""];

  lines.push(`Source: ${article.url}`);

  const author = article.author?.trim();
  if (author) {
    lines.push(`Author: ${author}`);
  }

  const site = article.site_name?.trim();
  if (site) {
    lines.push(`Site: ${site}`);
  }

  lines.push(`Saved: ${formatExportDate(article.created_at)}`);

  if (article.read_at) {
    lines.push(`Read: ${formatExportDate(article.read_at)}`);
  }

  if (article.tags.length > 0) {
    lines.push(`Tags: ${article.tags.map((tag) => `#${tag}`).join(" ")}`);
  }

  const notes = article.notes?.trim();
  if (notes) {
    lines.push("", "## Notes", "", notes);
  }

  if (highlights.length > 0) {
    lines.push("", "## Highlights");
    for (const highlight of highlights) {
      lines.push("", formatQuoteBlock(highlight.quote));
      const note = highlight.note?.trim();
      if (note) {
        lines.push("", note);
      }
    }
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

export function formatArchiveMarkdown(entries: MarkdownExportEntry[]): string {
  const body = entries
    .map((entry) => formatArticleMarkdown(entry.article, entry.highlights).trimEnd())
    .join("\n\n---\n\n");

  if (!body) {
    return "# ictl Archive\n";
  }

  return `# ictl Archive\n\n${body}\n`;
}

export function markdownAttachmentHeaders(filename: string): HeadersInit {
  return {
    "Content-Type": "text/markdown; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "private, no-store",
  };
}

function formatQuoteBlock(quote: string): string {
  const lines = quote.replace(/\r\n/g, "\n").split("\n");
  return lines.map((line) => `> ${line}`).join("\n");
}

function formatExportDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toISOString().slice(0, 10);
}
