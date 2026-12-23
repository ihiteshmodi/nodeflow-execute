"use client";

import { ArrowLeft, Maximize2, Minimize2, X } from "lucide-react";
import { useState } from "react";
import { CategoryPicker } from "@/modules/tasks/category-picker";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { Modal } from "@/shared/ui/modal";
import { Comments } from "./comments";
import { DetailsColumn } from "./details-column";
import { GrowingText } from "./growing-text";
import { AddAround, Links } from "./parts";
import { StepList } from "./step-list";
import { useDraft } from "./use-draft";
import { itemActions, presentWindow, type WindowView } from "./window-presenter";

export function DetailWindow() {
  const { ui } = useApp();
  const { panel, history } = useStore(ui.store);
  const { state, today, ready, error } = useAppView();
  const [expanded, setExpanded] = useState(false);
  const view = ready && panel ? presentWindow(state, today, panel) : null;
  if (!view) return null;
  const close = () => ui.openPanel(null);
  const page = `${view.taskId}:${view.mode === "task" ? "" : view.stepId}`;

  return (
    <Modal label={view.title} wide expanded={expanded} page={page} top={panel?.scroll} onScrolled={ui.scrolled} onClose={close}>
      <div className="mb-4 flex min-w-0 items-start gap-2">
        {history.length > 0 && (
          <button type="button" className="btn-ghost shrink-0 py-0.5 text-xs" onClick={ui.back}>
            <ArrowLeft size={14} /> Back
          </button>
        )}
        <p className="min-w-0 flex-1 text-xs break-words text-muted">
          {view.category}
          {view.mode === "step" && (
            <>
              {" / "}
              <button type="button" className="cursor-pointer underline hover:text-ink" onClick={() => ui.backTo({ taskId: view.taskId, stepId: null })}>
                {view.taskTitle}
              </button>
            </>
          )}
          {" / "}
          {view.title}
        </p>
        <button type="button" className="btn-icon shrink-0" aria-label={expanded ? "Shrink the window" : "Expand the window"} aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
        <button type="button" className="btn-icon shrink-0" aria-label="Close" onClick={close}>
          <X size={16} />
        </button>
      </div>
      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-alert/60 px-3 py-2 text-sm break-words">
          {error}
        </p>
      )}
      {/* A new key drops what was typed for the last item, after saving it. */}
      <Body key={page} view={view} />
    </Modal>
  );
}

function Body({ view }: { view: WindowView }) {
  const { app } = useApp();
  const { title, details, links, category, taskId, mode } = view;
  // A task saves on itself; a step, or a single step, saves on its step.
  const target = mode === "task" ? null : view.stepId;
  const { values, change, commit } = useDraft({ title, details, links, category }, async (next, saved) => {
    if (!app.store.get().state.tasks.some((t) => t.id === taskId)) return false;
    for (const action of itemActions(app.store.get().state, taskId, target, next, saved)) {
      if (!(await app.dispatch(action))) return false;
    }
    return true;
  });

  return (
    <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]">
      <div className="min-w-0 space-y-4">
        <GrowingText
          className="w-full rounded-lg bg-transparent px-1 text-xl font-semibold outline-none focus:bg-bg"
          aria-label="Title"
          value={values.title}
          onChange={(e) => change({ title: e.target.value.replace(/\n/g, " ") })}
          onBlur={() => void commit()}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            e.currentTarget.blur();
          }}
        />
        <GrowingText
          className="field min-h-20 w-full"
          aria-label="Notes"
          placeholder="Description / notes"
          value={values.details}
          onChange={(e) => change({ details: e.target.value })}
          onBlur={() => void commit()}
        />
        {mode === "task" ? <StepList view={view} /> : <AddAround view={view} />}
        <Links links={values.links} onSave={(next) => commit({ links: next })} />
        <Comments comments={view.comments} taskId={taskId} stepId={target ?? (mode === "single" ? view.stepId : null)} />
      </div>
      <DetailsColumn
        view={view}
        category={
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
            <span className="py-1.5 text-xs text-muted">Category</span>
            <div className="w-52 min-w-0">
              <CategoryPicker
                value={values.category}
                categories={view.categories}
                className="py-1 text-xs"
                onPick={(category) => {
                  change({ category });
                  void commit({ category });
                }}
              />
            </div>
          </div>
        }
      />
    </div>
  );
}
