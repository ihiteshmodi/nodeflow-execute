"use client";

import { ArrowRightLeft, Check, ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { addDays } from "@/shared/calendar/calendar-day";
import { GROUP_LABELS, type Group } from "@/modules/tasks/domain/groups";
import { formatMinutes, PRESET_MINUTES } from "@/modules/tasks/domain/minutes";
import { GroupSwitch } from "@/modules/tasks/group-switch";
import { TimePicker } from "@/modules/tasks/time-picker";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { DayToggles } from "@/shared/ui/day-toggles";
import { presentBacklog, type BacklogRow, type BacklogSection, type Inside, type Membership } from "./backlog-presenter";
import { REPEAT_OPTIONS, repeatRule, type RepeatOption } from "./repeat-options";

const other = (group: Group): Group => (group === "extra" ? "focus" : "extra");

export function BacklogView() {
  const { app, ui } = useApp();
  const { state, today } = useAppView();
  const { group } = useStore(ui.store);
  const [section, setSection] = useState<BacklogSection>("steps");
  const [category, setCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [done, setDone] = useState(false);
  const [membership, setMembership] = useState<Membership>("all");
  const [taskId, setTaskId] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [taskName, setTaskName] = useState("");
  const view = presentBacklog(state, today, { section, group, membership, taskId, category, search, done });
  // The selection survives a change of filter; steps since finished or gone drop out of it.
  const open = presentBacklog(state, today, { section: "steps" }).groups.flatMap((g) => g.rows);
  const selected = chosen.flatMap((key) => open.filter((row) => row.key === key));
  const shownRows = view.groups.flatMap((g) => g.rows);
  const total = view.categories.reduce((sum, c) => sum + c.count, 0);
  const chip = (on: boolean) => `pill cursor-pointer ${on ? "border-ready bg-ready/20" : "border-line text-muted"}`;

  async function make() {
    if (!(await app.dispatch({ type: "task.make", sourceIds: selected.map((row) => row.taskId), title: taskName }))) return;
    setChosen([]);
    setTaskName("");
  }

  async function setTime(minutes: number | null) {
    const items = selected.map(({ taskId: id, stepId }) => ({ taskId: id, stepId }));
    if (await app.dispatch({ type: "tasks.setMinutes", items, minutes })) setChosen([]);
  }

  function show(next: BacklogSection) {
    setSection(next);
    setCategory(null);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-5">
      <h1 className="text-lg font-semibold">Backlog</h1>
      <GroupSwitch />
      <div className="flex gap-2" role="group" aria-label="Sections">
        <button type="button" aria-pressed={section === "steps"} className={section === "steps" ? "btn-done" : "btn-ghost"} onClick={() => show("steps")}>
          Steps
        </button>
        <button type="button" aria-pressed={section === "tasks"} className={section === "tasks" ? "btn-done" : "btn-ghost"} onClick={() => show("tasks")}>
          Tasks
        </button>
      </div>
      <p className="text-sm text-muted">
        {section === "steps" ? "Every single action. Tick some to set how long they take, or loose ones to make a task." : "Named results, each made of one or more steps."}
      </p>
      {section === "steps" && <AddStepForm categories={[...new Set(state.tasks.map((t) => t.category))].sort()} />}

      {section === "steps" && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="In a task or not">
          {(
            [
              ["all", "All"],
              ["free", "Not in a task"],
              ["tasked", "In a task"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={membership === key}
              className={chip(membership === key)}
              onClick={() => {
                setMembership(key);
                setTaskId("");
                setCategory(null);
              }}
            >
              {label}
            </button>
          ))}
          {membership === "tasked" && (
            <select
              className="field w-auto max-w-xs py-1"
              aria-label="Which task"
              value={taskId}
              onChange={(e) => {
                setTaskId(e.target.value);
                setCategory(null);
              }}
            >
              <option value="">Any task</option>
              {view.tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input className="field max-w-xs" placeholder="Search" aria-label={`Search ${section}`} value={search} onChange={(e) => setSearch(e.target.value)} />
        <button type="button" aria-pressed={!done} className={chip(!done)} onClick={() => setDone(false)}>
          Open
        </button>
        <button type="button" aria-pressed={done} className={chip(done)} onClick={() => setDone(true)}>
          Finished
        </button>
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Categories">
        <button type="button" aria-pressed={category === null} className={chip(category === null)} onClick={() => setCategory(null)}>
          All · {total}
        </button>
        {view.categories.map((c) => (
          <button key={c.name} type="button" aria-pressed={category === c.name} className={chip(category === c.name)} onClick={() => setCategory(c.name)}>
            {c.name} · {c.count}
          </button>
        ))}
      </div>

      {section === "steps" && selected.length > 0 && (
        <div className="card sticky top-18 z-10 space-y-2 border-ready p-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Set the time of the selected steps">
            <span className="text-sm">{selected.length} selected · takes</span>
            {PRESET_MINUTES.map((minutes) => (
              <button key={minutes} type="button" className="btn-ghost py-1" onClick={() => void setTime(minutes)}>
                {formatMinutes(minutes)}
              </button>
            ))}
            <TimePicker label="Another time for the selected steps" value={null} onPick={(minutes) => void setTime(minutes)} />
            <button type="button" className="btn-ghost ml-auto py-1" onClick={() => setChosen([])}>
              Clear selection
            </button>
          </div>
          {selected.every((row) => row.stepId === null) && (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void make();
              }}
            >
              <input className="field max-w-sm flex-1" placeholder="Task name: the result you want" aria-label="Task name" value={taskName} onChange={(e) => setTaskName(e.target.value)} />
              <button type="submit" className="btn-done" disabled={!taskName.trim()}>
                Make a task
              </button>
            </form>
          )}
        </div>
      )}

      {section === "steps" && !done && shownRows.length > 0 && (
        <label className="flex cursor-pointer items-center gap-2 px-3 text-sm text-muted">
          <input
            type="checkbox"
            className="accent-ready"
            checked={shownRows.every((row) => chosen.includes(row.key))}
            onChange={(e) => {
              const keys = shownRows.map((row) => row.key);
              setChosen(e.target.checked ? [...new Set([...chosen, ...keys])] : chosen.filter((key) => !keys.includes(key)));
            }}
          />
          Select all {shownRows.length} shown
        </label>
      )}

      {view.groups.length === 0 && <p className="text-sm text-muted">Nothing here.</p>}
      {view.groups.map((block) => (
        <section key={block.category} aria-label={block.category} className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-muted">
              {block.category} ({block.rows.length})
            </h2>
            <button
              type="button"
              className="btn-ghost ml-auto py-0.5 text-xs text-muted"
              title={`Every item in ${block.category}, unless moved on its own`}
              onClick={() => void app.dispatch({ type: "category.setGroup", category: block.category, group: other(block.group) })}
            >
              <ArrowRightLeft size={12} /> Move category to {GROUP_LABELS[other(block.group)]}
            </button>
          </div>
          <ul className="card divide-y divide-line">
            {block.rows.map((row) => (
              <Row
                key={row.key}
                row={row}
                section={section}
                done={done}
                selected={chosen.includes(row.key)}
                // Ticking order is the order the steps are done in.
                onSelect={(on) => setChosen(on ? [...chosen, row.key] : chosen.filter((key) => key !== row.key))}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Row({
  row,
  section,
  done,
  selected,
  onSelect,
}: {
  row: BacklogRow;
  section: BacklogSection;
  done: boolean;
  selected: boolean;
  onSelect: (on: boolean) => void;
}) {
  const { app, ui } = useApp();
  const inTask = row.stepId !== null; // a step listed under its task; it is worked on from the task
  const loose = section === "steps" && !inTask;
  const on = (type: "task.pickUp" | "task.putBack" | "task.finish" | "task.reopen" | "task.delete") => void app.dispatch({ type, taskId: row.taskId });
  const tick = (type: "step.finish" | "step.reopen" | "step.delete") => void app.dispatch({ type, taskId: row.taskId, stepId: row.stepId! });
  const move = other(row.group);
  const [open, setOpen] = useState(false);

  return (
    <li className="px-3 py-2 text-sm">
      <div className="flex items-center gap-3">
      {section === "tasks" && <Chevron open={open} title={row.title} onToggle={() => setOpen(!open)} />}
      {section === "steps" && !done && (
        <input
          type="checkbox"
          className="accent-ready"
          aria-label={`Select ${row.title}`}
          title="Select to set a time or make a task"
          checked={selected}
          onChange={(e) => onSelect(e.target.checked)}
        />
      )}
      <button type="button" className="min-w-0 flex-1 cursor-pointer text-left break-words hover:underline" onClick={() => ui.openPanel({ taskId: row.taskId, stepId: row.stepId })}>
        {row.title}
      </button>
      {row.taskTitle && (
        <button type="button" className="pill max-w-52 cursor-pointer border-line text-muted hover:text-ink" title={`Part of ${row.taskTitle}`} onClick={() => ui.openPanel({ taskId: row.taskId, stepId: null })}>
          <span className="truncate">{row.taskTitle}</span>
        </button>
      )}
      {section === "steps" && !done && (
        <TimePicker
          label={`Time for ${row.title}`}
          value={row.minutes}
          onPick={(minutes) => void app.dispatch({ type: "tasks.setMinutes", items: [{ taskId: row.taskId, stepId: row.stepId }], minutes })}
        />
      )}
      {section === "tasks" && (
        <span className="text-xs whitespace-nowrap text-muted tabular-nums">
          {row.stepsDone}/{row.steps} steps
        </span>
      )}
      {section === "tasks" && row.picked && <span className="pill border-ready text-ready">on dashboard</span>}
      {row.when && <span className={`pill ${row.due ? "border-wait/60 text-wait" : "border-line text-muted"}`}>{row.when}</span>}
      {row.repeats && <span className="text-xs text-muted">repeats</span>}
      {done && <span className="text-xs text-muted">{row.doneOn}</span>}
      {done && (
        <button type="button" className="btn-ghost text-xs" onClick={() => (inTask ? tick("step.reopen") : on("task.reopen"))}>
          Reopen
        </button>
      )}
      {!inTask && (
        <button
          type="button"
          className="btn-icon"
          aria-label={`Move ${row.title} to ${GROUP_LABELS[move]}`}
          title={`Move to ${GROUP_LABELS[move]}`}
          onClick={() => void app.dispatch({ type: "tasks.setGroup", taskIds: [row.taskId], group: move })}
        >
          <ArrowRightLeft size={14} />
        </button>
      )}
      {!done && (loose || inTask) && (
        <button type="button" className="btn-icon" aria-label={`Finish ${row.title}`} title="Mark done" onClick={() => (inTask ? tick("step.finish") : on("task.finish"))}>
          <Check size={14} />
        </button>
      )}
      {!done && !inTask && (
        <button type="button" className="btn-ghost text-xs" onClick={() => on(row.picked ? "task.putBack" : "task.pickUp")}>
          {row.picked ? "Put back" : "Pick up"}
        </button>
      )}
      <button
        type="button"
        className="btn-icon hover:text-alert"
        aria-label={`Delete ${row.title}`}
        title="Delete (⌘Z brings it back)"
        onClick={() => (inTask ? tick("step.delete") : on("task.delete"))}
      >
        <Trash2 size={14} />
      </button>
      </div>
      {open && <InsideList taskId={row.taskId} items={row.inside} />}
    </li>
  );
}

function Chevron({ open, title, onToggle }: { open: boolean; title: string; onToggle: () => void }) {
  return (
    <button type="button" className="btn-icon p-0.5" aria-expanded={open} aria-label={`Show what is in ${title}`} onClick={onToggle}>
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
          <div className="flex items-center gap-2">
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
                {item.task.picked && <span className="pill border-ready text-ready">on dashboard</span>}
                {!item.done && !item.task.picked && (
                  <button type="button" className="btn-ghost py-0.5 text-xs" onClick={() => void app.dispatch({ type: "task.pickUp", taskId: item.task!.id })}>
                    Pick up
                  </button>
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

type When = "today" | "tomorrow" | "pick" | null;

function AddStepForm({ categories }: { categories: string[] }) {
  const { app } = useApp();
  const { today } = useAppView();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [when, setWhen] = useState<When>(null);
  const [date, setDate] = useState("");
  const [repeat, setRepeat] = useState<RepeatOption>("none");
  const [days, setDays] = useState<number[]>([]);
  const [monthDay, setMonthDay] = useState(1);
  const needsDays = (repeat === "days" || repeat === "weekly") && days.length === 0;

  async function add() {
    if (!title.trim() || needsDays) return;
    const scheduledFor = when === "today" ? today : when === "tomorrow" ? addDays(today, 1) : when === "pick" ? date || null : null;
    const added = await app.dispatch({ type: "task.add", title, category, scheduledFor, repeat: repeatRule(repeat, { days, monthDay }, today) });
    if (!added) return;
    setTitle("");
    setWhen(null);
    setRepeat("none");
    setDays([]);
  }

  return (
    <form
      className="card space-y-2 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        void add();
      }}
    >
      <div className="flex flex-wrap gap-2">
        <input className="field min-w-48 flex-1" placeholder="Add a step, e.g. Place order Fri" aria-label="New step" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className="field w-48" placeholder="Category" aria-label="Category" list="new-task-categories" value={category} onChange={(e) => setCategory(e.target.value)} />
        <datalist id="new-task-categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <button type="submit" className="btn-done" disabled={!title.trim() || needsDays}>
          <Plus size={14} /> Add step
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["today", "Today"],
            ["tomorrow", "Tomorrow"],
            ["pick", "Pick date"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={when === key}
            className={`pill cursor-pointer ${when === key ? "border-ready bg-ready/20" : "border-line text-muted"}`}
            onClick={() => setWhen(when === key ? null : key)}
          >
            {label}
          </button>
        ))}
        {when === "pick" && <input type="date" className="field w-auto" aria-label="Date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />}
        <select className="field w-auto" aria-label="Repeat" value={repeat} onChange={(e) => setRepeat(e.target.value as RepeatOption)}>
          {REPEAT_OPTIONS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        {repeat === "monthly" && (
          <label className="flex items-center gap-2 text-sm text-muted">
            Day of month
            <input type="number" min={1} max={31} className="field w-20" value={monthDay} onChange={(e) => setMonthDay(Number(e.target.value))} />
          </label>
        )}
      </div>
      {(repeat === "days" || repeat === "weekly") && (
        <DayToggles value={days} onChange={(next) => setDays(repeat === "weekly" ? next.filter((d) => !days.includes(d)) : next)} />
      )}
      {needsDays && <p className="text-xs text-wait">Choose a day to save this step.</p>}
    </form>
  );
}
