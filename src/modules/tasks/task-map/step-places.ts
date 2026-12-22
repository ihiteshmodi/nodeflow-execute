import type { Step, StepState } from "@/modules/tasks/domain/task";

export const VISIBLE_PLACES = 4;
const ARROW_JUMP = 2;

// A task box always shows the same number of places; the unused ones are empty.
export const boxSlots = <T>(places: T[]): (T | null)[] => Array.from({ length: VISIBLE_PLACES }, (_, i) => places[i] ?? null);

// Steps with nothing before them get a place each, so a task with no order reads as a row.
// Later steps share a place with the others just as far from the start.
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

  // A start that something follows goes last, next to what comes after it.
  const followed = new Set(steps.flatMap((s) => s.dependsOn));
  const starts = steps.filter((s) => !s.dependsOn.length).sort((a, b) => Number(followed.has(a.id)) - Number(followed.has(b.id)));
  const later: Step[][] = [];
  for (const step of steps) if (step.dependsOn.length) (later[depth(step) - 1] ??= []).push(step);
  return [...starts.map((step) => [step]), ...later];
}

// Where a step added between two places goes. Null when they are not linked, or the later one is under way.
export function between(left: { stepId: string | null }[], right: { stepId: string | null; state: StepState; dependsOn: string[] }[]) {
  const leftIds = new Set(left.map((n) => n.stepId));
  const followers = right.filter((n) => n.dependsOn.some((d) => leftIds.has(d)));
  if (!followers.length || followers.some((n) => n.state === "done" || n.state === "waiting")) return null;
  return {
    after: [...new Set(followers.flatMap((n) => n.dependsOn.filter((d) => leftIds.has(d))))],
    before: followers.map((n) => n.stepId!),
  };
}

interface Card {
  stepId: string;
  state: StepState;
  dependsOn: string[];
}

// What the "+" in front of a place does; `left` is the place before it, if any. Null when nothing may go there.
export function spotBefore(left: Card[] | null, right: Card[]) {
  if (right.some((n) => n.state === "done")) return null;
  const rowAfter = left?.at(-1)?.stepId ?? null;
  const leftIds = new Set(left?.map((n) => n.stepId));
  // Linked places get the new step into the chain; otherwise it takes on no lock that was not there already.
  if (right.some((n) => n.dependsOn.some((d) => leftIds.has(d)))) {
    const chain = between(left!, right);
    return chain && { ...chain, rowAfter };
  }
  return { after: right[0].dependsOn, before: [] as string[], rowAfter };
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
