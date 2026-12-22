"use client";

import { useCallback, useState } from "react";
import { TagEditor } from "./TagEditor";

export function useArchiveTagEditor({
  articleId,
  tags,
  archiveQuery,
}: {
  articleId: string;
  tags: string[];
  archiveQuery: string;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const onPendingChange = useCallback((pending: boolean) => {
    setSaving(pending);
  }, []);

  const trigger = editing ? null : (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
    >
      {tags.length > 0 ? "Edit tags" : "Add tags"}
    </button>
  );

  const panel = editing ? (
    <div className="flex flex-col gap-2">
      <TagEditor
        articleId={articleId}
        tags={tags}
        destination="archive"
        archiveQuery={archiveQuery}
        compact
        onPendingChange={onPendingChange}
      />
      <button
        type="button"
        onClick={() => setEditing(false)}
        disabled={saving}
        className="self-start text-sm text-muted underline-offset-4 hover:text-foreground hover:underline disabled:opacity-60"
      >
        Done
      </button>
    </div>
  ) : null;

  return { trigger, panel };
}
