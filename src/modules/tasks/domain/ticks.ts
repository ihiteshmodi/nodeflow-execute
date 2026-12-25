import type { Step, Task, Tick } from "./task";

// A card stands for a whole task, whose own steps are counted.
export const stepTicks = (steps: Step[]): Tick[] =>
  steps.flatMap((s) => (s.state === "done" && s.doneAt && !s.subtaskId ? [{ title: s.title, at: s.doneAt }] : []));

// Everything ticked from one moment to another, earliest first.
export function tickedBetween(tasks: Task[], from: number, to: number): Tick[] {
  return tasks
    .flatMap((t) => [...stepTicks(t.steps), ...(t.doneOn || t.clearedOn ? (t.lastTicks ?? []) : [])])
    .filter(({ at }) => Date.parse(at) >= from && Date.parse(at) <= to)
    .sort((a, b) => a.at.localeCompare(b.at));
}
