import { tickedBetween } from "@/modules/tasks/domain/ticks";
import type { Task } from "@/modules/tasks/domain/task";
import type { PomodoroTarget } from "./timer";

// The "nothing in particular" target: it is timed like other free work, and remembers what gets ticked.
export const DASHBOARD_TARGET: PomodoroTarget = { key: "dashboard", itemType: "free", label: "Dashboard", category: "Dashboard" };

const clockTime = (iso: string) => new Date(iso).toTimeString().slice(0, 5);

export function doneNotes(tasks: Task[], from: number, to: number): string {
  const ticks = tickedBetween(tasks, from, to);
  return ticks.length ? `done: ${ticks.map((t) => `${clockTime(t.at)} ${t.title}`).join("; ")}` : "";
}
