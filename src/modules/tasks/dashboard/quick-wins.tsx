"use client";

import { Check } from "lucide-react";
import { TimePicker } from "@/modules/tasks/time-picker";
import { useApp } from "@/shared/composition/app-provider";
import type { presentDashboard } from "./dashboard-presenter";

// The last box: steps that belong to no task, quickest first, for a spare few minutes.
export function QuickWins({ steps }: { steps: ReturnType<typeof presentDashboard>["quickWins"] }) {
  const { app, ui } = useApp();

  return (
    <article className="card p-4" aria-label="Quick wins">
      <header className="mb-3 flex items-baseline gap-2">
        <h2 className="font-semibold">Quick wins</h2>
        <span className="text-xs text-muted">
          {steps.length} {steps.length === 1 ? "step" : "steps"} in no task, quickest first
        </span>
      </header>
      {steps.length === 0 && <p className="text-sm text-muted">Nothing waiting.</p>}
      <ul className="quiet-scroll flex gap-3 overflow-x-auto pb-2">
        {steps.map((step) => (
          <li key={step.id} className="flex h-40 w-44 shrink-0 flex-col rounded-lg border border-line bg-bg p-2">
            <button
              type="button"
              className="min-h-0 w-full flex-1 cursor-pointer overflow-hidden text-left text-sm leading-snug font-medium"
              title={step.title}
              onClick={() => ui.openPanel({ taskId: step.id, stepId: null })}
            >
              <span className="line-clamp-4 break-words">{step.title}</span>
            </button>
            <div className="mt-1 flex items-center justify-between gap-1">
              <TimePicker
                label={`Time for ${step.title}`}
                value={step.minutes}
                onPick={(minutes) => void app.dispatch({ type: "tasks.setMinutes", items: [{ taskId: step.id, stepId: null }], minutes })}
              />
              <button type="button" className="btn-done p-1" aria-label={`Finish ${step.title}`} title="Done" onClick={() => void app.dispatch({ type: "task.finish", taskId: step.id })}>
                <Check size={14} />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </article>
  );
}
