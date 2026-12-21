import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import sanitizeHtml from "sanitize-html";

/** Average adult silent reading speed used for queue estimates. */
export const WORDS_PER_MINUTE = 200;

const ALLOWED_TAGS = [
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "ul",
  "ol",
  "li",
  "a",
  "img",
  "blockquote",
  "pre",
  "code",
  "figure",
  "figcaption",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "caption",
  "em",
  "strong",
  "del",
  "sup",
  "sub",
  "br",
  "hr",
];

export type ExtractedArticle = {
  title: string;
  author: string | null;
  siteName: string;
  contentHtml: string | null;
  excerpt: string | null;
  wordCount: number | null;
  readingTimeMinutes: number | null;
};

export function sanitizeArticleHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href", "title", "name", "rel", "target"],
      img: ["src", "alt", "title", "width", "height"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan"],
    },
    allowedSchemes: ["http", "https"],
    allowedSchemesByTag: {
      a: ["http", "https"],
      img: ["http", "https"],
    },
    allowProtocolRelative: false,
    disallowedTagsMode: "discard",
    enforceHtmlBoundary: false,
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", {
        rel: "noreferrer noopener",
        target: "_blank",
      }),
    },
  }).trim();
}

export function hostnameWithoutWww(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function extractArticleFromHtml(
  html: string,
  pageUrl: string
): ExtractedArticle {
  const fallback = fallbackArticle(html, pageUrl);

  try {
    const { document } = parseHTML(html);
    const reader = new Readability(document.cloneNode(true) as Document);
    const parsed = reader.parse();
    const content = parsed?.content?.trim() ?? "";
    const textContent = parsed?.textContent?.trim() ?? "";

    if (!parsed || !content || !textContent) {
      return fallback;
    }

    const resolvedHtml = resolveRelativeUrls(content, pageUrl);
    const contentHtml = sanitizeArticleHtml(resolvedHtml);
    const sanitizedText = textFromHtml(contentHtml);
    const wordCount = countWords(sanitizedText || textContent);

    if (!contentHtml || wordCount === 0) {
      return fallback;
    }

    return {
      title: firstNonEmpty(parsed.title, fallback.title) ?? pageUrl,
      author: firstNonEmpty(parsed.byline) ?? null,
      siteName: firstNonEmpty(parsed.siteName, fallback.siteName) ?? fallback.siteName,
      contentHtml,
      excerpt: firstNonEmpty(parsed.excerpt) ?? null,
      wordCount,
      readingTimeMinutes: readingTimeFromWordCount(wordCount),
    };
  } catch {
    return fallback;
  }
}

export function fallbackArticle(
  html: string | null,
  pageUrl: string
): ExtractedArticle {
  return {
    title: htmlTitle(html) ?? pageUrl,
    author: null,
    siteName: hostnameWithoutWww(pageUrl),
    contentHtml: null,
    excerpt: null,
    wordCount: null,
    readingTimeMinutes: null,
  };
}

export function readingTimeFromWordCount(wordCount: number): number | null {
  if (wordCount <= 0) {
    return null;
  }

  return Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));
}

function resolveRelativeUrls(html: string, baseUrl: string): string {
  const { document } = parseHTML(`<div id="ictl-root">${html}</div>`);
  const root = document.getElementById("ictl-root");
  if (!root) {
    return html;
  }

  for (const anchor of Array.from(root.querySelectorAll("a[href]"))) {
    const href = anchor.getAttribute("href");
    const resolved = resolveHttpUrl(href, baseUrl);
    if (resolved) {
      anchor.setAttribute("href", resolved);
    } else {
      anchor.removeAttribute("href");
    }
  }

  for (const image of Array.from(root.querySelectorAll("img[src]"))) {
    const src = image.getAttribute("src");
    const resolved = resolveHttpUrl(src, baseUrl);
    if (resolved) {
      image.setAttribute("src", resolved);
    } else {
      image.removeAttribute("src");
    }
  }

  return root.innerHTML;
}

function resolveHttpUrl(value: string | null, baseUrl: string): string | null {
  if (!value) {
    return null;
  }

  try {
    const resolved = new URL(value, baseUrl);
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      return null;
    }
    return resolved.href;
  } catch {
    return null;
  }
}

function htmlTitle(html: string | null): string | null {
  if (!html) {
    return null;
  }

  try {
    const { document } = parseHTML(html);
    return firstNonEmpty(document.title) ?? null;
  } catch {
    const match = html.match(/<title[^>]*>([^<]*)<\/title>/i);
    return firstNonEmpty(match?.[1]) ?? null;
  }
}

function textFromHtml(html: string): string {
  try {
    const { document } = parseHTML(`<div>${html}</div>`);
    const text = document.body?.textContent ?? document.textContent ?? "";
    return String(text).trim();
  } catch {
    return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }

  return trimmed.split(/\s+/).length;
}

function firstNonEmpty(
  ...values: Array<string | null | undefined>
): string | undefined {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) {
      return trimmed;
    }
  }

  return undefined;
}
