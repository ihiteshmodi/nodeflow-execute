"use client";

import { Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { REPEAT_OPTIONS, repeatRule, type RepeatOption } from "@/modules/tasks/backlog/repeat-options";
import { GROUP_LABELS } from "@/modules/tasks/domain/groups";
import { formatMinutes } from "@/modules/tasks/domain/minutes";
import { isClosed, type ItemStatus } from "@/modules/tasks/domain/task";
import { StatusSelect } from "@/modules/tasks/status-select";
import { TimePicker } from "@/modules/tasks/time-picker";
import { useApp, useAppView } from "@/shared/composition/app-provider";
import { addDays } from "@/shared/calendar/calendar-day";
import { DayToggles } from "@/shared/ui/day-toggles";
import { Popover } from "@/shared/ui/popover";
import { Switch } from "@/shared/ui/switch";
import { useDraft } from "./use-draft";
import { moveTargets, moveToNewTask, moveToTask, newTaskName, type WindowView } from "./window-presenter";

function Setting({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
      <span className="text-xs text-muted">{label}</span>
      {children}
    </div>
  );
}

// Every setting of what is open. `category` belongs to the text's draft, so both save together.
export function DetailsColumn({ view, category }: { view: WindowView; category: ReactNode }) {
  const { app, ui } = useApp();
  const { mode, taskId, stepId } = view;
  const isStep = mode === "step";

  return (
    <aside className="min-w-0 space-y-3 border-line text-sm md:border-l md:pl-4" aria-label="Details">
      <h3 className="text-sm font-semibold">Details</h3>
      {mode === "task" ? (
        <Setting label="Status">
          <StatusSelect
            status={view.status}
            label="Status"
            hasSteps={view.steps.length > 0}
            onChange={(status) => void app.dispatch({ type: "tasks.setStatus", taskId, stepId: null, status })}
          />
          {view.done && (
            <button type="button" className="btn-ghost py-0.5 text-xs" onClick={() => void app.dispatch({ type: "task.reopen", taskId })}>
              Reopen
            </button>
          )}
          {!view.done && view.steps.length === 0 && (
            <button type="button" className="btn-done py-0.5 text-xs" onClick={() => void app.dispatch({ type: "task.finish", taskId })}>
              Mark done
            </button>
          )}
        </Setting>
      ) : (
        <Status view={view} />
      )}

      {!isStep && category}
      {!isStep && (
        <Setting label="Pool">
          <div className="flex rounded-lg border border-line p-0.5" role="group" aria-label="Pool">
            {(["focus", "extra"] as const).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={view.group === key}
                className={`cursor-pointer rounded-md px-2 py-0.5 text-xs ${view.group === key ? "bg-done font-medium text-black" : "text-muted hover:text-ink"}`}
                onClick={() => void app.dispatch({ type: "tasks.setGroup", taskIds: [taskId], group: key })}
              >
                {GROUP_LABELS[key]}
              </button>
            ))}
          </div>
        </Setting>
      )}
      <Setting label={mode === "task" ? "Time left" : "Time estimate"}>
        {mode === "task" ? (
          <span className="text-xs text-muted">{view.totalMinutes ? `${formatMinutes(view.totalMinutes)} across steps` : "Set on each step"}</span>
        ) : (
          <TimePicker label="Time estimate" value={view.minutes} onPick={(minutes) => void app.dispatch({ type: "tasks.setMinutes", items: [{ taskId, stepId }], minutes })} />
        )}
      </Setting>
      {!isStep && !view.done && <Schedule view={view} />}
      {!isStep && (
        <Setting label="Dashboard">
          <Switch
            on={view.picked}
            label="On Dashboard"
            text="On Dashboard"
            disabled={view.done}
            onChange={(on) => void app.dispatch({ type: on ? "task.pickUp" : "task.putBack", taskId })}
          />
        </Setting>
      )}
      {isStep && <StepLinks view={view} />}
      {mode === "single" && !view.done && (
        <Setting label="Type">
          <button type="button" className="btn-ghost py-0.5 text-xs" title="It can then hold steps of its own" onClick={() => void app.dispatch({ type: "task.fromStep", taskId })}>
            Make it a task
          </button>
        </Setting>
      )}
      {mode !== "task" && !view.done && !isClosed(view.status) && <MoveToTask view={view} />}

      {view.section && !isStep && <p className="text-xs break-words text-muted">From section: {view.section}</p>}
      {view.parent && !isStep && (
        <Setting label="Inside">
          <button type="button" className="min-w-0 cursor-pointer text-xs break-words underline" onClick={() => ui.openInside({ taskId: view.parent!.id, stepId: null })}>
            {view.parent.title}
          </button>
          <button type="button" className="btn-ghost py-0.5 text-xs" onClick={() => void app.dispatch({ type: "step.release", taskId: view.parent!.id, stepId: view.parent!.cardId })}>
            Take out
          </button>
        </Setting>
      )}

      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        {isStep ? (
          <>
            <button
              type="button"
              className="btn-ghost py-1 text-xs"
              title="List it in the backlog as a loose step"
              onClick={() => void app.dispatch({ type: "step.release", taskId, stepId: stepId! }).then((gone) => gone && ui.openPanel(null))}
            >
              Remove from task
            </button>
            <button
              type="button"
              className="btn-ghost ml-auto py-1 text-xs text-alert"
              onClick={() => {
                if (!window.confirm(`Delete the step "${view.title}"?`)) return;
                void app.dispatch({ type: "step.delete", taskId, stepId: stepId! }).then((gone) => gone && ui.backTo({ taskId, stepId: null }));
              }}
            >
              <Trash2 size={14} /> Delete step
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn-ghost ml-auto py-1 text-xs text-alert"
            onClick={() => {
              if (window.confirm(`Delete "${view.title}"?`)) void app.dispatch({ type: "task.delete", taskId });
            }}
          >
            <Trash2 size={14} /> Delete {mode === "task" ? "task" : "step"}
          </button>
        )}
      </div>
    </aside>
  );
}

// Puts this step at the end of a task that already exists.
function MoveToTask({ view }: { view: WindowView }) {
  const { app, ui } = useApp();
  const { state } = useAppView();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const targets = open ? moveTargets(state, view.taskId, search) : [];
  const name = open ? newTaskName(state, view.title, search) : null;
  const label = view.mode === "step" ? "Move to another task" : "Move to task";

  async function move(targetId: string) {
    setOpen(false);
    // The item's own window may be gone afterwards, so the task it landed in opens.
    if (await app.dispatch(moveToTask(app.store.get().state, targetId, view.taskId, view.stepId))) ui.openPanel({ taskId: targetId, stepId: null });
  }

  async function create(title: string) {
    setOpen(false);
    if (!(await app.dispatch(moveToNewTask(view.taskId, view.stepId, title)))) return;
    const { tasks } = app.store.get().state;
    ui.openPanel({ taskId: tasks[tasks.length - 1].id, stepId: null });
  }

  return (
    <Setting label="Task">
      <Popover label={label} buttonClass="btn-ghost py-0.5 text-xs" buttonContent={label} align="right" open={open} onOpenChange={setOpen}>
        <input autoFocus className="field mb-1" placeholder="Search tasks" aria-label="Search tasks" value={search} onChange={(e) => setSearch(e.target.value)} />
        {targets.length === 0 && !name && <p className="px-3 py-2 text-sm text-muted">No task found.</p>}
        {targets.map((task) => (
          <button key={task.id} type="button" className="popover-item break-words" onClick={() => void move(task.id)}>
            <span>{task.title}</span>
            <span className="text-xs text-muted">{task.category}</span>
          </button>
        ))}
        {name && (
          <button type="button" className="popover-item border-t border-line break-words text-done" onClick={() => void create(name)}>
            + Create task &ldquo;{name}&rdquo; and move this step into it
          </button>
        )}
      </Popover>
    </Setting>
  );
}

// Status with, while something holds it up, the reason.
function Status({ view }: { view: WindowView }) {
  const { app } = useApp();
  const { taskId, stepId, status } = view;
  const held = status === "waiting" || status === "blocked";
  const set = (next: ItemStatus, note?: string) => app.dispatch({ type: "tasks.setStatus", taskId, stepId, status: next, note });
  const { values, change, commit } = useDraft({ reason: view.reason }, ({ reason }) => (held ? set(status, reason) : Promise.resolve(true)));

  return (
    <div className="space-y-2">
      <Setting label="Status">
        <StatusSelect status={status} label="Status" onChange={(next) => void set(next, held ? values.reason : undefined)} />
      </Setting>
      {held && (
        <input
          className="field py-1.5 text-xs"
          aria-label={status === "blocked" ? "Why it is blocked" : "What it is waiting on"}
          placeholder={status === "blocked" ? "Why is it blocked?" : "Waiting on what?"}
          value={values.reason}
          onChange={(e) => change({ reason: e.target.value })}
          onBlur={() => void commit()}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
      )}
    </div>
  );
}

function Schedule({ view }: { view: WindowView }) {
  const { app } = useApp();
  const { today, taskId } = view;
  const { scheduledFor, repeat, days, monthDay } = view.schedule;
  // A choice that still needs a day is kept here until one is picked.
  const [pending, setPending] = useState<RepeatOption | null>(null);
  const [picking, setPicking] = useState(false);
  const [shown, setShown] = useState(false);
  const option = pending ?? repeat;
  const tomorrow = addDays(today, 1);
  const other = scheduledFor !== null && scheduledFor !== today && scheduledFor !== tomorrow;

  const save = (date: string | null, next: RepeatOption, choice: { days: number[]; monthDay: number }) => {
    setPending(null);
    void app.dispatch({ type: "task.schedule", taskId, scheduledFor: date, repeat: repeatRule(next, choice, today) });
  };
  const chip = (on: boolean) => `pill cursor-pointer ${on ? "border-ready bg-ready/20" : "border-line text-muted"}`;

  // Most items have no date, so the controls stay out of the way until asked for.
  if (!shown && scheduledFor === null && repeat === "none") {
    return (
      <Setting label="Date and repeat">
        <button type="button" className="cursor-pointer text-xs text-muted underline hover:text-ink" onClick={() => setShown(true)}>
          Schedule
        </button>
      </Setting>
    );
  }

  return (
    <div className="space-y-2">
      <Setting label="Date">
        <div className="flex flex-wrap gap-1">
          <button type="button" aria-pressed={scheduledFor === today} className={chip(scheduledFor === today)} onClick={() => save(scheduledFor === today ? null : today, repeat, { days, monthDay })}>
            Today
          </button>
          <button type="button" aria-pressed={scheduledFor === tomorrow} className={chip(scheduledFor === tomorrow)} onClick={() => save(scheduledFor === tomorrow ? null : tomorrow, repeat, { days, monthDay })}>
            Tomorrow
          </button>
          <button type="button" aria-pressed={other} className={chip(other)} onClick={() => setPicking(!picking)}>
            {other ? scheduledFor : "Pick date"}
          </button>
        </div>
      </Setting>
      {picking && (
        <input
          type="date"
          className="field py-1.5 text-xs"
          aria-label="Scheduled date"
          min={today}
          defaultValue={scheduledFor ?? ""}
          onChange={(e) => e.target.value >= today && save(e.target.value, repeat, { days, monthDay })}
        />
      )}
      <Setting label="Repeat">
        <select
          className="pill cursor-pointer border-line bg-surface"
          aria-label="Repeat"
          value={option}
          onChange={(e) => {
            const next = e.target.value as RepeatOption;
            if ((next === "days" || next === "weekly") && days.length === 0) setPending(next);
            else save(scheduledFor, next, { days, monthDay });
          }}
        >
          {REPEAT_OPTIONS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Setting>
      {(option === "days" || option === "weekly") && (
        <DayToggles
          value={days}
          onChange={(next) => {
            const chosen = option === "weekly" ? next.filter((d) => !days.includes(d)) : next;
            if (chosen.length) save(scheduledFor, option, { days: chosen, monthDay });
            else setPending(option);
          }}
        />
      )}
      {option === "monthly" && (
        <Setting label="Day of month">
          <input
            key={monthDay}
            type="number"
            min={1}
            max={31}
            className="field w-20 py-1 text-xs"
            aria-label="Day of month"
            defaultValue={monthDay}
            onBlur={(e) => Number(e.target.value) !== monthDay && save(scheduledFor, "monthly", { days, monthDay: Number(e.target.value) })}
          />
        </Setting>
      )}
    </div>
  );
}

// How this step hangs on the others.
function StepLinks({ view }: { view: WindowView }) {
  const { app } = useApp();
  const { taskId, stepId } = view;

  return (
    <>
      <Setting label="Needs earlier steps done">
        <Switch on={view.strict} label="Needs earlier steps done" onChange={(strict) => void app.dispatch({ type: "step.setStrict", taskId, stepId: stepId!, strict })} />
      </Setting>
      {view.comesAfter.length > 0 && (
        <fieldset className="min-w-0 space-y-1">
          <legend className="text-xs text-muted">Comes after</legend>
          {view.comesAfter.map((other) => (
            <label key={other.id} className="flex min-w-0 cursor-pointer items-start gap-2 text-xs">
              <input
                type="checkbox"
                className="mt-0.5 shrink-0 accent-done"
                checked={other.checked}
                onChange={(event) => void app.dispatch({ type: event.target.checked ? "step.connect" : "step.disconnect", taskId, from: other.id, to: stepId! })}
              />
              <span className="min-w-0 break-words">{other.title}</span>
            </label>
          ))}
        </fieldset>
      )}
    </>
  );
}
