"use client";

import { ChevronDown, ChevronRight, GripVertical, MoreHorizontal, Plus } from "lucide-react";
import { useState, type DragEvent, type KeyboardEvent } from "react";
import { StepPicker } from "@/modules/tasks/task-map/step-picker";
import { useApp, useAppView } from "@/shared/composition/app-provider";
import { Popover } from "@/shared/ui/popover";
import { GrowingText } from "./growing-text";
import { useDraft } from "./use-draft";
import type { StepLine, WindowView } from "./window-presenter";

const DRAG_TYPE = "application/x-nodeflow-step-line";

const PILL_STYLES: Record<StepLine["pill"], string> = {
  Ready: "border-ready text-ready",
  Locked: "border-line text-muted",
  Waiting: "border-wait text-wait",
  Blocked: "border-alert text-alert",
  Done: "border-done text-done",
};

export function StepList({ view }: { view: WindowView }) {
  const { app } = useApp();
  const [unfolded, setUnfolded] = useState(false);
  const folded = view.steps.filter((s) => s.folded).length;
  const open = view.steps.filter((s) => !s.done);
  const move = (stepId: string, ontoId: string) => void app.dispatch({ type: "step.move", taskId: view.taskId, stepId, ontoId });

  return (
    <section className="min-w-0 space-y-2" aria-label="Steps">
      <h3 className="text-sm font-semibold">
        Steps <span className="font-normal text-muted">· drag to reorder</span>
      </h3>
      {folded > 0 && (
        <button type="button" className="flex cursor-pointer items-center gap-1 text-xs text-muted hover:text-ink" aria-expanded={unfolded} onClick={() => setUnfolded(!unfolded)}>
          {unfolded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          {folded} finished
        </button>
      )}
      <ol className="space-y-1.5">
        {view.steps
          .filter((step) => unfolded || !step.folded)
          .map((step) => {
            const at = open.findIndex((s) => s.id === step.id);
            return <StepRow key={step.id} view={view} step={step} previous={open[at - 1]?.id} next={at < 0 ? undefined : open[at + 1]?.id} onMove={move} />;
          })}
      </ol>
      <StepPicker taskId={view.taskId} after={view.lastSteps} before={[]} />
    </section>
  );
}

function StepRow({
  view,
  step,
  previous,
  next,
  onMove,
}: {
  view: WindowView;
  step: StepLine;
  previous: string | undefined;
  next: string | undefined;
  onMove: (stepId: string, ontoId: string) => void;
}) {
  const { app, ui } = useApp();
  const { state } = useAppView();
  const [adding, setAdding] = useState(false);
  const [menu, setMenu] = useState(false);
  const ids = { taskId: view.taskId, stepId: step.id };
  const stored = state.tasks.find((t) => t.id === view.taskId)!.steps.find((s) => s.id === step.id)!;
  const { values, change, commit } = useDraft({ title: step.title }, ({ title }) =>
    app.dispatch({ type: "step.update", ...ids, title, details: stored.details, links: stored.links }),
  );
  const edit = () => ui.openPanel(step.cardTaskId ? { taskId: step.cardTaskId, stepId: null } : ids);

  function drop(event: DragEvent) {
    event.preventDefault();
    const dragged = event.dataTransfer.getData(DRAG_TYPE);
    if (dragged && dragged !== step.id) onMove(dragged, step.id);
  }

  function arrows(event: KeyboardEvent) {
    const onto = event.key === "ArrowUp" ? previous : event.key === "ArrowDown" ? next : undefined;
    if (!onto) return;
    event.preventDefault();
    onMove(step.id, onto);
  }

  return (
    <li
      className="card flex min-w-0 items-center gap-2 bg-bg px-2 py-1.5 text-sm"
      onDragOver={(event) => event.dataTransfer.types.includes(DRAG_TYPE) && event.preventDefault()}
      onDrop={drop}
    >
      <button
        type="button"
        className="shrink-0 cursor-grab text-muted hover:text-ink disabled:cursor-default disabled:opacity-30"
        aria-label={`Move ${step.title}`}
        title={step.done ? "Done steps stay where they are" : "Drag, or use the up and down keys"}
        disabled={step.done}
        draggable={!step.done}
        onDragStart={(event) => {
          event.dataTransfer.setData(DRAG_TYPE, step.id);
          event.dataTransfer.setDragImage(event.currentTarget.closest("li")!, 0, 0);
        }}
        onKeyDown={arrows}
      >
        <GripVertical size={14} />
      </button>
      <button type="button" className="pill shrink-0 cursor-pointer border-line text-muted hover:text-ink" title="Open this step" onClick={edit}>
        Step {step.number}
      </button>
      <GrowingText
        className={`flex-1 rounded bg-transparent px-1 py-0.5 outline-none focus:bg-surface ${step.done ? "text-muted line-through" : ""}`}
        aria-label={`Name of step ${step.number}`}
        value={values.title}
        onChange={(e) => change({ title: e.target.value.replace(/\n/g, " ") })}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
      />
      <span className={`pill shrink-0 ${PILL_STYLES[step.pill]}`}>{step.pill}</span>
      <Popover label={`Add a step after ${step.title}`} buttonClass="btn-icon p-1" buttonContent={<Plus size={14} />} align="right" open={adding} onOpenChange={setAdding}>
        <StepPicker taskId={view.taskId} after={[step.id]} before={step.followers} rowAfter={step.id} browse onAdded={() => setAdding(false)} />
      </Popover>
      <Popover label={`More for ${step.title}`} buttonClass="btn-icon p-1" buttonContent={<MoreHorizontal size={14} />} align="right" open={menu} onOpenChange={setMenu}>
        <button type="button" className="popover-item" onClick={edit}>
          Edit step details
        </button>
        <button type="button" className="popover-item" onClick={() => void app.dispatch({ type: "step.release", ...ids })}>
          Remove from task
        </button>
        <button
          type="button"
          className="popover-item text-alert"
          onClick={() => {
            if (window.confirm(`Delete the step "${step.title}"?`)) void app.dispatch({ type: "step.delete", ...ids });
          }}
        >
          Delete step
        </button>
      </Popover>
    </li>
  );
}
