import { presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import type { AppState } from "@/modules/state/app-state";

export function presentStatus(state: AppState, today: string) {
  // The counts do not depend on the time of day.
  return presentDashboard(state, today, 0).counts;
}
