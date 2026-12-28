"use client";

import type { ItemStatus } from "@/modules/tasks/domain/task";
import { canChoose, STATUS_LABELS } from "@/modules/tasks/status-labels";

export const STATUS_STYLES: Record<ItemStatus, string> = {
  open: "border-line text-muted",
  waiting: "border-wait text-wait",
  blocked: "border-alert text-alert",
  done: "border-done text-done",
  wontdo: "border-skip text-skip",
};

export function StatusSelect({
  status,
  label,
  hasSteps = false,
  onChange,
}: {
  status: ItemStatus;
  label: string;
  hasSteps?: boolean; // a task whose status comes from its steps
  onChange: (status: ItemStatus) => void;
}) {
  return (
    <select
      className={`pill shrink-0 cursor-pointer bg-surface ${STATUS_STYLES[status]}`}
      aria-label={label}
      value={status}
      onChange={(event) => onChange(event.target.value as ItemStatus)}
    >
      {(Object.keys(STATUS_LABELS) as ItemStatus[]).map((key) => (
        <option key={key} value={key} disabled={!canChoose(status, key, hasSteps)}>
          {STATUS_LABELS[key]}
        </option>
      ))}
    </select>
  );
}
