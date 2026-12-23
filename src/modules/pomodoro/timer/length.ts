import type { Action } from "@/modules/state/actions";
import type { Settings } from "@/modules/state/app-state";

export type LengthOf = "focus" | "break";

export const LENGTH_CHOICES: Record<LengthOf, number[]> = { focus: [15, 25, 45, 60], break: [5, 10, 15] };

// The same values as on the Settings page, so a new length stays until it is changed again.
export function setLength(settings: Settings, mode: LengthOf, minutes: number): Action {
  return { type: "settings.update", settings: { ...settings, durations: { ...settings.durations, [mode]: minutes } } };
}
