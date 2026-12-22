import { applyAction, type Action } from "./actions";
import { emptyState, type AppState } from "./app-state";

export type Step = (state: AppState) => Action;

// Test support: builds state by replaying real actions, so fixtures cannot drift from the reducer.
export function buildState(steps: Step[], today = "2026-12-22", from: AppState = emptyState()): AppState {
  let n = from.tasks.length * 100 + from.routines.length * 100;
  const ctx = { today, now: `${today}T09:00:00.000Z`, newId: () => `id-${++n}` };
  return steps.reduce((state, step) => applyAction(state, step(state), ctx), from);
}
