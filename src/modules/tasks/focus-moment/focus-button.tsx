"use client";

import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp, useStore } from "@/shared/composition/app-provider";
import { Popover } from "@/shared/ui/popover";

// Starts Focus moment on the ticked tasks, and ends it.
export function FocusButton({ tasks }: { tasks: { id: string; title: string }[] }) {
  const { ui } = useApp();
  const on = useStore(ui.store).focus !== null;
  const [open, setOpen] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);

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
    <Popover
      label="Focus moment"
      buttonClass="btn-ghost"
      buttonContent={
        <>
          <Eye size={14} /> Focus moment
        </>
      }
      open={open}
      onOpenChange={setOpen}
    >
      <p className="px-3 py-2 text-xs text-muted">Tick the tasks to focus on. Tick none for all of them.</p>
      {tasks.map((task) => (
        <label key={task.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-sm hover:bg-white/5">
          <input
            type="checkbox"
            checked={ticked.includes(task.id)}
            onChange={(e) => setTicked(e.target.checked ? [...ticked, task.id] : ticked.filter((id) => id !== task.id))}
          />
          <span className="min-w-0 break-words">{task.title}</span>
        </label>
      ))}
      <button
        type="button"
        className="btn-done mt-1 w-full"
        onClick={() => {
          // A ticked task may have left the board since.
          ui.startFocus(ticked.filter((id) => tasks.some((t) => t.id === id)));
          setOpen(false);
        }}
      >
        Start
      </button>
    </Popover>
  );
}
