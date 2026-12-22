import { daysBetween } from "@/shared/calendar/calendar-day";

export interface TrackedTask {
  id: string;
  delayCount: number;
  lastDeferredDate: string | null;
}

// At most one delay per day, so pressing it twice never reads as two days.
export function deferToTomorrow<T extends TrackedTask>(task: T, today: string): T {
  if (task.lastDeferredDate === today) return task;
  return { ...task, delayCount: task.delayCount + 1, lastDeferredDate: today };
}

export function resetCompletion<T extends TrackedTask>(task: T): T {
  return { ...task, delayCount: 0 };
}

export interface IdleInput {
  lastTouchedOn: string;
  icebox: boolean;
  scheduledFor: string | null;
}

// Paused (0) for icebox items and items scheduled after today.
export function daysIdle(item: IdleInput, today: string): number {
  if (item.icebox) return 0;
  if (item.scheduledFor && item.scheduledFor > today) return 0;
  return Math.max(0, daysBetween(item.lastTouchedOn, today));
}
