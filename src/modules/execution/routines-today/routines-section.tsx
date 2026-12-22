"use client";

import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { useApp, useAppView } from "@/shared/composition/app-provider";
import { OrderList, OrderToggle } from "@/shared/ui/order-list";
import { CADENCE_LABELS, cadenceFor, presentRoutines, type RoutineView } from "./routines-presenter";

export function RoutinesSection() {
  const { app, ui } = useApp();
  const { state, routineDay } = useAppView();
  const view = presentRoutines(state, routineDay);
  const [arranging, setArranging] = useState(false);

  return (
    <section aria-label="Today's Routines" className="space-y-2">
      <div className="flex items-center gap-1">
        <h2 className="flex-1 font-semibold">Today&apos;s Routines</h2>
        {view.all.length > 1 && <OrderToggle on={arranging} label="Change the order of routines" onToggle={() => setArranging(!arranging)} />}
        <button type="button" className="btn-icon" aria-label="New routine" title="New routine" onClick={() => ui.editRoutine({ id: null })}>
          <Plus size={16} />
        </button>
      </div>
      {arranging ? (
        <OrderList
          kind="routine"
          label="Routine order"
          items={view.all.map(({ id, title, due }) => ({ id, title, note: due ? undefined : "not today" }))}
          onSwap={(routineId, withId) => void app.dispatch({ type: "routine.swap", routineId, withId })}
        />
      ) : (
        <RoutineCards view={view} />
      )}
    </section>
  );
}

function RoutineCards({ view }: { view: ReturnType<typeof presentRoutines> }) {
  return (
    <>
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
                <EditButton routine={routine} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function EditButton({ routine }: { routine: RoutineView }) {
  const { ui } = useApp();
  return (
    <button type="button" className="btn-icon" aria-label={`Edit ${routine.title}`} title="Edit" onClick={() => ui.editRoutine({ id: routine.id })}>
      <Pencil size={14} />
    </button>
  );
}

export function CadencePill({ routine }: { routine: Pick<RoutineView, "id" | "title" | "cadence" | "cadenceLabel"> }) {
  const { app, ui } = useApp();
  const { routineDay } = useAppView();
  const own = routine.cadence === "custom" || routine.cadence === "interval";

  function choose(key: string) {
    // These two need a detail first, so they open the editor.
    if (key === "pick" || key === "every") ui.editRoutine({ id: routine.id, cadence: key === "pick" ? "custom" : "interval" });
    else if (key === "daily" || key === "alternate" || key === "mwf") {
      void app.dispatch({ type: "routine.setCadence", routineId: routine.id, cadence: cadenceFor(key, routineDay) });
    }
  }

  return (
    <select
      className="pill max-w-32 cursor-pointer border-line bg-surface text-muted"
      aria-label={`Cadence of ${routine.title}`}
      value={own ? "own" : routine.cadence}
      onChange={(event) => choose(event.target.value)}
    >
      {(["daily", "alternate", "mwf"] as const).map((key) => (
        <option key={key} value={key}>
          {CADENCE_LABELS[key]}
        </option>
      ))}
      {own && <option value="own">{routine.cadenceLabel}</option>}
      <option value="pick">{CADENCE_LABELS.custom}…</option>
      <option value="every">{CADENCE_LABELS.interval}…</option>
    </select>
  );
}

function RoutineCard({ routine }: { routine: RoutineView }) {
  const { app } = useApp();

  return (
    <article className="card p-3" aria-label={routine.title}>
      <header className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="min-w-32 flex-1 font-medium break-words">{routine.title}</h3>
        {routine.optional && <span className="pill border-line text-muted">optional</span>}
        <CadencePill routine={routine} />
        <EditButton routine={routine} />
      </header>

      {routine.kind === "chain" ? (
        <ul className="space-y-1">
          {routine.steps.map((step) => (
            <li key={step.id} style={{ paddingLeft: step.depth * 20 }}>
              <label className={`flex cursor-pointer items-center gap-2 text-sm ${step.state === "locked" ? "text-muted" : ""}`}>
                <input
                  type="checkbox"
                  className="accent-done"
                  checked={step.state === "done"}
                  onChange={() => void app.dispatch({ type: "routine.checkNode", routineId: routine.id, nodeId: step.id })}
                />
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
