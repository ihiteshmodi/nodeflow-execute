"use client";

import type { ItemStatus } from "@/modules/tasks/domain/task";

export const STATUS_LABELS: Record<ItemStatus, string> = { open: "Open", waiting: "Waiting", blocked: "Blocked", done: "Done" };
export const STATUS_STYLES: Record<ItemStatus, string> = {
  open: "border-line text-muted",
  waiting: "border-wait text-wait",
  blocked: "border-alert text-alert",
  done: "border-done text-done",
};

export function StatusSelect({ status, label, onChange }: { status: ItemStatus; label: string; onChange: (status: ItemStatus) => void }) {
  return (
    <select
      className={`pill shrink-0 cursor-pointer bg-surface ${STATUS_STYLES[status]}`}
      aria-label={label}
      value={status}
      onChange={(event) => onChange(event.target.value as ItemStatus)}
    >
      {(Object.keys(STATUS_LABELS) as ItemStatus[]).map((key) => (
        // A done item has to be opened again before it can be held up.
        <option key={key} value={key} disabled={status === "done" && (key === "waiting" || key === "blocked")}>
          {STATUS_LABELS[key]}
        </option>
      ))}
    </select>
  );
}
