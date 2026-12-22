"use client";

import { Lock, Plus } from "lucide-react";
import { useApp, useAppView } from "@/shared/composition/app-provider";
import { CADENCE_LABELS, cadenceFor, presentRoutines, type CadenceKey, type RoutineView } from "./routines-presenter";

export function RoutinesSection() {
  const { ui } = useApp();
  const { state, routineDay } = useAppView();
  const view = presentRoutines(state, routineDay);

  return (
    <section aria-label="Today's Routines" className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Today&apos;s Routines</h2>
        <button type="button" className="btn-icon" aria-label="New routine" title="New routine" onClick={() => ui.openBuilder({ kind: "routine", id: null })}>
          <Plus size={16} />
        </button>
      </div>
      {view.due.length === 0 && <p className="text-sm text-muted">No routines due today.</p>}
      {view.due.map((routine) => (
        <RoutineCard key={routine.id} routine={routine} />
      ))}
      {view.later.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm text-muted">Not due today ({view.later.length})</summary>
          <ul className="mt-2 space-y-1">
            {view.later.map((routine) => (
              <li key={routine.id} className="card flex items-center gap-2 px-3 py-2 text-sm">
                <span className="flex-1">{routine.title}</span>
                <CadencePill routine={routine} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

export function CadencePill({ routine }: { routine: Pick<RoutineView, "id" | "title" | "cadence"> }) {
  const { app } = useApp();
  const { routineDay } = useAppView();
  const keys: CadenceKey[] = ["daily", "alternate", "mwf", ...(routine.cadence === "custom" ? (["custom"] as const) : [])];

  return (
    <select
      className="pill cursor-pointer border-line bg-surface text-muted"
      aria-label={`Cadence of ${routine.title}`}
      value={routine.cadence}
      onChange={(event) => {
        const key = event.target.value as CadenceKey;
        if (key !== "custom") {
          void app.dispatch({ type: "routine.setCadence", routineId: routine.id, cadence: cadenceFor(key, routineDay) });
        }
      }}
    >
      {keys.map((key) => (
        <option key={key} value={key}>
          {CADENCE_LABELS[key]}
        </option>
      ))}
    </select>
  );
}

function RoutineCard({ routine }: { routine: RoutineView }) {
  const { app } = useApp();

  return (
    <article className="card p-3" aria-label={routine.title}>
      <header className="mb-2 flex items-center gap-2">
        <h3 className="flex-1 font-medium">{routine.title}</h3>
        <CadencePill routine={routine} />
      </header>

      {routine.kind === "chain" ? (
        <ul className="space-y-1">
          {routine.steps.map((step) => (
            <li key={step.id} style={{ paddingLeft: step.depth * 20 }}>
              <label className={`flex items-center gap-2 text-sm ${step.state === "locked" ? "text-muted" : "cursor-pointer"}`}>
                {step.state === "locked" ? (
                  <Lock size={13} />
                ) : (
                  <input
                    type="checkbox"
                    className="accent-done"
                    checked={step.state === "done"}
                    onChange={() => void app.dispatch({ type: "routine.checkNode", routineId: routine.id, nodeId: step.id })}
                  />
                )}
                <span className={step.state === "done" ? "text-muted line-through" : ""}>{step.title}</span>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <div className="mb-1 text-sm tabular-nums">{routine.progress}</div>
          <div className="mb-2 h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-done transition-all" style={{ width: `${routine.fraction * 100}%` }} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {routine.stages.map((stage) => (
              <button
                key={stage.id}
                type="button"
                aria-pressed={stage.checked}
                className={`pill cursor-pointer ${stage.checked ? "border-done bg-done/15 text-done" : "border-line text-muted"}`}
                onClick={() => void app.dispatch({ type: "routine.checkStage", routineId: routine.id, stageId: stage.id })}
              >
                [{stage.label}]
              </button>
            ))}
          </div>
        </>
      )}
    </article>
  );
}
