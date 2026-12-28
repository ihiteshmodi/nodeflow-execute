import type { ItemStatus } from "@/modules/tasks/domain/task";
import { STATUS_LABELS } from "@/modules/tasks/status-labels";
import type { Membership } from "./backlog-presenter";

export interface BacklogFilters {
  search: string;
  category: string | null;
  statuses: ItemStatus[]; // none ticked shows every status
  membership: Membership;
  taskId: string;
  onDashboard: boolean;
}

export const NOT_DONE: ItemStatus[] = ["open", "waiting", "blocked"];

export const clearedFilters: BacklogFilters = { search: "", category: null, statuses: [], membership: "all", taskId: "", onDashboard: false };

export const startingFilters: BacklogFilters = { ...clearedFilters, statuses: NOT_DONE };

export const toggleStatus = (statuses: ItemStatus[], status: ItemStatus) =>
  statuses.includes(status) ? statuses.filter((s) => s !== status) : [...statuses, status];

export function statusSummary(statuses: ItemStatus[]) {
  const all = Object.keys(STATUS_LABELS) as ItemStatus[];
  const ticked = all.filter((s) => statuses.includes(s));
  if (ticked.length === 0 || ticked.length === all.length) return "All";
  if (ticked.length === NOT_DONE.length && NOT_DONE.every((s) => ticked.includes(s))) return "Not done";
  return ticked.length > 2 ? `${ticked.length} ticked` : ticked.map((s) => STATUS_LABELS[s]).join(", ");
}
