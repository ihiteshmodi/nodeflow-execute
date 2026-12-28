"use client";

import { ChevronDown, ChevronRight, FileText, GripVertical, Link2, MessageSquare, MoreHorizontal, Pencil, Plus } from "lucide-react";
import { useState, type DragEvent, type KeyboardEvent, type MouseEvent } from "react";
import { StepPicker } from "@/modules/tasks/task-map/step-picker";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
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
  "Won't do": "border-skip text-skip",
};

export function StepList({ view }: { view: WindowView }) {
  const { app, ui } = useApp();
  // Kept with the window, so "Back" finds the list as it was.
  const unfolded = useStore(ui.store).panel?.unfolded ?? false;
  const folded = view.steps.filter((s) => s.folded).length;
  const open = view.steps.filter((s) => !s.done);
  const move = (stepId: string, ontoId: string) => void app.dispatch({ type: "step.move", taskId: view.taskId, stepId, ontoId });

  return (
    <section className="min-w-0 space-y-2" aria-label="Steps">
      <h3 className="text-sm font-semibold">
        Steps <span className="font-normal text-muted">· drag to reorder</span>
      </h3>
      {folded > 0 && (
        <button type="button" className="flex cursor-pointer items-center gap-1 text-xs text-muted hover:text-ink" aria-expanded={unfolded} onClick={() => ui.unfold(!unfolded)}>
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

// What is inside a step, so an empty one need not be opened.
function Marks({ step }: { step: StepLine }) {
  const marks = [
    { Icon: FileText, count: null, label: "Has notes", shown: step.notes },
    { Icon: Link2, count: step.links, label: `${step.links} ${step.links === 1 ? "link" : "links"}`, shown: step.links > 0 },
    { Icon: MessageSquare, count: step.comments, label: `${step.comments} ${step.comments === 1 ? "comment" : "comments"}`, shown: step.comments > 0 },
  ];

  return marks
    .filter((mark) => mark.shown)
    .map(({ Icon, count, label }) => (
      <span key={label} className="inline-flex items-center gap-1 text-xs text-muted" role="img" aria-label={label} title={label}>
        <Icon size={12} />
        {count}
      </span>
    ));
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
  const [renaming, setRenaming] = useState(false);
  const ids = { taskId: view.taskId, stepId: step.id };
  const stored = state.tasks.find((t) => t.id === view.taskId)!.steps.find((s) => s.id === step.id)!;
  const { values, change, commit } = useDraft({ title: step.title }, ({ title }) =>
    app.dispatch({ type: "step.update", ...ids, title, details: stored.details, links: stored.links }),
  );
  const edit = () => ui.openInside(step.cardTaskId ? { taskId: step.cardTaskId, stepId: null } : ids);

  // The whole row opens the step, apart from its own controls.
  function openFromRow(event: MouseEvent) {
    if (!(event.target as Element).closest("button, input, textarea, a, label, .popover")) edit();
  }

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
      className="card flex min-w-0 cursor-pointer items-center gap-2 bg-bg px-2 py-1.5 text-sm hover:bg-white/[0.03]"
      onClick={openFromRow}
      onDragOver={(event) => event.dataTransfer.types.includes(DRAG_TYPE) && event.preventDefault()}
      onDrop={drop}
    >
      <button
        type="button"
        className="shrink-0 cursor-grab text-muted hover:text-ink disabled:cursor-default disabled:opacity-30"
        aria-label={`Move ${step.title}`}
        title={step.done ? "Finished steps stay where they are" : "Drag, or use the up and down keys"}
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
      {renaming ? (
        <GrowingText
          autoFocus
          className="flex-1 rounded bg-surface px-1 py-0.5 outline-none"
          aria-label={`Name of step ${step.number}`}
          value={values.title}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => change({ title: e.target.value.replace(/\n/g, " ") })}
          // A refused name stays in the box, next to the reason.
          onBlur={() => void commit().then((ok) => ok && setRenaming(false))}
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== "Escape") return;
            // Escape leaves the box, not the window.
            e.preventDefault();
            e.currentTarget.blur();
          }}
        />
      ) : (
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
          <button
            type="button"
            className={`min-w-0 cursor-pointer px-1 py-0.5 text-left break-words hover:underline ${step.done ? "text-muted line-through" : ""}`}
            onClick={edit}
          >
            {values.title}
          </button>
          <Marks step={step} />
        </div>
      )}
      <button type="button" className="btn-icon shrink-0 p-1" aria-label={`Rename ${step.title}`} title="Rename" onClick={() => setRenaming(true)}>
        <Pencil size={14} />
      </button>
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
