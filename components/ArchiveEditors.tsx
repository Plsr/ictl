"use client";

import { ArchiveNoteEditor } from "./ArchiveNoteEditor";
import { useArchiveTagEditor } from "./ArchiveTagEditor";

export function ArchiveEditors({
  articleId,
  notes,
  tags,
  archiveQuery,
}: {
  articleId: string;
  notes: string | null;
  tags: string[];
  archiveQuery: string;
}) {
  const { trigger, panel } = useArchiveTagEditor({
    articleId,
    tags,
    archiveQuery,
  });

  return (
    <ArchiveNoteEditor
      articleId={articleId}
      notes={notes}
      beside={trigger}
      below={panel}
    />
  );
}
