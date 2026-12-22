"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pendingSave } from "./window-presenter";

// What is typed, until it is saved. It saves on leaving a box, and again if the window closes first.
export function useDraft<T extends object>(saved: T, save: (next: T, saved: T) => Promise<boolean>) {
  const [edits, setEdits] = useState<Partial<T>>({});
  const latest = useRef({ saved, edits, save });
  const sent = useRef("");

  useEffect(() => {
    latest.current = { saved, edits, save };
  });

  const commit = useCallback((extra?: Partial<T>): Promise<boolean> => {
    const { saved, edits, save } = latest.current;
    const next = pendingSave<T>(saved, { ...edits, ...extra });
    const key = JSON.stringify(next);
    if (!next || key === sent.current) return Promise.resolve(true);
    sent.current = key;
    return save(next, saved).then((ok) => {
      sent.current = "";
      // Anything typed since stays in the box.
      if (ok) setEdits((current) => Object.fromEntries(Object.entries(current).filter(([k, v]) => v !== next[k as keyof T])) as Partial<T>);
      return ok;
    });
  }, []);

  useEffect(
    () => () => {
      void commit();
    },
    [commit],
  );

  return {
    values: { ...saved, ...edits },
    change: (changes: Partial<T>) => setEdits((current) => ({ ...current, ...changes })),
    commit,
  };
}
