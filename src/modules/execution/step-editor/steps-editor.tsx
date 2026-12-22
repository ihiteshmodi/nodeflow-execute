"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { addStep, moveStep, removeStep, toggleDependency, updateStep, type DraftStep } from "./step-draft";

export function StepsEditor({
  steps,
  onChange,
  withLinks = false,
}: {
  steps: DraftStep[];
  onChange: (steps: DraftStep[]) => void;
  withLinks?: boolean; // pipeline steps can carry a note path and an agent prompt
}) {
  return (
    <div className="space-y-2">
      <ol className="space-y-2">
        {steps.map((step, index) => (
          <li key={step.key} className="space-y-2 rounded-lg border border-line p-2">
            <div className="flex items-center gap-1">
              <span className="w-6 shrink-0 text-sm text-muted">{index + 1}.</span>
              <input
                className="field"
                placeholder="Step name"
                aria-label={`Name of step ${index + 1}`}
                value={step.title}
                onChange={(e) => onChange(updateStep(steps, step.key, { title: e.target.value }))}
              />
              <button type="button" className="btn-icon" aria-label={`Move step ${index + 1} up`} disabled={index === 0} onClick={() => onChange(moveStep(steps, step.key, -1))}>
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                className="btn-icon"
                aria-label={`Move step ${index + 1} down`}
                disabled={index === steps.length - 1}
                onClick={() => onChange(moveStep(steps, step.key, 1))}
              >
                <ArrowDown size={14} />
              </button>
              <button
                type="button"
                className="btn-icon"
                aria-label={`Remove step ${index + 1}`}
                disabled={steps.length === 1}
                onClick={() => onChange(removeStep(steps, step.key))}
              >
                <Trash2 size={14} />
              </button>
            </div>

            {index > 0 && (
              <div className="flex flex-wrap items-center gap-1 pl-7 text-xs text-muted">
                <span>Waits for</span>
                {steps.slice(0, index).map((earlier, i) => {
                  const on = step.dependsOn.includes(earlier.key);
                  return (
                    <button
                      key={earlier.key}
                      type="button"
                      aria-pressed={on}
                      title={earlier.title || `Step ${i + 1}`}
                      className={`pill cursor-pointer ${on ? "border-ready bg-ready/20 text-ink" : "border-line text-muted"}`}
                      onClick={() => onChange(toggleDependency(steps, step.key, earlier.key))}
                    >
                      #{i + 1}
                    </button>
                  );
                })}
                {step.dependsOn.length === 0 && <span className="text-ready">nothing: starts straight away</span>}
              </div>
            )}

            {withLinks && (
              <details className="pl-7" open={Boolean(step.notePath || step.promptTemplate)}>
                <summary className="cursor-pointer text-xs text-muted">Note and agent prompt (optional)</summary>
                <div className="mt-2 space-y-2">
                  <input
                    className="field"
                    placeholder="Obsidian note path, e.g. Projects/app.md"
                    aria-label={`Note path of step ${index + 1}`}
                    value={step.notePath}
                    onChange={(e) => onChange(updateStep(steps, step.key, { notePath: e.target.value }))}
                  />
                  <textarea
                    className="field min-h-16"
                    placeholder="Agent prompt template"
                    aria-label={`Agent prompt of step ${index + 1}`}
                    value={step.promptTemplate}
                    onChange={(e) => onChange(updateStep(steps, step.key, { promptTemplate: e.target.value }))}
                  />
                </div>
              </details>
            )}
          </li>
        ))}
      </ol>
      <button type="button" className="btn-ghost" onClick={() => onChange(addStep(steps))}>
        <Plus size={14} /> Add step
      </button>
    </div>
  );
}
