"use client";

import { ChevronDown, ChevronRight, MessageSquare, MoreHorizontal } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { GROUP_LABELS, type Group } from "@/modules/tasks/domain/groups";
import { STATUS_LABELS } from "@/modules/tasks/status-labels";
import { STATUS_STYLES, StatusSelect } from "@/modules/tasks/status-select";
import { TimePicker } from "@/modules/tasks/time-picker";
import { useApp } from "@/shared/composition/app-provider";
import { Popover } from "@/shared/ui/popover";
import { Switch } from "@/shared/ui/switch";
import type { BacklogRow, BacklogSection, Inside } from "./backlog-presenter";

export const other = (group: Group): Group => (group === "extra" ? "focus" : "extra");

export function Row({
  row,
  section,
  selected,
  onSelect,
}: {
  row: BacklogRow;
  section: BacklogSection;
  selected: boolean;
  onSelect: (on: boolean) => void;
}) {
  const { app, ui } = useApp();
  const done = row.status === "done";
  const [open, setOpen] = useState(false);
  const show = () => ui.openPanel({ taskId: row.taskId, stepId: row.stepId });
  const onDashboard = (on: boolean) => void app.dispatch({ type: on ? "task.pickUp" : "task.putBack", taskId: row.taskId });

  // The whole row opens the window, apart from its own controls.
  function openFromRow(event: MouseEvent) {
    if (!(event.target as Element).closest("button, input, select, a, label, .popover")) show();
  }

  return (
    <li className="group cursor-pointer px-3 py-2 text-sm hover:bg-white/[0.03]" onClick={openFromRow}>
      <div className="flex min-w-0 items-center gap-2">
        {section === "tasks" && <Chevron open={open} title={row.title} onToggle={() => setOpen(!open)} />}
        {section === "steps" && !done && (
          <input
            type="checkbox"
            className="shrink-0 accent-ready"
            aria-label={`Select ${row.title}`}
            title="Select to set a time or make a task"
            checked={selected}
            onChange={(e) => onSelect(e.target.checked)}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <button type="button" className={`min-w-0 cursor-pointer text-left break-words hover:underline ${done ? "text-muted line-through" : ""}`} onClick={show}>
            {row.title}
          </button>
          {section === "tasks" && (
            <span className="pill border-line text-muted tabular-nums">
              {row.stepsDone}/{row.steps} steps
            </span>
          )}
          {row.assigned && row.taskTitle && (
            <button
              type="button"
              className="pill max-w-48 cursor-pointer border-line text-muted hover:text-ink"
              title={`Part of ${row.taskTitle}`}
              onClick={() => ui.openPanel({ taskId: row.taskId, stepId: null })}
            >
              <span className="truncate">{row.taskTitle}</span>
            </button>
          )}
          {row.when && <span className={`pill ${row.due ? "border-wait/60 text-wait" : "border-line text-muted"}`}>{row.when}</span>}
          {row.repeats && <span className="text-xs text-muted">repeats</span>}
          {row.idle !== null && <span className="pill border-wait/60 text-wait">Idle {row.idle}d</span>}
          {row.comments > 0 && (
            <span className="inline-flex items-center gap-1 text-xs text-muted" title={`${row.comments} ${row.comments === 1 ? "comment" : "comments"}`}>
              <MessageSquare size={12} />
              {row.comments}
            </span>
          )}
          {row.reason && !done && (
            <span className={`max-w-56 truncate text-xs ${row.status === "blocked" ? "text-alert" : "text-wait"}`} title={row.reason}>
              {row.reason}
            </span>
          )}
          {done && <span className="text-xs text-muted">{row.doneOn}</span>}
        </div>
        {section === "steps" && !done && (
          <TimePicker
            label={`Time for ${row.title}`}
            value={row.minutes}
            quiet
            onPick={(minutes) => void app.dispatch({ type: "tasks.setMinutes", items: [{ taskId: row.taskId, stepId: row.stepId }], minutes })}
          />
        )}
        {row.task && !done ? (
          <span className={`pill shrink-0 ${STATUS_STYLES[row.status]}`} title="Comes from its steps">
            {STATUS_LABELS[row.status]}
          </span>
        ) : (
          <StatusSelect
            status={row.status}
            label={`Status of ${row.title}`}
            onChange={(status) => void app.dispatch({ type: "tasks.setStatus", taskId: row.taskId, stepId: row.stepId, status })}
          />
        )}
        {!done && row.switchable && <Switch on={row.picked} label={`On Dashboard: ${row.title}`} text="On Dashboard" onChange={onDashboard} />}
        {!done && !row.switchable && row.picked && <span className="pill shrink-0 border-ready/60 text-ready">• On Dashboard</span>}
        <RowMenu row={row} />
      </div>
      {open && <InsideList taskId={row.taskId} items={row.inside} />}
    </li>
  );
}

function RowMenu({ row }: { row: BacklogRow }) {
  const { app } = useApp();
  const [open, setOpen] = useState(false);
  const move = other(row.group);

  return (
    <Popover
      label={`More for ${row.title}`}
      buttonClass="btn-icon"
      buttonContent={<MoreHorizontal size={14} />}
      align="right"
      open={open}
      onOpenChange={setOpen}
    >
      {!row.assigned && (
        <button
          type="button"
          className="popover-item"
          onClick={() => {
            setOpen(false);
            void app.dispatch({ type: "tasks.setGroup", taskIds: [row.taskId], group: move });
          }}
        >
          Move to {GROUP_LABELS[move]}
        </button>
      )}
      <button
        type="button"
        className="popover-item text-alert"
        title="⌘Z brings it back"
        onClick={() => {
          setOpen(false);
          void app.dispatch(row.stepId ? { type: "step.delete", taskId: row.taskId, stepId: row.stepId } : { type: "task.delete", taskId: row.taskId });
        }}
      >
        Delete
      </button>
    </Popover>
  );
}

function Chevron({ open, title, onToggle }: { open: boolean; title: string; onToggle: () => void }) {
  return (
    <button type="button" className="btn-icon shrink-0 p-0.5" aria-expanded={open} aria-label={`Show what is in ${title}`} onClick={onToggle}>
      {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
    </button>
  );
}

// The cards of a task; one that is a task itself opens further and can be picked up alone.
function InsideList({ taskId, items }: { taskId: string; items: Inside[] }) {
  const { app, ui } = useApp();
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <ul className="mt-1 ml-3 space-y-1 border-l border-line pl-3">
      {items.map((item) => (
        <li key={item.id}>
          <div className="flex min-w-0 items-center gap-2">
            {item.task && <Chevron open={openId === item.id} title={item.title} onToggle={() => setOpenId(openId === item.id ? null : item.id)} />}
            <button
              type="button"
              className={`min-w-0 flex-1 cursor-pointer text-left break-words hover:underline ${item.done ? "text-muted line-through" : ""} ${item.task ? "font-medium" : ""}`}
              onClick={() => ui.openPanel(item.task ? { taskId: item.task.id, stepId: null } : { taskId, stepId: item.id })}
            >
              {item.title}
            </button>
            {item.task && (
              <>
                <span className="text-xs whitespace-nowrap text-muted tabular-nums">
                  {item.task.done}/{item.task.total} steps
                </span>
                {!item.done && (
                  <Switch
                    on={item.task.picked}
                    label={`On Dashboard: ${item.title}`}
                    text="On Dashboard"
                    onChange={(on) => void app.dispatch({ type: on ? "task.pickUp" : "task.putBack", taskId: item.task!.id })}
                  />
                )}
              </>
            )}
          </div>
          {item.task && openId === item.id && <InsideList taskId={item.task.id} items={item.task.inside} />}
        </li>
      ))}
    </ul>
  );
}
