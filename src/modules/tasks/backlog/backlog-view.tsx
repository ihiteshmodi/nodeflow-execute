"use client";

import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { addDays } from "@/shared/calendar/calendar-day";
import { useApp, useAppView } from "@/shared/composition/app-provider";
import { DayToggles } from "@/shared/ui/day-toggles";
import { presentBacklog, type BacklogRow } from "./backlog-presenter";
import { REPEAT_OPTIONS, repeatRule, type RepeatOption } from "./repeat-options";

export function BacklogView() {
  const { app } = useApp();
  const { state, today } = useAppView();
  const [category, setCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [done, setDone] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [combinedName, setCombinedName] = useState("");
  const view = presentBacklog(state, today, { category, search, done });
  // Tasks that have since left the backlog drop out of the selection.
  const selected = chosen.filter((id) => state.tasks.some((t) => t.id === id && !t.pickedOn && !t.doneOn));
  const total = view.categories.reduce((sum, c) => sum + c.count, 0);
  const chip = (on: boolean) => `pill cursor-pointer ${on ? "border-ready bg-ready/20" : "border-line text-muted"}`;

  async function combine() {
    if (!(await app.dispatch({ type: "task.combine", taskIds: selected, title: combinedName }))) return;
    setChosen([]);
    setCombinedName("");
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-5">
      <h1 className="text-lg font-semibold">Backlog</h1>
      <AddTask categories={[...new Set(state.tasks.map((t) => t.category))].sort()} />

      <div className="flex flex-wrap items-center gap-2">
        <input className="field max-w-xs" placeholder="Search" aria-label="Search tasks" value={search} onChange={(e) => setSearch(e.target.value)} />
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

      {selected.length > 0 && (
        <form
          className="card sticky top-18 z-10 flex flex-wrap items-center gap-2 border-ready p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void combine();
          }}
        >
          <span className="text-sm">{selected.length} selected</span>
          <input className="field max-w-sm flex-1" placeholder="Name of the combined task" aria-label="Name of the combined task" value={combinedName} onChange={(e) => setCombinedName(e.target.value)} />
          <button type="submit" className="btn-done" disabled={selected.length < 2 || !combinedName.trim()}>
            Combine into one task
          </button>
          <button type="button" className="btn-ghost" onClick={() => setChosen([])}>
            Clear
          </button>
        </form>
      )}

      {view.groups.length === 0 && <p className="text-sm text-muted">Nothing here.</p>}
      {view.groups.map((group) => (
        <section key={group.category} aria-label={group.category} className="space-y-1">
          <h2 className="text-sm font-semibold text-muted">
            {group.category} ({group.tasks.length})
          </h2>
          <ul className="card divide-y divide-line">
            {group.tasks.map((task) => (
              <Row
                key={task.id}
                task={task}
                done={done}
                selected={selected.includes(task.id)}
                onSelect={(on) => setChosen(on ? [...selected, task.id] : selected.filter((id) => id !== task.id))}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Row({ task, done, selected, onSelect }: { task: BacklogRow; done: boolean; selected: boolean; onSelect: (on: boolean) => void }) {
  const { app, ui } = useApp();

  return (
    <li className="flex items-center gap-3 px-3 py-2 text-sm">
      {!done && <input type="checkbox" className="accent-ready" aria-label={`Select ${task.title}`} checked={selected} onChange={(e) => onSelect(e.target.checked)} />}
      <button type="button" className="min-w-0 flex-1 cursor-pointer text-left break-words hover:underline" onClick={() => ui.openPanel({ taskId: task.id, stepId: null })}>
        {task.title}
      </button>
      {task.steps > 0 && (
        <span className="text-xs whitespace-nowrap text-muted tabular-nums">
          {task.stepsDone}/{task.steps} steps
        </span>
      )}
      {task.when && <span className={`pill ${task.due ? "border-wait/60 text-wait" : "border-line text-muted"}`}>{task.when}</span>}
      {task.repeats && <span className="text-xs text-muted">repeats</span>}
      {done ? (
        <>
          <span className="text-xs text-muted">{task.doneOn}</span>
          <button type="button" className="btn-ghost text-xs" onClick={() => void app.dispatch({ type: "task.reopen", taskId: task.id })}>
            Reopen
          </button>
        </>
      ) : (
        <>
          {task.steps === 0 && (
            <button type="button" className="btn-icon" aria-label={`Finish ${task.title}`} title="Already done" onClick={() => void app.dispatch({ type: "task.finish", taskId: task.id })}>
              <Check size={14} />
            </button>
          )}
          <button type="button" className="btn-ghost text-xs" onClick={() => void app.dispatch({ type: "task.pickUp", taskId: task.id })}>
            Pick up
          </button>
        </>
      )}
    </li>
  );
}

type When = "today" | "tomorrow" | "pick" | null;

function AddTask({ categories }: { categories: string[] }) {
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
        <input className="field min-w-48 flex-1" placeholder="Add a task, e.g. Place order Fri" aria-label="New task" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className="field w-48" placeholder="Category" aria-label="Category" list="new-task-categories" value={category} onChange={(e) => setCategory(e.target.value)} />
        <datalist id="new-task-categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <button type="submit" className="btn-done" disabled={!title.trim() || needsDays}>
          <Plus size={14} /> Add task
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
      {needsDays && <p className="text-xs text-wait">Choose a day to save this task.</p>}
    </form>
  );
}
