"use client";

import { useState } from "react";
import { addable } from "@/modules/tasks/dashboard/dashboard-presenter";
import { NeedsEarlier } from "@/modules/tasks/needs-earlier";
import { useApp, useAppView } from "@/shared/composition/app-provider";

type Candidate = ReturnType<typeof addable>[number];

// Adds a step to a task: one from the backlog, or a new one typed here.
export function StepPicker({
  taskId,
  after,
  before,
  rowAfter,
  browse = false,
  onAdded,
}: {
  taskId: string;
  after: string[];
  before: string[];
  rowAfter?: string | null; // where in the row; at the end when left out
  browse?: boolean; // list the backlog before anything is typed
  onAdded?: () => void;
}) {
  const { app, ui } = useApp();
  const { state } = useAppView();
  const [text, setText] = useState("");
  const [moving, setMoving] = useState<Candidate | null>(null);
  const candidates = browse || text.trim() ? addable(state, taskId, text) : [];

  const added = (ok: boolean) => {
    if (!ok) return;
    setText("");
    setMoving(null);
    onAdded?.();
  };
  const take = ({ sourceId, sourceStepId }: Candidate) =>
    void app.dispatch({ type: "step.take", taskId, sourceId, sourceStepId, after, before, rowAfter }).then(added);

  if (moving) {
    return (
      <div className="space-y-2 p-2 text-sm">
        <p>
          {moving.from === moving.title
            ? `Move “${moving.title}” here? Its separate task will be removed.`
            : `Move “${moving.title}” here from “${moving.from}”?`}
        </p>
        <div className="flex gap-2">
          <button type="button" autoFocus className="btn-done" onClick={() => take(moving)}>
            Move
          </button>
          <button type="button" className="btn-ghost" onClick={() => setMoving(null)}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <form
        className="flex gap-1 p-1"
        onSubmit={(event) => {
          event.preventDefault();
          if (text.trim()) void app.dispatch({ type: "step.add", taskId, title: text, after, before, rowAfter, strict: ui.store.get().needsEarlier }).then(added);
        }}
      >
        <input
          autoFocus={browse}
          className="field"
          placeholder="Search or type new"
          aria-label="New step"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="btn-done" disabled={!text.trim()}>
          Add new
        </button>
      </form>
      {text.trim() && (
        <div className="px-1 pb-1">
          <NeedsEarlier />
        </div>
      )}
      {candidates.length > 0 && (
        <ul aria-label="Steps in the backlog" className="max-h-52 overflow-y-auto">
          {candidates.map((candidate) => (
            <li key={`${candidate.sourceId}:${candidate.sourceStepId}`}>
              <button type="button" className="popover-item" onClick={() => (candidate.from === null ? take(candidate) : setMoving(candidate))}>
                <span>{candidate.title}</span>
                <span className="text-xs text-muted">
                  {candidate.from === null
                    ? candidate.steps
                      ? `task · ${candidate.steps} ${candidate.steps === 1 ? "step" : "steps"}`
                      : candidate.category
                    : candidate.from === candidate.title
                      ? "on its own task"
                      : `in “${candidate.from}”`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
