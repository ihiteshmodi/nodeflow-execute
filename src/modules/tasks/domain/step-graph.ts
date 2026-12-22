import { ActionError } from "@/shared/errors/action-error";
import { unblockedIds } from "@/shared/graph/unblocked";
import type { Step } from "./task";

export type NewStep = Omit<Step, "dependsOn" | "state"> & { state?: Step["state"] };

export const finished = (steps: Step[]) => steps.length > 0 && steps.every((s) => s.state === "done");

// The steps nothing else waits for: a step added at the end comes after all of them.
export const lastSteps = (steps: Step[]) => {
  const needed = new Set(steps.flatMap((s) => s.dependsOn));
  return steps.filter((s) => !needed.has(s.id)).map((s) => s.id);
};

export function requireStep(steps: Step[], id: string): Step {
  const step = steps.find((s) => s.id === id);
  if (!step) throw new ActionError(`Unknown step: ${id}`);
  return step;
}

const clearOf = (steps: Step[]) => unblockedIds(steps, (s) => s.state === "done");

// Waiting and done steps stay as they are; the others show as locked while anything before them is unfinished.
function unlock(steps: Step[]): Step[] {
  const clear = clearOf(steps);
  return steps.map((step) => {
    if (step.state === "done" || step.state === "waiting") return step;
    return { ...step, state: clear.has(step.id) ? "ready" : "locked" };
  });
}

function hasLoop(steps: Step[]): boolean {
  const links = new Map(steps.map((s) => [s.id, s.dependsOn]));
  const clear = new Set<string>();
  const visit = (id: string, path: Set<string>): boolean => {
    if (clear.has(id)) return false;
    if (path.has(id)) return true;
    path.add(id);
    const looped = (links.get(id) ?? []).some((dep) => visit(dep, path));
    path.delete(id);
    clear.add(id);
    return looped;
  };
  return steps.some((s) => visit(s.id, new Set()));
}

const underWay = (step: Step) => step.state === "done" || step.state === "waiting";

// Every change to the links goes through here, so the map can never become impossible.
// A step finished early already has unfinished work before it; an edit may not put any in front of the others.
function relinked(steps: Step[], previous: Step[]): Step[] {
  if (hasLoop(steps)) throw new ActionError("That would make the steps wait for each other in a loop");
  const wasClear = clearOf(previous);
  const isClear = clearOf(steps);
  const early = new Set(previous.filter((s) => !wasClear.has(s.id)).map((s) => s.id));
  const blocked = steps.find((s) => underWay(s) && !early.has(s.id) && !isClear.has(s.id));
  if (blocked) throw new ActionError(`"${blocked.title}" is already under way, so nothing unfinished can come before it`);
  return unlock(steps);
}

const unique = (ids: string[]) => [...new Set(ids)];

// The new step comes after `after`; each step in `before` then waits for it instead.
// `rowAfter` places it in the row: after that step, at the front for null, at the end when left out.
export function addStep(steps: Step[], step: NewStep, after: string[], before: string[], rowAfter?: string | null): Step[] {
  [...after, ...before].forEach((id) => requireStep(steps, id));
  const done = steps.find((s) => before.includes(s.id) && s.state === "done");
  if (done) throw new ActionError(`"${done.title}" is already under way, so nothing unfinished can come before it`);
  const rewired = steps.map((s) =>
    before.includes(s.id) ? { ...s, dependsOn: unique([...s.dependsOn.filter((d) => !after.includes(d)), step.id]) } : s,
  );
  const index = rowAfter === undefined ? rewired.length : rowAfter === null ? 0 : rewired.indexOf(requireStep(rewired, rowAfter)) + 1;
  rewired.splice(index, 0, { ...step, dependsOn: unique(after), state: step.state ?? "locked" });
  return relinked(rewired, steps);
}

export function connect(steps: Step[], from: string, to: string): Step[] {
  requireStep(steps, from);
  requireStep(steps, to);
  return relinked(
    steps.map((s) => (s.id === to ? { ...s, dependsOn: unique([...s.dependsOn, from]) } : s)),
    steps,
  );
}

export function disconnect(steps: Step[], from: string, to: string): Step[] {
  requireStep(steps, to);
  return relinked(
    steps.map((s) => (s.id === to ? { ...s, dependsOn: s.dependsOn.filter((d) => d !== from) } : s)),
    steps,
  );
}

// Takes a step out of the map; whatever waited for it now waits for what it waited for.
function detach(steps: Step[], id: string): Step[] {
  const { dependsOn } = requireStep(steps, id);
  return steps
    .filter((s) => s.id !== id)
    .map((s) => (s.dependsOn.includes(id) ? { ...s, dependsOn: unique(s.dependsOn.flatMap((d) => (d === id ? dependsOn : [d]))) } : s));
}

export function deleteStep(steps: Step[], id: string): Step[] {
  return relinked(detach(steps, id), steps);
}

// Two steps trade places: in the row, and in what they wait for and what waits for them.
export function swapSteps(steps: Step[], id: string, withId: string): Step[] {
  if (id === withId) return steps;
  const first = requireStep(steps, id);
  const second = requireStep(steps, withId);
  const done = [first, second].find((s) => s.state === "done");
  if (done) throw new ActionError(`"${done.title}" is done, so it stays where it is`);
  const traded = (links: string[]) => links.map((d) => (d === id ? withId : d === withId ? id : d));
  return relinked(
    steps.map((s) => {
      if (s.id === id) return { ...second, dependsOn: traded(first.dependsOn) };
      if (s.id === withId) return { ...first, dependsOn: traded(second.dependsOn) };
      return { ...s, dependsOn: traded(s.dependsOn) };
    }),
    steps,
  );
}

const change = (steps: Step[], id: string, changes: Partial<Step>) =>
  unlock(steps.map((s) => (s.id === id ? { ...s, ...changes } : s)));

// Order is a guide: a step can be finished before the ones ahead of it.
export function finishStep(steps: Step[], id: string, at: string): Step[] {
  const step = requireStep(steps, id);
  return step.state === "done" ? steps : change(steps, id, { state: "done", doneAt: at });
}

export function waitStep(steps: Step[], id: string, note: string | undefined, at: string): Step[] {
  const step = requireStep(steps, id);
  if (step.state !== "ready" && step.state !== "waiting") {
    throw new ActionError(`Only a step you can work on can wait: "${step.title}"`);
  }
  return change(steps, id, { state: "waiting", note, waitingSince: step.state === "waiting" ? step.waitingSince : at });
}

export function resumeStep(steps: Step[], id: string): Step[] {
  const step = requireStep(steps, id);
  if (step.state !== "waiting") return steps;
  return change(steps, id, { state: "ready", note: undefined, waitingSince: undefined });
}

export function reopenStep(steps: Step[], id: string): Step[] {
  const step = requireStep(steps, id);
  if (step.state !== "done") return steps;
  return change(steps, id, { state: "ready", doneAt: undefined, note: undefined, waitingSince: undefined });
}

// A card shows the state of the task it stands for. Returns the same list when nothing differs.
export function mirrorStep(steps: Step[], id: string, title: string, doneAt: string | null): Step[] {
  const step = requireStep(steps, id);
  const done = doneAt !== null;
  if (step.title === title && (step.state === "done") === done) return steps;
  if (done) return change(steps, id, { title, state: "done", doneAt: step.doneAt ?? doneAt });
  return change(steps, id, { title, ...(step.state === "done" && { state: "ready", doneAt: undefined }) });
}

// A repeating task starts over with the same map.
export function restart(steps: Step[]): Step[] {
  return unlock(steps.map((s) => ({ ...s, state: "locked", note: undefined, waitingSince: undefined, doneAt: undefined })));
}
