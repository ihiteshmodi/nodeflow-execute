"use client";

import { X } from "lucide-react";
import { useRef, useState } from "react";
import { CategoryPicker } from "@/modules/tasks/category-picker";
import { GrowingText } from "@/modules/tasks/detail-window/growing-text";
import { useApp, useAppView } from "@/shared/composition/app-provider";
import { DayToggles } from "@/shared/ui/day-toggles";
import { Modal } from "@/shared/ui/modal";
import { canAdd, existingSteps, needsDays, newItem, stepFor, type DraftStep, type NewItemDraft } from "./new-item";
import { REPEAT_OPTIONS, type RepeatOption } from "./repeat-options";

const EMPTY: NewItemDraft = { kind: null, title: "", details: "", category: "", steps: [], when: null, date: "", repeat: "none", days: [], monthDay: 1 };
const KINDS = [
  ["task", "Task", "Can hold steps"],
  ["step", "Step", "One small thing"],
] as const;

export function NewItemForm({ categories, onClose }: { categories: string[]; onClose: () => void }) {
  const { app } = useApp();
  const { state, today, error } = useAppView();
  const [draft, setDraft] = useState(EMPTY);
  const [typed, setTyped] = useState("");
  const [scheduling, setScheduling] = useState(false);
  const stepBox = useRef<HTMLInputElement>(null);
  const change = (changes: Partial<NewItemDraft>) => setDraft((current) => ({ ...current, ...changes }));
  const missingDay = needsDays(draft);
  const offered = existingSteps(state, typed, draft.steps);

  const withSteps = (names: string[]) =>
    names.reduce<DraftStep[]>((list, name) => {
      const step = stepFor(state, name, list);
      return step ? [...list, step] : list;
    }, draft.steps);

  function addSteps(steps: DraftStep[]) {
    change({ steps });
    setTyped("");
    stepBox.current?.focus();
  }

  async function add() {
    if (!canAdd(draft)) return;
    // What is still in the step box counts too.
    if (await app.dispatch(newItem({ ...draft, steps: withSteps([typed]) }, today))) onClose();
  }

  return (
    <Modal label="New task or step" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <h2 className="font-semibold">New task or step</h2>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Task or step">
          {KINDS.map(([kind, label, hint]) => (
            <button
              key={kind}
              type="button"
              aria-pressed={draft.kind === kind}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-left text-sm ${draft.kind === kind ? "border-done bg-done/15 text-done" : "border-line hover:border-muted"}`}
              onClick={() => change({ kind })}
            >
              <span className="block font-medium">{label}</span>
              <span className="block text-xs text-muted">{hint}</span>
            </button>
          ))}
        </div>
        <input autoFocus className="field" placeholder="Name" aria-label="Name" value={draft.title} onChange={(e) => change({ title: e.target.value })} />
        <GrowingText className="field min-h-20 w-full" aria-label="Description" placeholder="Description (optional)" value={draft.details} onChange={(e) => change({ details: e.target.value })} />
        <CategoryPicker value={draft.category} categories={categories} className="" onPick={(category) => change({ category })} />
        {draft.kind === "task" && draft.steps.length > 0 && (
          <ol className="space-y-1" aria-label="Steps of the new task">
            {draft.steps.map((step, i) => (
              <li key={i} className="flex items-center gap-2 rounded-lg border border-line px-2 py-1 text-sm">
                <span className="min-w-0 flex-1 break-words">
                  {step.title}
                  {step.from && <span className="text-xs text-muted"> · from {step.from}</span>}
                </span>
                <span className={`pill shrink-0 ${step.ref ? "border-ready/60 text-ready" : "border-line text-muted"}`}>{step.ref ? "existing" : "new"}</span>
                <button type="button" className="btn-icon shrink-0 p-0.5" aria-label={`Remove ${step.title}`} onClick={() => change({ steps: draft.steps.filter((_, at) => at !== i) })}>
                  <X size={14} />
                </button>
              </li>
            ))}
          </ol>
        )}
        {draft.kind === "task" && (
          <input
            ref={stepBox}
            className="field"
            aria-label="Add a step"
            placeholder="Steps (optional): type, then Enter"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              addSteps(withSteps([typed]));
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text");
              if (!text.includes("\n")) return;
              e.preventDefault();
              addSteps(withSteps((typed + text).split("\n")));
            }}
          />
        )}
        {draft.kind === "task" && offered.length > 0 && (
          <ul className="max-h-48 overflow-y-auto rounded-lg border border-line p-1" aria-label="Steps that already exist">
            {offered.map((step) => (
              <li key={`${step.ref.taskId}:${step.ref.stepId}`}>
                <button type="button" className="popover-item break-words" onClick={() => addSteps([...draft.steps, step])}>
                  <span>{step.title}</span>
                  <span className={`text-xs ${step.from ? "text-wait" : "text-muted"}`}>{step.from ? `Already in "${step.from}". Picking it moves it here.` : "Already exists, in no task"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!scheduling ? (
          <button type="button" className="cursor-pointer text-xs text-muted underline hover:text-ink" onClick={() => setScheduling(true)}>
            Schedule
          </button>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ["today", "Today"],
                  ["tomorrow", "Tomorrow"],
                  ["pick", "Pick date"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={draft.when === key}
                  className={`pill cursor-pointer ${draft.when === key ? "border-ready bg-ready/20" : "border-line text-muted"}`}
                  onClick={() => change({ when: draft.when === key ? null : key })}
                >
                  {label}
                </button>
              ))}
              {draft.when === "pick" && <input type="date" className="field w-auto" aria-label="Date" min={today} value={draft.date} onChange={(e) => change({ date: e.target.value })} />}
              <select className="field w-auto" aria-label="Repeat" value={draft.repeat} onChange={(e) => change({ repeat: e.target.value as RepeatOption })}>
                {REPEAT_OPTIONS.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              {draft.repeat === "monthly" && (
                <label className="flex items-center gap-2 text-sm text-muted">
                  Day of month
                  <input type="number" min={1} max={31} className="field w-20" value={draft.monthDay} onChange={(e) => change({ monthDay: Number(e.target.value) })} />
                </label>
              )}
            </div>
            {(draft.repeat === "days" || draft.repeat === "weekly") && (
              <DayToggles value={draft.days} onChange={(next) => change({ days: draft.repeat === "weekly" ? next.filter((d) => !draft.days.includes(d)) : next })} />
            )}
            {missingDay && <p className="text-xs text-wait">Choose a day to save this.</p>}
          </>
        )}
        {error && (
          <p role="alert" className="rounded-lg border border-alert/60 px-3 py-2 text-sm break-words">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-done" disabled={!canAdd(draft)} title={draft.kind ? undefined : "Pick Task or Step first"}>
            Add
          </button>
        </div>
      </form>
    </Modal>
  );
}
