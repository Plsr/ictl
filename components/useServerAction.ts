"use client";

import { useCallback, useRef, useState, useTransition } from "react";

type ActionResult = { ok: true } | { ok: false; error: string };

export function useServerAction() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  const run = useCallback(
    (action: () => Promise<ActionResult>, onSuccess?: () => void) => {
      if (lock.current) {
        return;
      }

      lock.current = true;
      setError(null);
      startTransition(async () => {
        try {
          const result = await action();
          if (!result.ok) {
            setError(result.error);
            return;
          }
          onSuccess?.();
        } catch {
          setError("Something went wrong. Please try again.");
        } finally {
          lock.current = false;
        }
      });
    },
    [startTransition],
  );

  return { isPending, error, setError, run };
}
