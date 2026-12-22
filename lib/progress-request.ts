import { z } from "zod";

const articleIdSchema = z.uuid();

export function parseArticleId(id: string): string | null {
  const parsed = articleIdSchema.safeParse(id);
  return parsed.success ? parsed.data : null;
}

export function parseProgressValue(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return null;
  }
  if (value < 0 || value > 100) {
    return null;
  }
  return value;
}

export function parseProgressBody(body: unknown): number | null {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return null;
  }
  if (!("progress" in body)) {
    return null;
  }
  return parseProgressValue((body as { progress: unknown }).progress);
}

export function parseProgressJson(raw: string): number | null {
  try {
    return parseProgressBody(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}
