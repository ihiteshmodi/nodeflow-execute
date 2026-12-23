"use client";

import { useState } from "react";
import { cadenceKey, cadenceLabel } from "@/modules/execution/routines-today/routines-presenter";
import { CadencePill } from "@/modules/execution/routines-today/routines-section";
import type { Settings } from "@/modules/state/app-state";
import { useApp, useAppView } from "@/shared/composition/app-provider";
import { withEdits, type SettingsEdits } from "./settings-edits";

const DURATIONS = [
  ["focus", "Work"],
  ["break", "Break"],
  ["quick", "Quick timer"],
] as const;

export function SettingsForm({ saved }: { saved: Settings }) {
  const { app, ui } = useApp();
  const { state } = useAppView();
  const [edits, setEdits] = useState<SettingsEdits>({});
  const [confirmation, setConfirmation] = useState(false);
  const settings = withEdits(saved, edits);

  const change = (changes: SettingsEdits) => {
    setEdits({ ...edits, ...changes, durations: { ...edits.durations, ...changes.durations } });
    setConfirmation(false);
  };

  return (
    <div className="space-y-8">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void app.dispatch({ type: "settings.update", settings }).then((ok) => {
            if (ok) setEdits({});
            setConfirmation(ok);
          });
        }}
      >
        <fieldset className="card space-y-3 p-4">
          <legend className="px-1 text-sm font-semibold">Pomodoro durations (minutes)</legend>
          <div className="flex flex-wrap gap-4">
            {DURATIONS.map(([key, label]) => (
              <label key={key} className="space-y-1 text-sm text-muted">
                <span className="block">{label}</span>
                <input
                  type="number"
                  min={1}
                  max={90}
                  required
                  className="field w-28"
                  value={settings.durations[key]}
                  onChange={(e) => change({ durations: { [key]: Number(e.target.value) } })}
                />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="card space-y-3 p-4">
          <legend className="px-1 text-sm font-semibold">Obsidian</legend>
          <label className="block space-y-1 text-sm text-muted">
            <span className="block">Vault folder for the Pomodoro log (relative to the app, or a full path)</span>
            <input className="field" required value={settings.vaultPath} onChange={(e) => change({ vaultPath: e.target.value })} />
          </label>
        </fieldset>

        <fieldset className="card space-y-3 p-4">
          <legend className="px-1 text-sm font-semibold">Routines</legend>
          <label className="block space-y-1 text-sm text-muted">
            <span className="block">A new routine day starts at</span>
            <select className="field w-40" value={settings.resetHour} onChange={(e) => change({ resetHour: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={hour}>
                  {String(hour).padStart(2, "0")}:00{hour === 0 ? " (midnight)" : ""}
                </option>
              ))}
            </select>
          </label>
        </fieldset>

        <div className="flex items-center gap-3">
          <button type="submit" className="btn-done">
            Save Settings
          </button>
          {confirmation && <span role="status" className="text-sm text-done">Saved</span>}
        </div>
      </form>

      <section className="space-y-2">
        <h2 className="font-semibold">Routine cadences</h2>
        {state.routines.length === 0 && <p className="text-sm text-muted">No routines yet.</p>}
        {state.routines.map((routine) => (
          <div key={routine.id} className="card flex items-center gap-2 p-3 text-sm">
            <span className="flex-1">{routine.title}</span>
            <CadencePill routine={{ id: routine.id, title: routine.title, cadence: cadenceKey(routine.cadence), cadenceLabel: cadenceLabel(routine.cadence) }} />
            <button type="button" className="btn-ghost" onClick={() => ui.editRoutine({ id: routine.id })}>
              Edit
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
