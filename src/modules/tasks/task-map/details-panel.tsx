"use client";

import { Trash2, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { isLoose } from "@/modules/tasks/domain/loose-step";
import { parentOf } from "@/modules/tasks/domain/nesting";
import { lastSteps } from "@/modules/tasks/domain/step-graph";
import type { Step, Task } from "@/modules/tasks/domain/task";
import { taskStatus } from "@/modules/tasks/domain/task";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { Modal } from "@/shared/ui/modal";
import { StepPicker } from "./step-picker";

export function DetailsPanel() {
  const { ui } = useApp();
  const { panel } = useStore(ui.store);
  const { state, ready, error } = useAppView();
  const task = state.tasks.find((t) => t.id === panel?.taskId);
  if (!ready || !panel || !task) return null;
  const step = task.steps.find((s) => s.id === panel.stepId);
  const close = () => ui.openPanel(null);
  return (
    <Modal label={step ? step.title : task.title} side onClose={close}>
      <div className="mb-3 flex items-center justify-between gap-2">
        {step ? (
          <button type="button" className="cursor-pointer truncate text-sm text-muted hover:text-ink" onClick={() => ui.openPanel({ taskId: task.id, stepId: null })}>
            ← {task.title}
          </button>
        ) : (
          <h2 className="font-semibold">{isLoose(task) ? "Step" : "Task"}</h2>
        )}
        <button type="button" className="btn-icon" aria-label="Close" onClick={close}>
          <X size={16} />
        </button>
      </div>
      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-alert/60 px-3 py-2 text-sm">
          {error}
        </p>
      )}
      {step ? <StepDetails key={step.id} task={task} step={step} /> : <TaskDetails key={task.id} task={task} />}
    </Modal>
  );
}

const toLines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

// Name, notes and links, shared by tasks and steps.
function Fields({
  initial,
  onSave,
  children,
}: {
  initial: { title: string; details: string; links: string[] };
  onSave: (fields: { title: string; details: string; links: string[] }) => Promise<boolean>;
  children?: ReactNode;
}) {
  const [title, setTitle] = useState(initial.title);
  const [details, setDetails] = useState(initial.details);
  const [links, setLinks] = useState(initial.links.join("\n"));
  const [saved, setSaved] = useState(false);

  return (
    <form
      className="space-y-2"
      onChange={() => setSaved(false)}
      onSubmit={(event) => {
        event.preventDefault();
        void onSave({ title, details, links: toLines(links) }).then(setSaved);
      }}
    >
      <input className="field" aria-label="Name" value={title} onChange={(e) => setTitle(e.target.value)} />
      {children}
      <textarea className="field min-h-24" aria-label="Notes" placeholder="Notes" value={details} onChange={(e) => setDetails(e.target.value)} />
      <textarea className="field min-h-16" aria-label="Links, one per line" placeholder="Links, one per line" value={links} onChange={(e) => setLinks(e.target.value)} />
      {initial.links
        .filter((url) => /^https?:\/\//i.test(url))
        .map((url) => (
          <a key={url} href={url} target="_blank" rel="noreferrer" className="block truncate text-sm text-ready underline">
            {url}
          </a>
        ))}
      <div className="flex items-center gap-2">
        <button type="submit" className="btn-done">
          Save
        </button>
        {saved && <span role="status" className="text-sm text-done">Saved</span>}
      </div>
    </form>
  );
}

function TaskDetails({ task }: { task: Task }) {
  const { app, ui } = useApp();
  const { state } = useAppView();
  const [category, setCategory] = useState(task.category);
  const status = taskStatus(task);
  const loose = isLoose(task);
  const parent = parentOf(state.tasks, task.id);
  const categories = [...new Set(state.tasks.map((t) => t.category))].sort();
  const on = (type: "task.pickUp" | "task.putBack" | "task.finish" | "task.reopen") => void app.dispatch({ type, taskId: task.id });

  return (
    <div className="space-y-4">
      <Fields initial={task} onSave={(fields) => app.dispatch({ type: "task.update", taskId: task.id, category, ...fields })}>
        <input className="field" aria-label="Category" list="categories" value={category} onChange={(e) => setCategory(e.target.value)} />
        <datalist id="categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Fields>
      {task.section && <p className="text-xs text-muted">From section: {task.section}</p>}
      {parent && (
        <p className="flex items-center gap-2 text-sm text-muted">
          Inside
          <button type="button" className="cursor-pointer underline" onClick={() => ui.openPanel({ taskId: parent.id, stepId: null })}>
            {parent.title}
          </button>
          <button
            type="button"
            className="btn-ghost ml-auto text-xs"
            onClick={() => void app.dispatch({ type: "step.release", taskId: parent.id, stepId: parent.steps.find((s) => s.subtaskId === task.id)!.id })}
          >
            Take out
          </button>
        </p>
      )}

      {!loose && (
        <section className="space-y-1">
          <h3 className="text-sm font-semibold">Steps</h3>
          <ul>
            {task.steps.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="popover-item flex-row justify-between gap-2"
                  onClick={() => ui.openPanel(s.subtaskId ? { taskId: s.subtaskId, stepId: null } : { taskId: task.id, stepId: s.id })}
                >
                  <span>{s.title}</span>
                  <span className="shrink-0 text-xs text-muted">
                    {s.subtaskId && "task · "}
                    {s.state === "ready" ? "next" : s.state}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <StepPicker taskId={task.id} after={lastSteps(task.steps)} before={[]} />
        </section>
      )}

      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        {status === "backlog" && (
          <button type="button" className="btn-done" onClick={() => on("task.pickUp")}>
            Pick up
          </button>
        )}
        {(status === "doing" || status === "waiting") && (
          <button type="button" className="btn-ghost" onClick={() => on("task.putBack")}>
            Put back
          </button>
        )}
        {status === "done" ? (
          <button type="button" className="btn-ghost" onClick={() => on("task.reopen")}>
            Reopen
          </button>
        ) : (
          <button type="button" className="btn-ghost" onClick={() => on("task.finish")}>
            {loose ? "Mark done" : "Finish task"}
          </button>
        )}
        <button
          type="button"
          className="btn-ghost ml-auto text-alert"
          onClick={() => {
            if (!window.confirm(`Delete "${task.title}"?`)) return;
            void app.dispatch({ type: "task.delete", taskId: task.id });
          }}
        >
          <Trash2 size={14} /> Delete
        </button>
      </div>
    </div>
  );
}

function StepDetails({ task, step }: { task: Task; step: Step }) {
  const { app, ui } = useApp();
  const [newStep, setNewStep] = useState("");
  const ids = { taskId: task.id, stepId: step.id };  const others = task.steps.filter((s) => s.id !== step.id);
  const followers = others.filter((s) => s.dependsOn.includes(step.id)).map((s) => s.id);

  const add = (after: string[], before: string[]) =>
    void app.dispatch({ type: "step.add", taskId: task.id, title: newStep, after, before }).then((added) => added && setNewStep(""));

  return (
    <div className="space-y-4">
      <Fields initial={step} onSave={(fields) => app.dispatch({ type: "step.update", ...ids, ...fields })} />
      {step.note && <p className="text-sm text-wait">Waiting on: {step.note}</p>}

      {others.length > 0 && (
        <fieldset className="space-y-1">
          <legend className="text-sm font-semibold">Comes after</legend>
          {others.map((other) => (
            <label key={other.id} className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-done"
                checked={step.dependsOn.includes(other.id)}
                onChange={(event) =>
                  void app.dispatch({
                    type: event.target.checked ? "step.connect" : "step.disconnect",
                    taskId: task.id,
                    from: other.id,
                    to: step.id,
                  })
                }
              />
              {other.title}
            </label>
          ))}
        </fieldset>
      )}

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Add a step</h3>
        <input className="field" aria-label="New step" placeholder="New step" value={newStep} onChange={(e) => setNewStep(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost" disabled={!newStep.trim()} onClick={() => add(step.dependsOn, [step.id])}>
            Before this
          </button>
          <button type="button" className="btn-ghost" disabled={!newStep.trim()} onClick={() => add(step.dependsOn, followers)}>
            Side by side
          </button>
          <button type="button" className="btn-ghost" disabled={!newStep.trim()} onClick={() => add([step.id], followers)}>
            After this
          </button>
        </div>
      </section>

      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        {step.state === "done" && (
          <button type="button" className="btn-ghost" onClick={() => void app.dispatch({ type: "step.reopen", ...ids })}>
            Reopen step
          </button>
        )}
        <button
          type="button"
          className="btn-ghost"
          title="List it in the backlog as a loose step"
          onClick={() => void app.dispatch({ type: "step.release", ...ids }).then((gone) => gone && ui.openPanel(null))}
        >
          Remove from task
        </button>
        <button
          type="button"
          className="btn-ghost ml-auto text-alert"
          onClick={() => {
            if (!window.confirm(`Delete the step "${step.title}"?`)) return;
            void app.dispatch({ type: "step.delete", ...ids }).then((gone) => gone && ui.openPanel({ taskId: task.id, stepId: null }));
          }}
        >
          <Trash2 size={14} /> Delete step
        </button>
      </div>
    </div>
  );
}
