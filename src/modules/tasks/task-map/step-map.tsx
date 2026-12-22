"use client";

import { ChevronLeft, ChevronRight, FileText, Lock, Play, Plus } from "lucide-react";
import { useState } from "react";
import type { NodeView, TaskBoxView } from "@/modules/tasks/dashboard/dashboard-presenter";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { between, placeWindow } from "./step-places";

const DRAG_TYPE = "application/x-nodeflow-step";

const STYLES = {
  done: "border-done",
  ready: "border-ready shadow-[0_0_14px_rgba(59,130,246,0.35)]",
  waiting: "border-wait",
  locked: "border-line text-muted",
};

// The steps around the current one. Arrows look further; finishing a step moves the window on.
export function StepMap({ box }: { box: TaskBoxView }) {
  const { app } = useApp();
  const [requested, setRequested] = useState<number | null>(null);
  const view = placeWindow(box.places.length, box.current, requested);
  const places = box.places.slice(view.start, view.end);
  const atEnd = view.end === box.places.length;

  const addStep = (title: string, after: string[], before: string[]) =>
    app.dispatch({ type: "step.add", taskId: box.id, title, after, before });

  return (
    <div>
      <div className="flex items-center">
        <button
          type="button"
          className="btn-icon px-0.5"
          aria-label={`Earlier steps of ${box.title}`}
          disabled={view.previous === null}
          onClick={() => setRequested(view.previous)}
        >
          <ChevronLeft size={18} />
        </button>
        <ol className="flex min-w-0 flex-1 items-center">
          {places.map((place, index) => {
            const previous = places[index - 1];
            const spot = previous ? between(previous, place) : null;
            return (
              <li key={view.start + index} className="flex min-w-0 flex-1 basis-0 items-center">
                {previous && (
                  <div className="relative flex w-8 shrink-0 justify-center">
                    <span
                      className={`absolute top-1/2 w-full border-t-2 ${previous.every((n) => n.state === "done") ? "border-done" : "border-dashed border-line"}`}
                    />
                    {spot && (
                      <AddStep
                        label={`Add a step between these two places of ${box.title}`}
                        onAdd={(title) => addStep(title, spot.after, spot.before)}
                      />
                    )}
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  {place.map((node) => (
                    <StepCard key={node.stepId ?? box.id} box={box} node={node} />
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
        {atEnd && (
          <div className="ml-2 shrink-0">
            <AddStep label={`Add a step at the end of ${box.title}`} text="step" onAdd={(title) => addStep(title, box.lastSteps, [])} />
          </div>
        )}
        <button
          type="button"
          className="btn-icon px-0.5"
          aria-label={`Later steps of ${box.title}`}
          disabled={view.next === null}
          onClick={() => setRequested(view.next)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      {view.away && (
        <button type="button" className="btn-ghost mx-auto mt-2 flex text-xs" onClick={() => setRequested(null)}>
          Back to current step
        </button>
      )}
    </div>
  );
}

function AddStep({ label, text, onAdd }: { label: string; text?: string; onAdd: (title: string) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");

  return (
    <div className="relative">
      <button
        type="button"
        className={`relative flex cursor-pointer items-center justify-center gap-1 border border-muted bg-surface text-xs text-muted hover:border-ink hover:text-ink ${
          text ? "rounded-lg border-dashed px-2 py-1" : "h-5 w-5 rounded-full"
        }`}
        aria-label={label}
        title={label}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Plus size={12} /> {text}
      </button>
      {open && (
        <form
          className="popover right-0 mt-1 flex w-64 gap-1 p-2"
          onSubmit={(event) => {
            event.preventDefault();
            void onAdd(title).then((added) => {
              if (!added) return;
              setTitle("");
              setOpen(false);
            });
          }}
        >
          <input
            autoFocus
            className="field"
            placeholder="New step"
            aria-label="New step name"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
          />
          <button type="submit" className="btn-done" disabled={!title.trim()}>
            Add
          </button>
        </form>
      )}
    </div>
  );
}

function StepCard({ box, node }: { box: TaskBoxView; node: NodeView }) {
  const { app, ui, timer, chime } = useApp();
  const { flashStepId } = useStore(timer.store);
  const { state } = useAppView();
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const flash = node.stepId && flashStepId === node.stepId ? "animate-pulse ring-2 ring-done" : "";

  // A task without steps is worked on directly; otherwise the step is.
  const on = (verb: "finish" | "resume") =>
    node.stepId
      ? app.dispatch({ type: verb === "finish" ? "step.finish" : "step.resume", taskId: box.id, stepId: node.stepId })
      : app.dispatch({ type: verb === "finish" ? "task.finish" : "task.resume", taskId: box.id });

  const wait = () =>
    node.stepId
      ? app.dispatch({ type: "step.wait", taskId: box.id, stepId: node.stepId, note })
      : app.dispatch({ type: "task.wait", taskId: box.id, note });

  function focus() {
    chime.prime();
    void timer.kickOff({
      key: `${box.id}:${node.stepId ?? ""}`,
      itemType: "task",
      label: node.title,
      taskName: node.stepId ? box.title : (state.tasks.find((t) => t.id === box.id)?.category ?? box.title),
      ...(node.stepId ? { stepId: node.stepId } : {}),
    });
  }

  return (
    <div
      className={`rounded-lg border bg-bg p-2 ${STYLES[node.state]} ${flash}`}
      draggable={node.stepId !== null}
      onDragStart={(event) => event.dataTransfer.setData(DRAG_TYPE, `${box.id}|${node.stepId}`)}
      onDragOver={(event) => node.stepId && event.dataTransfer.types.includes(DRAG_TYPE) && event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const [taskId, stepId] = event.dataTransfer.getData(DRAG_TYPE).split("|");
        if (taskId === box.id && node.stepId && stepId !== node.stepId) {
          void app.dispatch({ type: "step.move", taskId, stepId, afterId: node.stepId });
        }
      }}
    >
      <button
        type="button"
        className="flex w-full cursor-pointer items-start gap-1 text-left text-sm font-medium"
        title={node.title}
        onClick={() => ui.openPanel({ taskId: box.id, stepId: node.stepId })}
      >
        {node.state === "locked" && <Lock size={13} className="mt-0.5 shrink-0" />}
        <span className="line-clamp-3 flex-1 break-words">
          {node.state === "done" && "✓ "}
          {node.title}
        </span>
        {node.hasDetails && <FileText size={13} className="mt-0.5 shrink-0 text-muted" />}
      </button>

      {node.state === "done" && <div className="text-xs text-done">done</div>}
      {node.state === "locked" && <div className="text-xs">locked</div>}
      {node.waitingLabel && (
        <div className="line-clamp-2 text-xs text-wait" title={node.waitingLabel}>
          {node.waitingLabel}
        </div>
      )}

      {(node.state === "ready" || node.state === "waiting") && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          <button type="button" className="btn-done px-2 py-0.5 text-xs" onClick={() => void on("finish")}>
            Done
          </button>
          {node.state === "ready" ? (
            <>
              <button
                type="button"
                className="btn-ghost px-2 py-0.5 text-xs"
                aria-expanded={asking}
                title="Waiting on an agent, a delivery or a person"
                onClick={() => setAsking(!asking)}
              >
                Waiting
              </button>
              <button type="button" className="btn-ghost px-1.5 py-0.5 text-xs" aria-label={`Start a focus session on ${node.title}`} title="Focus on this" onClick={focus}>
                <Play size={12} />
              </button>
            </>
          ) : (
            <button type="button" className="btn-ghost px-2 py-0.5 text-xs" onClick={() => void on("resume")}>
              Resume
            </button>
          )}
        </div>
      )}
      {asking && node.state === "ready" && (
        <form
          className="mt-1.5 flex gap-1"
          onSubmit={(event) => {
            event.preventDefault();
            void wait();
            setAsking(false);
          }}
        >
          <input
            autoFocus
            className="field px-2 py-1 text-xs"
            placeholder="On what? (optional)"
            aria-label="What is it waiting on?"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <button type="submit" className="btn-ghost px-2 py-0.5 text-xs">
            OK
          </button>
        </form>
      )}
    </div>
  );
}
