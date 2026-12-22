import type { Step, StepState } from "@/modules/tasks/domain/task";

export const VISIBLE_PLACES = 4;
const ARROW_JUMP = 2;

// A task box always shows the same number of places; the unused ones are empty.
export const boxSlots = <T>(places: T[]): (T | null)[] => Array.from({ length: VISIBLE_PLACES }, (_, i) => places[i] ?? null);

// A step's place is how many steps must happen before it; side-by-side steps share a place.
export function placesOf(steps: Step[]): Step[][] {
  const byId = new Map(steps.map((s) => [s.id, s]));
  const depths = new Map<string, number>();
  const depth = (step: Step): number => {
    const known = depths.get(step.id);
    if (known !== undefined) return known;
    const value = step.dependsOn.length ? 1 + Math.max(...step.dependsOn.map((id) => depth(byId.get(id)!))) : 0;
    depths.set(step.id, value);
    return value;
  };

  const places: Step[][] = [];
  for (const step of steps) (places[depth(step)] ??= []).push(step);
  return places;
}

// Where a step added between two places goes. Null when the later place is already under way.
export function between(
  left: { stepId: string | null }[],
  right: { stepId: string | null; state: StepState; dependsOn: string[] }[],
) {
  const leftIds = new Set(left.map((n) => n.stepId));
  const followers = right.filter((n) => n.dependsOn.some((d) => leftIds.has(d)));
  if (followers.some((n) => n.state === "done" || n.state === "waiting")) return null;
  return {
    after: [...new Set(followers.flatMap((n) => n.dependsOn.filter((d) => leftIds.has(d))))],
    before: followers.map((n) => n.stepId!),
  };
}

// By default the window starts one place before the current one. `requested` is where the arrows left it.
export function placeWindow(count: number, current: number, requested: number | null) {
  const home = Math.max(0, current - 1);
  const last = Math.max(home, count - VISIBLE_PLACES);
  const start = requested === null ? home : Math.min(last, Math.max(0, requested));
  return {
    start,
    end: Math.min(count, start + VISIBLE_PLACES),
    previous: start > 0 ? Math.max(0, start - ARROW_JUMP) : null,
    next: start < last ? Math.min(last, start + ARROW_JUMP) : null,
    away: start !== home,
  };
}
