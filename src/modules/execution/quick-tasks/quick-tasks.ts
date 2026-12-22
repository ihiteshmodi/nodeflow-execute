import { addDays, daysBetween, weekdayOf } from "@/shared/calendar/calendar-day";

export interface QuickTask {
  id: string;
  title: string;
  scheduledFor: string | null; // YYYY-MM-DD, null means due now
  checked: boolean;
  lastTouchedOn: string;
}

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const STALE_AFTER_DAYS = 3;

// The next occurrence of a weekday (0 = Sunday). Returns today if it matches today.
export function nextWeekdayDate(weekday: number, today: string): string {
  return addDays(today, (weekday - weekdayOf(today) + 7) % 7);
}

// Reads a trailing date word ("Fri", "tomorrow", "today") from a quick-task line.
export function parseQuickTaskInput(text: string, today: string): { title: string; scheduledFor: string | null } {
  const trimmed = text.trim();
  const match = trimmed.match(/^(.*?)\s+(today|tomorrow|sun|mon|tue|wed|thu|fri|sat)$/i);
  if (!match) return { title: trimmed, scheduledFor: null };

  const word = match[2].toLowerCase();
  const title = match[1].trim();
  if (word === "today") return { title, scheduledFor: today };
  if (word === "tomorrow") return { title, scheduledFor: addDays(today, 1) };
  return { title, scheduledFor: nextWeekdayDate(WEEKDAYS.indexOf(word), today) };
}

export function dueNow(tasks: QuickTask[], today: string): QuickTask[] {
  return tasks.filter((t) => !t.checked && (!t.scheduledFor || t.scheduledFor <= today));
}

export function scheduledLater(tasks: QuickTask[], today: string): QuickTask[] {
  return tasks.filter((t) => !t.checked && t.scheduledFor !== null && t.scheduledFor > today);
}

export function isStale(task: QuickTask, today: string): boolean {
  if (task.checked) return false;
  if (task.scheduledFor && task.scheduledFor > today) return false;
  return daysBetween(task.lastTouchedOn, today) >= STALE_AFTER_DAYS;
}

export function sweepAll(tasks: QuickTask[], today: string): QuickTask[] {
  const dueIds = new Set(dueNow(tasks, today).map((t) => t.id));
  return tasks.map((t) => (dueIds.has(t.id) ? { ...t, checked: true, lastTouchedOn: today } : t));
}
