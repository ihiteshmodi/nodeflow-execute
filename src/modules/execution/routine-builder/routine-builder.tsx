"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { Recurrence } from "@/modules/execution/recurrence/recurrence";
import { cadenceFor, cadenceKey, type CadenceKey } from "@/modules/execution/routines-today/routines-presenter";
import { draftFrom, newDraft, toStepInputs } from "@/modules/execution/step-editor/step-draft";
import { StepsEditor } from "@/modules/execution/step-editor/steps-editor";
import type { StageInput } from "@/modules/state/actions";
import { useApp, useAppView } from "@/shared/composition/app-provider";
import { DayToggles } from "@/shared/ui/day-toggles";
import { Modal } from "@/shared/ui/modal";

const CADENCES: [CadenceKey, string][] = [
  ["daily", "Daily"],
  ["alternate", "Alternate Days"],
  ["mwf", "M/W/F"],
  ["custom", "Pick days"],
  ["interval", "Every N days"],
];

export function RoutineBuilder({ routineId, onClose }: { routineId: string | null; onClose: () => void }) {
  const { app, ui } = useApp();
  const { state, routineDay, error } = useAppView();
  const existing = state.routines.find((r) => r.id === routineId);
  const stagesOf = existing?.kind === "stages" ? existing : null;
  const opened = ui.store.get().routineEditor?.cadence;

  const [title, setTitle] = useState(existing?.title ?? "");
  const [kind, setKind] = useState(existing?.kind ?? "chain");
  const [cadence, setCadence] = useState<CadenceKey>(opened ?? (existing ? cadenceKey(existing.cadence) : "daily"));
  const [days, setDays] = useState<number[]>(existing?.cadence.kind === "weekdays" ? existing.cadence.days : []);
  const [everyDays, setEveryDays] = useState(existing?.cadence.kind === "every_n_days" ? existing.cadence.days : 3);
  const [optional, setOptional] = useState(existing?.optional ?? false);
  const [steps, setSteps] = useState(() => (existing?.kind === "chain" ? draftFrom(existing.nodes) : newDraft()));
  const [target, setTarget] = useState(stagesOf?.targetTotal ?? 3.5);
  const [unit, setUnit] = useState(stagesOf?.unit ?? "L");
  const [stages, setStages] = useState<(StageInput & { key: string })[]>(
    () => stagesOf?.stages.map((s) => ({ key: s.id, id: s.id, label: s.label, value: s.value })) ?? [{ key: "first", label: "", value: 1 }],
  );
  const [added, setAdded] = useState(0);
  const needsDays = cadence === "custom" && days.length === 0;

  function cadenceRule(): Recurrence {
    if (cadence === "custom") return { kind: "weekdays", days };
    if (cadence === "interval") {
      // Keeps counting from the same day unless the interval itself changes.
      const same = existing?.cadence.kind === "every_n_days" && existing.cadence.days === everyDays;
      return same ? existing.cadence : { kind: "every_n_days", days: everyDays, anchor: routineDay };
    }
    // Keeps the starting day of an "alternate days" routine when only other things are edited.
    if (existing && cadenceKey(existing.cadence) === cadence) return existing.cadence;
    return cadenceFor(cadence, routineDay);
  }

  async function save() {
    if (needsDays) return;
    const base = { title, cadence: cadenceRule(), optional };
    const body =
      kind === "chain"
        ? { ...base, kind, steps: toStepInputs(steps) }
        : { ...base, kind, targetTotal: target, unit, stages: stages.map(({ id, label, value }) => ({ id, label, value })) };
    const saved = await app.dispatch(
      existing ? { type: "routine.update", routineId: existing.id, ...body } : { type: "routine.create", ...body },
    );
    if (saved) onClose();
  }

  async function remove() {
    if (existing && (await app.dispatch({ type: "routine.delete", routineId: existing.id }))) onClose();
  }

  function swapStages(index: number, other: number) {
    const next = [...stages];
    [next[index], next[other]] = [next[other], next[index]];
    setStages(next);
  }

  const heading = existing ? "Edit Routine" : "New Routine";
  return (
    <Modal label={heading} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <h2 className="font-semibold">{heading}</h2>
        <input autoFocus className="field" placeholder="Routine name" aria-label="Routine name" value={title} onChange={(e) => setTitle(e.target.value)} />

        <div className="flex gap-2">
          <select className="field" aria-label="Routine type" value={kind} disabled={Boolean(existing)} onChange={(e) => setKind(e.target.value as "chain" | "stages")}>
            <option value="chain">Chained steps</option>
            <option value="stages">Stage tracker (like water)</option>
          </select>
          <select className="field" aria-label="Cadence" value={cadence} onChange={(e) => setCadence(e.target.value as CadenceKey)}>
            {CADENCES.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {cadence === "custom" && <DayToggles value={days} onChange={setDays} />}
        {needsDays && <p className="text-xs text-wait">Choose at least one day.</p>}
        {cadence === "interval" && (
          <label className="flex items-center gap-2 text-sm text-muted">
            Every
            <input type="number" min={1} max={365} className="field w-20" aria-label="Days between" value={everyDays} onChange={(e) => setEveryDays(Number(e.target.value))} />
            days, counting from today
          </label>
        )}
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" className="accent-done" checked={optional} onChange={(e) => setOptional(e.target.checked)} />
          Optional: a reminder for spare time, skipping it is not a miss
        </label>

        {kind === "chain" ? (
          <>
            <p className="text-xs text-muted">Steps that wait for nothing run side by side, each with its own follow-ups.</p>
            <StepsEditor steps={steps} onChange={setSteps} />
          </>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-muted">
              <span className="shrink-0">Daily target</span>
              <input type="number" step="any" min="0" className="field w-24" aria-label="Daily target" value={target} onChange={(e) => setTarget(Number(e.target.value))} />
              <input className="field w-20" aria-label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
            </div>
            {stages.map((stage, index) => {
              const change = (changes: Partial<StageInput>) => setStages(stages.map((s) => (s.key === stage.key ? { ...s, ...changes } : s)));
              return (
                <div key={stage.key} className="flex items-center gap-2">
                  <input className="field" placeholder="Stage name" aria-label={`Name of stage ${index + 1}`} value={stage.label} onChange={(e) => change({ label: e.target.value })} />
                  <input
                    type="number"
                    step="any"
                    min="0"
                    className="field w-24"
                    aria-label={`Amount of stage ${index + 1}`}
                    value={stage.value}
                    onChange={(e) => change({ value: Number(e.target.value) })}
                  />
                  <button type="button" className="btn-icon" aria-label={`Move stage ${index + 1} up`} disabled={index === 0} onClick={() => swapStages(index, index - 1)}>
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label={`Move stage ${index + 1} down`}
                    disabled={index === stages.length - 1}
                    onClick={() => swapStages(index, index + 1)}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label={`Remove stage ${index + 1}`}
                    disabled={stages.length === 1}
                    onClick={() => setStages(stages.filter((s) => s.key !== stage.key))}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setStages([...stages, { key: `added-${added}`, label: "", value: 1 }]);
                setAdded(added + 1);
              }}
            >
              <Plus size={14} /> Add stage
            </button>
          </div>
        )}

        {error && <p role="alert" className="text-sm text-alert">{error}</p>}
        <div className="flex justify-end gap-2">
          {existing && (
            <button type="button" className="btn-ghost mr-auto text-alert" title="Undo brings it back" onClick={() => void remove()}>
              <Trash2 size={14} /> Delete routine
            </button>
          )}
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-done">
            Save Routine
          </button>
        </div>
      </form>
    </Modal>
  );
}
