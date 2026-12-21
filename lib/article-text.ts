import { parseHTML } from "linkedom";
import { plainText } from "./highlight-dom";

const ROOT_ID = "ictl-article-root";

/** Plain text of sanitized article HTML, using the same walk as the reader. */
export function plainTextFromHtml(html: string): string {
  const { document } = parseHTML(`<div id="${ROOT_ID}"></div>`);
  const root = document.getElementById(ROOT_ID);
  if (!root) {
    return "";
  }

  root.innerHTML = html;
  return plainText(root);
}
