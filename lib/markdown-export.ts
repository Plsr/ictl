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
  const title = collapseWhitespace(article.title) || "Untitled";
  const lines: string[] = [`# ${escapeMarkdown(title)}`, ""];

  lines.push(`Source: ${article.url}`);

  const author = collapseWhitespace(article.author ?? "");
  if (author) {
    lines.push(`Author: ${escapeMarkdown(author)}`);
  }

  const site = collapseWhitespace(article.site_name ?? "");
  if (site) {
    lines.push(`Site: ${escapeMarkdown(site)}`);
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
    lines.push("", "## Notes", "", escapeMarkdown(notes));
  }

  if (highlights.length > 0) {
    lines.push("", "## Highlights");
    for (const highlight of highlights) {
      lines.push("", formatQuoteBlock(highlight.quote));
      const note = highlight.note?.trim();
      if (note) {
        lines.push("", escapeMarkdown(note));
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
  return lines.map((line) => `> ${escapeMarkdown(line)}`).join("\n");
}

function collapseWhitespace(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function escapeMarkdown(value: string): string {
  return value.replace(/[\\<>*_\[\]`]/g, "\\$&");
}

function formatExportDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toISOString().slice(0, 10);
}
