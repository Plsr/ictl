import type { Tables, TablesInsert, TablesUpdate } from "@/types/supabase";

export type Article = Tables<"articles">;
export type ArticleInsert = TablesInsert<"articles">;
export type ArticleUpdate = TablesUpdate<"articles">;
export type ArticleStatus = "unread" | "archived";

export type Highlight = Tables<"highlights">;
export type HighlightInsert = TablesInsert<"highlights">;
export type HighlightUpdate = TablesUpdate<"highlights">;

export type QueueArticle = Pick<
  Article,
  | "id"
  | "url"
  | "title"
  | "site_name"
  | "reading_time_minutes"
  | "reading_progress"
  | "created_at"
  | "tags"
>;

export type ReaderHighlight = Pick<
  Highlight,
  "id" | "quote" | "note" | "start_offset" | "end_offset" | "prefix" | "suffix"
>;

export type ArchiveHighlight = Pick<Highlight, "id" | "quote" | "note">;

export type ArchiveArticle = Pick<
  Article,
  | "id"
  | "url"
  | "title"
  | "site_name"
  | "notes"
  | "created_at"
  | "read_at"
  | "tags"
> & {
  highlights: ArchiveHighlight[];
};
