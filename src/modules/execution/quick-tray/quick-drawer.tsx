"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { addDays } from "@/shared/calendar/calendar-day";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { DayToggles } from "@/shared/ui/day-toggles";
import { Modal } from "@/shared/ui/modal";
import { presentQuickTray } from "./quick-presenter";
import { REPEAT_OPTIONS, repeatRule, type RepeatOption } from "./repeat-options";

type When = "today" | "tomorrow" | "pick" | null;

export function QuickDrawer() {
  const { ui } = useApp();
  const { quickOpen } = useStore(ui.store);
  const { ready } = useAppView();
  if (!quickOpen || !ready) return null;

  return (
    <Modal label="Quick tasks" side onClose={() => ui.setQuickOpen(false)}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold">⚡ Quick Tasks</h2>
        <button type="button" className="btn-icon" aria-label="Close" onClick={() => ui.setQuickOpen(false)}>
          <X size={16} />
        </button>
      </div>
      <QuickAdd />
      <QuickList />
    </Modal>
  );
}

function QuickAdd() {
  const { app } = useApp();
  const { today } = useAppView();
  const [text, setText] = useState("");
  const [when, setWhen] = useState<When>(null);
  const [date, setDate] = useState("");
  const [repeat, setRepeat] = useState<RepeatOption>("none");
  const [days, setDays] = useState<number[]>([]);
  const [monthDay, setMonthDay] = useState(1);
  const needsDays = (repeat === "days" || repeat === "weekly") && days.length === 0;

  async function add() {
    if (!text.trim() || needsDays) return;
    const scheduledFor = when === "today" ? today : when === "tomorrow" ? addDays(today, 1) : when === "pick" ? date || null : null;
    const added = await app.dispatch({
      type: "quick.add",
      text,
      scheduledFor,
      repeat: repeatRule(repeat, { days, monthDay }, today),
    });
    if (!added) return;
    setText("");
    setWhen(null);
    setRepeat("none");
    setDays([]);
  }

  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        void add();
      }}
    >
      <input
        autoFocus
        className="field"
        placeholder="Add quick task...  e.g. Place order Fri"
        aria-label="New quick task"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["today", "Today"],
            ["tomorrow", "Tomorrow"],
            ["pick", "Pick Date"],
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
        {when === "pick" && (
          <input type="date" className="field w-auto" aria-label="Date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
        )}
      </div>
      <select className="field" aria-label="Repeat" value={repeat} onChange={(e) => setRepeat(e.target.value as RepeatOption)}>
        {REPEAT_OPTIONS.map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      {(repeat === "days" || repeat === "weekly") && (
        <DayToggles value={days} onChange={(next) => setDays(repeat === "weekly" ? next.filter((d) => !days.includes(d)) : next)} />
      )}
      {needsDays && <p className="text-xs text-wait">Choose a day to save this task.</p>}
      {repeat === "monthly" && (
        <label className="flex items-center gap-2 text-sm text-muted">
          Day of month
          <input
            type="number"
            min={1}
            max={31}
            className="field w-20"
            value={monthDay}
            onChange={(e) => setMonthDay(Number(e.target.value))}
          />
        </label>
      )}
    </form>
  );
}

function QuickList() {
  const { app } = useApp();
  const { state, today } = useAppView();
  const view = presentQuickTray(state, today);

  return (
    <div className="mt-5 space-y-4">
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Due Now</h3>
          <button
            type="button"
            className="btn-ghost"
            disabled={view.due.length === 0}
            onClick={() => void app.dispatch({ type: "quick.sweepAll" })}
          >
            Sweep All
          </button>
        </div>
        {view.due.length === 0 && <p className="text-sm text-muted">Nothing due.</p>}
        <ul className="space-y-1">
          {view.due.map((task) => (
            <li key={task.id} className="rounded-lg px-2 py-1.5 hover:bg-white/5">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="accent-done"
                  checked={false}
                  onChange={() => void app.dispatch({ type: "quick.check", quickTaskId: task.id })}
                />
                {task.stale && <span className="h-2 w-2 shrink-0 rounded-full bg-wait" title="Untouched for 3+ days" />}
                <span className="flex-1">{task.title}</span>
                {task.tag && <span className="pill border-ready/50 text-ready">{task.tag}</span>}
                {task.repeat && <span className="text-xs text-muted">{task.repeat}</span>}
              </label>
              {task.stale && (
                <div className="mt-1 flex gap-2 pl-6">
                  <button type="button" className="btn-ghost text-xs" onClick={() => void app.dispatch({ type: "quick.promote", quickTaskId: task.id })}>
                    Promote to Pipeline
                  </button>
                  <button type="button" className="btn-ghost text-xs" onClick={() => void app.dispatch({ type: "quick.drop", quickTaskId: task.id })}>
                    Drop
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <details>
        <summary className="cursor-pointer text-sm font-semibold">Scheduled / Upcoming ({view.upcoming.length})</summary>
        <ul className="mt-2 space-y-1">
          {view.upcoming.map((task) => (
            <li key={task.id} className="flex items-center gap-2 px-2 py-1 text-sm">
              <span className="flex-1">{task.title}</span>
              {task.repeat && <span className="text-xs text-muted">{task.repeat}</span>}
              <span className="pill border-line text-muted">{task.date}</span>
              <button
                type="button"
                className="btn-icon"
                aria-label={`Drop ${task.title}`}
                onClick={() => void app.dispatch({ type: "quick.drop", quickTaskId: task.id })}
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      </details>

      <p className="text-xs text-muted">Cleared today: {view.cleared}</p>
    </div>
  );
}
