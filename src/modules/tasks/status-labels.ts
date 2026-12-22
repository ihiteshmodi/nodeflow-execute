import type { ItemStatus } from "@/modules/tasks/domain/task";

export const STATUS_LABELS: Record<ItemStatus, string> = { open: "Open", waiting: "Waiting", blocked: "Blocked", done: "Done" };
