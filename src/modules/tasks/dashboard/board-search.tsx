"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { Popover } from "@/shared/ui/popover";
import { searchBoard } from "./dashboard-presenter";

// Lists what is on the board and narrows it as you type. A tick is the same Focus moment tick as on the card.
export function BoardSearch() {
  const { ui } = useApp();
  const { state, today, now } = useAppView();
  const { ticked } = useStore(ui.store);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const found = open ? searchBoard(state, today, now, search) : null;

  return (
    <Popover
      label="Search the dashboard"
      buttonClass="btn-ghost"
      panelClass="max-h-[70vh] w-96"
      buttonContent={
        <>
          <Search size={14} /> Search
        </>
      }
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSearch("");
      }}
    >
      {found && (
        <>
          <div className="sticky -top-1 bg-surface py-1">
            <input autoFocus className="field" placeholder="Search tasks on the board" aria-label="Search tasks on the board" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {found.tasks.length === 0 && found.wins.length === 0 && <p className="px-3 py-2 text-sm text-muted">Nothing found.</p>}
          {found.tasks.map((task) => (
            <label key={task.id} className="popover-item">
              <span className="flex items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-done"
                  checked={ticked.includes(task.id)}
                  onChange={(e) => ui.tick(task.id, e.target.checked)}
                />
                <span className="min-w-0 break-words">
                  {task.title}
                  <span className="block text-xs text-muted">
                    {task.category}
                    {task.step && ` · step: ${task.step}`}
                  </span>
                </span>
              </span>
            </label>
          ))}
          {found.wins.map((win) => (
            <div key={win.id} className="px-3 py-2 text-sm break-words">
              {win.title}
              <span className="block text-xs text-muted">{win.category} · Quick win</span>
            </div>
          ))}
        </>
      )}
    </Popover>
  );
}
