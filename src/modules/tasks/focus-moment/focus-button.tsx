"use client";

import { Eye, EyeOff } from "lucide-react";
import { useEffect } from "react";
import { useApp, useStore } from "@/shared/composition/app-provider";
import { tickedOnBoard } from "./focus-moment";

// Starts Focus moment on the tasks ticked on their cards, and ends it.
export function FocusButton({ tasks }: { tasks: { id: string }[] }) {
  const { ui } = useApp();
  const { focus, ticked } = useStore(ui.store);
  const on = focus !== null;
  const chosen = tickedOnBoard(ticked, tasks);

  useEffect(() => {
    if (!on) return;
    const onKey = (event: KeyboardEvent) => {
      // Windows and boxes being typed in use Escape for themselves.
      const taken = document.querySelector('[role="dialog"]') || (event.target as Element).matches("input, textarea, select");
      if (event.key === "Escape" && !event.defaultPrevented && !taken) ui.endFocus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [on, ui]);

  if (on) {
    return (
      <button type="button" className="btn-done" title="Or press Esc" onClick={ui.endFocus}>
        <EyeOff size={14} /> Exit focus
      </button>
    );
  }

  return (
    <>
      <button type="button" className="btn-ghost" title="Focuses on the ticked tasks, or on all when none is ticked" onClick={() => ui.startFocus(chosen)}>
        <Eye size={14} /> Focus moment
      </button>
      {chosen.length > 0 && (
        <button type="button" className="btn-ghost" onClick={ui.clearTicks}>
          Clear selection
        </button>
      )}
    </>
  );
}
