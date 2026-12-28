import { isClosed, type ItemStatus } from "@/modules/tasks/domain/task";

export const STATUS_LABELS: Record<ItemStatus, string> = { open: "Open", waiting: "Waiting", blocked: "Blocked", done: "Done", wontdo: "Won't do" };

// Which statuses can be chosen from the current one. The status of a task with steps comes from them,
// so it can only be given up as a whole, or opened again.
export function canChoose(from: ItemStatus, to: ItemStatus, hasSteps: boolean): boolean {
  if (from === to) return true;
  if (hasSteps) return isClosed(from) ? to === "open" : to === "wontdo";
  return !(isClosed(from) && (to === "waiting" || to === "blocked"));
}
