"use client";

import { Pencil, Plus, Snowflake, Star } from "lucide-react";
import { useState } from "react";
import { FILTERS, presentPipelineList, type PipelineFilter } from "@/modules/execution/pipeline-manager/list-presenter";
import { cadenceKey, CADENCE_LABELS } from "@/modules/execution/routines-today/routines-presenter";
import { formatDay } from "@/shared/calendar/calendar-day";
import { useApp, useAppView } from "@/shared/composition/app-provider";

export default function PipelinesPage() {
  const { app, ui } = useApp();
  const { state, today, ready, status } = useAppView();
  const [filter, setFilter] = useState<PipelineFilter>("active");
  const [search, setSearch] = useState("");

  if (!ready) {
    return <p className="p-6 text-sm text-muted">{status === "failed" ? "Could not load your data." : "Loading…"}</p>;
  }
  const pipelines = presentPipelineList(state, filter, search, today);

  return (
    <div className="mx-auto max-w-4xl space-y-8 p-5">
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">Pipelines</h1>
          <button type="button" className="btn-done" onClick={() => ui.openBuilder({ kind: "pipeline", id: null })}>
            <Plus size={14} /> New Pipeline
          </button>
        </div>
        <input className="field" type="search" placeholder="Search pipelines and steps" aria-label="Search pipelines" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="flex gap-2" role="group" aria-label="Status filter">
          {FILTERS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              className={`pill cursor-pointer ${filter === key ? "border-ready bg-ready/20" : "border-line text-muted"}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {pipelines.length === 0 && <p className="text-sm text-muted">No pipelines here.</p>}
        {pipelines.map((pipeline) => (
          <article key={pipeline.id} className="card flex flex-wrap items-center gap-2 p-3" aria-label={pipeline.title}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-medium">{pipeline.title}</h2>
                <span className="text-xs text-muted tabular-nums">
                  {pipeline.done}/{pipeline.total}
                </span>
                {pipeline.upNext && <span className="pill border-ready/50 text-ready">Up Next</span>}
                {pipeline.pinned && <span className="pill border-done/50 text-done">On dashboard</span>}
                {pipeline.idleLabel && <span className="pill border-wait/50 text-wait">{pipeline.idleLabel}</span>}
                {pipeline.scheduledFor && <span className="pill border-line text-muted">From {formatDay(pipeline.scheduledFor)}</span>}
              </div>
              <p className="truncate text-xs text-muted">{pipeline.steps.join(" → ")}</p>
            </div>
            <button
              type="button"
              className="btn-ghost"
              aria-pressed={pipeline.upNext}
              onClick={() => void app.dispatch({ type: "pipeline.setUpNext", pipelineId: pipeline.id, upNext: !pipeline.upNext })}
            >
              <Star size={14} className={pipeline.upNext ? "fill-ready text-ready" : ""} /> Up Next
            </button>
            <button
              type="button"
              className="btn-ghost"
              disabled={pipeline.pinned}
              title={pipeline.pinned ? "Finish it to free the slot first" : undefined}
              onClick={() => void app.dispatch({ type: "pipeline.setIcebox", pipelineId: pipeline.id, icebox: !pipeline.icebox })}
            >
              <Snowflake size={14} /> {pipeline.icebox ? "Restore" : "Icebox"}
            </button>
            <button type="button" className="btn-ghost" onClick={() => ui.openBuilder({ kind: "pipeline", id: pipeline.id })}>
              <Pencil size={14} /> Edit
            </button>
          </article>
        ))}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Routines</h2>
          <button type="button" className="btn-done" onClick={() => ui.openBuilder({ kind: "routine", id: null })}>
            <Plus size={14} /> New Routine
          </button>
        </div>
        {state.routines.length === 0 && <p className="text-sm text-muted">No routines yet.</p>}
        {state.routines.map((routine) => (
          <article key={routine.id} className="card flex items-center gap-2 p-3" aria-label={routine.title}>
            <h3 className="flex-1 font-medium">{routine.title}</h3>
            <span className="pill border-line text-muted">{routine.kind === "chain" ? "Chained" : "Stages"}</span>
            <span className="pill border-line text-muted">{CADENCE_LABELS[cadenceKey(routine.cadence)]}</span>
            <button type="button" className="btn-ghost" onClick={() => ui.openBuilder({ kind: "routine", id: routine.id })}>
              <Pencil size={14} /> Edit
            </button>
          </article>
        ))}
      </section>
    </div>
  );
}
