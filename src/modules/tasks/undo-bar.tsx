"use client";

import { Undo2 } from "lucide-react";
import { useApp, useAppView } from "@/shared/composition/app-provider";

// Offers to take back the last change until the next one is made.
export function UndoBar() {
  const { app } = useApp();
  const { state, ready } = useAppView();
  if (!ready || !state.undo) return null;

  return (
    <div role="status" className="fixed bottom-4 left-1/2 z-50 flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2 text-sm shadow-2xl shadow-black/60">
      <span className="min-w-0 truncate">{state.undo.label}</span>
      <button type="button" className="btn-done shrink-0" onClick={() => void app.dispatch({ type: "undo" })}>
        <Undo2 size={14} /> Undo
      </button>
    </div>
  );
}
