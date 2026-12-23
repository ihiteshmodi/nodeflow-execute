import type { Settings } from "@/modules/state/app-state";

// Only what was typed is kept here, so a value changed elsewhere is not put back on saving.
export type SettingsEdits = Partial<Omit<Settings, "durations">> & { durations?: Partial<Settings["durations"]> };

export function withEdits(saved: Settings, edits: SettingsEdits): Settings {
  return { ...saved, ...edits, durations: { ...saved.durations, ...edits.durations } };
}
