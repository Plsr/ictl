import type { QueueArticle } from "@/types/database";

export type SaveOnceResult =
  | { ok: true; article: QueueArticle }
  | { ok: false; error: string };

const completed = new Map<string, SaveOnceResult>();
const inflight = new Map<string, Promise<SaveOnceResult>>();

/**
 * Deduplicate the quick-save Server Action across React Strict Mode remounts.
 * Successful results are reused; failures can be retried.
 */
export function saveArticleOnce(
  url: string,
  save: (url: string) => Promise<SaveOnceResult>,
): Promise<SaveOnceResult> {
  const done = completed.get(url);
  if (done?.ok) {
    return Promise.resolve(done);
  }

  const pending = inflight.get(url);
  if (pending) {
    return pending;
  }

  const request = save(url)
    .then((result) => {
      if (result.ok) {
        completed.set(url, result);
      }
      return result;
    })
    .finally(() => {
      inflight.delete(url);
    });

  inflight.set(url, request);
  return request;
}
