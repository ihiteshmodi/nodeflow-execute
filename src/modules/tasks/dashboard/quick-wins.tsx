"use client";

import { Check, Plus, Undo2 } from "lucide-react";
import { useState } from "react";
import { TimePicker } from "@/modules/tasks/time-picker";
import { useApp } from "@/shared/composition/app-provider";
import type { presentDashboard, QuickWin } from "./dashboard-presenter";

const SHOW_LABELS = { picked: "On dashboard", all: "All" } as const;
type Show = keyof typeof SHOW_LABELS;

// The last box: steps that belong to no task, quickest first, for a spare few minutes.
export function QuickWins({ wins, filtered }: { wins: ReturnType<typeof presentDashboard>["quickWins"]; filtered: boolean }) {
  const [chosen, setChosen] = useState<Show>("picked");
  // The top bar's Waiting, Blocked and Untouched only ever narrow what is on the dashboard.
  const show = filtered ? "picked" : chosen;
  const steps = wins[show];

  return (
    <article className="card p-4" aria-label="Quick wins">
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">Quick wins</h2>
        <span className="text-xs text-muted">
          {steps.length} {steps.length === 1 ? "step" : "steps"} in no task, quickest first
        </span>
        {!filtered && (
          <div className="ml-auto flex rounded-lg border border-line p-0.5" role="group" aria-label="Quick wins shown">
            {(Object.keys(SHOW_LABELS) as Show[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={show === key}
                className={`cursor-pointer rounded-md px-2 py-0.5 text-xs ${show === key ? "bg-done font-medium text-black" : "text-muted hover:text-ink"}`}
                onClick={() => setChosen(key)}
              >
                {SHOW_LABELS[key]}
              </button>
            ))}
          </div>
        )}
      </header>
      {steps.length === 0 && <p className="text-sm text-muted">Nothing waiting.</p>}
      <ul className="quiet-scroll flex gap-3 overflow-x-auto pb-2">
        {steps.map((step) => (
          <Card key={step.taskId} step={step} marked={show === "all" && step.picked} />
        ))}
      </ul>
    </article>
  );
}

function Card({ step, marked }: { step: QuickWin; marked: boolean }) {
  const { app, ui } = useApp();
  const { taskId, stepId } = step;
  const held = step.status === "waiting" || step.status === "blocked";

  return (
    <li className={`flex h-40 w-44 shrink-0 flex-col rounded-lg border bg-bg p-2 ${marked ? "border-ready/60" : "border-line"}`}>
      <button
        type="button"
        className="min-h-0 w-full flex-1 cursor-pointer overflow-hidden text-left text-sm leading-snug font-medium"
        title={step.title}
        onClick={() => ui.openPanel({ taskId, stepId: null })}
      >
        <span className={`break-words ${held || step.untouched !== null ? "line-clamp-3" : "line-clamp-4"}`}>{step.title}</span>
      </button>
      {held && <span className={`text-xs ${step.status === "blocked" ? "text-alert" : "text-wait"}`}>{step.status === "blocked" ? "⛔ Blocked" : "⏳ Waiting"}</span>}
      {!held && step.untouched !== null && <span className="text-xs text-wait">untouched {step.untouched} days</span>}
      <div className="mt-1 flex items-center justify-between gap-1">
        <TimePicker label={`Time for ${step.title}`} value={step.minutes} onPick={(minutes) => void app.dispatch({ type: "tasks.setMinutes", items: [{ taskId, stepId }], minutes })} />
        <button
          type="button"
          className="btn-icon ml-auto p-1"
          aria-label={step.picked ? `Put back ${step.title}` : `Put ${step.title} on the dashboard`}
          title={step.picked ? "Put back" : "Put on dashboard"}
          onClick={() => void app.dispatch({ type: step.picked ? "task.putBack" : "task.pickUp", taskId })}
        >
          {step.picked ? <Undo2 size={14} /> : <Plus size={14} />}
        </button>
        <button type="button" className="btn-done p-1" aria-label={`Finish ${step.title}`} title="Done" onClick={() => void app.dispatch({ type: "tasks.setStatus", taskId, stepId, status: "done" })}>
          <Check size={14} />
        </button>
      </div>
    </li>
  );
}
