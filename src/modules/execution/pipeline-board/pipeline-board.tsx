"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { Popover } from "@/shared/ui/popover";
import { presentAttention } from "@/modules/execution/needs-attention/attention-presenter";
import { DelayCallout } from "@/modules/execution/needs-attention/delay-callout";
import { presentBoard, type CardView, type SlotRole } from "./board-presenter";
import { NODE } from "./step-layout";
import { StepNode } from "./step-node";

export function PipelineBoard() {
  const { ui } = useApp();
  const { readyOnly, dismissedCallouts } = useStore(ui.store);
  const { state, today, now } = useAppView();
  const board = presentBoard(state, today, now);
  const callouts = presentAttention(state, today, dismissedCallouts).filter((i) => i.callout);

  return (
    <section aria-label="Execution Pipelines" className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Execution Pipelines</h1>
        <button type="button" className="btn-ghost" onClick={() => ui.openBuilder({ kind: "pipeline", id: null })}>
          <Plus size={14} /> New Pipeline
        </button>
      </div>

      {readyOnly ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm text-muted">
            <span>Showing ready steps only.</span>
            <button type="button" className="btn-ghost" onClick={() => ui.setReadyOnly(false)}>
              Show all
            </button>
          </div>
          {board.readySteps.length === 0 && <p className="text-sm text-muted">No steps are ready.</p>}
          <div className="grid grid-cols-[repeat(auto-fill,216px)] gap-3">
            {board.readySteps.map(({ pipelineId, pipelineTitle, step }) => (
              <div key={step.id}>
                <div className="mb-1 truncate text-xs text-muted">{pipelineTitle}</div>
                <div style={{ height: NODE.height }}>
                  <StepNode pipeline={{ id: pipelineId, title: pipelineTitle }} step={step} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        board.slots.map((slot, index) =>
          slot.pipeline ? (
            <div key={slot.pipeline.id} className="space-y-2">
              {callouts
                .filter((c) => c.id === slot.pipeline!.id)
                .map((item) => (
                  <DelayCallout key={item.calloutKey} item={item} />
                ))}
              <PipelineCard role={slot.role} pipeline={slot.pipeline} />
            </div>
          ) : (
            <OpenSlot key={index} role={slot.role} candidates={board.candidates} />
          ),
        )
      )}
    </section>
  );
}

function PipelineCard({ role, pipeline }: { role: SlotRole; pipeline: CardView }) {
  const { app } = useApp();
  const glow = pipeline.awaitingAgent ? "border-wait shadow-[0_0_18px_rgba(245,158,11,0.25)]" : "";

  return (
    <article className={`card p-4 ${glow}`} aria-label={pipeline.title}>
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <span className={`pill ${role === "primary" ? "border-done/60 text-done" : "border-line text-muted"}`}>
          {role === "primary" ? "🐸 Primary Frog" : "Secondary"}
        </span>
        <h2 className="font-semibold">{pipeline.title}</h2>
        <span className="text-xs text-muted tabular-nums">
          {pipeline.done}/{pipeline.total}
        </span>
        <span className="h-1.5 w-24 overflow-hidden rounded-full bg-line">
          <span className="block h-full bg-done" style={{ width: `${(pipeline.done / pipeline.total) * 100}%` }} />
        </span>
        {pipeline.delayLabel && (
          <span className={`pill ${pipeline.delays >= 5 ? "border-alert text-alert" : "border-wait/60 text-wait"}`}>
            {pipeline.delayLabel}
          </span>
        )}
        <button
          type="button"
          className="btn-ghost ml-auto text-wait"
          disabled={pipeline.deferredToday}
          onClick={() => void app.dispatch({ type: "pipeline.defer", pipelineId: pipeline.id })}
        >
          {pipeline.deferredToday ? "Moved to tomorrow" : "→ Tomorrow"}
        </button>
      </header>

      <div className="overflow-x-auto p-1">
        <div className="relative" style={{ width: pipeline.width, height: pipeline.height }}>
          <svg className="pointer-events-none absolute inset-0" width={pipeline.width} height={pipeline.height} aria-hidden>
            {pipeline.edges.map((edge) => (
              <path
                key={`${edge.from}-${edge.to}`}
                d={edge.path}
                fill="none"
                stroke={edge.solid ? "var(--color-done)" : "var(--color-muted)"}
                strokeWidth={2}
                strokeDasharray={edge.solid ? undefined : "5 5"}
              />
            ))}
          </svg>
          {pipeline.nodes.map((step) => (
            <div
              key={step.id}
              className="absolute"
              style={{ left: pipeline.positions[step.id].x, top: pipeline.positions[step.id].y, width: NODE.width, height: NODE.height }}
            >
              <StepNode pipeline={pipeline} step={step} />
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}

function OpenSlot({ role, candidates }: { role: SlotRole; candidates: ReturnType<typeof presentBoard>["candidates"] }) {
  const { app } = useApp();
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-dashed border-line p-4">
      <Popover
        label={`Pull next ${role} priority`}
        buttonClass="btn-icon w-full py-3"
        buttonContent={
          <>
            <Plus size={14} /> Pull Next Priority {role === "primary" ? "(Primary Frog)" : "(Secondary)"}
          </>
        }
        open={open}
        onOpenChange={setOpen}
      >
        {candidates.length === 0 && <p className="px-3 py-2 text-sm text-muted">Nothing to pull. Create a pipeline first.</p>}
        {candidates.map((candidate) => (
          <button
            key={candidate.id}
            type="button"
            className="popover-item"
            onClick={() => {
              setOpen(false);
              void app.dispatch({ type: "frog.pin", pipelineId: candidate.id, role });
            }}
          >
            <span>{candidate.title}</span>
            <span className="flex gap-2 text-xs text-muted">
              {candidate.upNext && <span className="text-ready">Up Next</span>}
              <span>Idle {candidate.daysIdle}d</span>
            </span>
          </button>
        ))}
      </Popover>
    </div>
  );
}
