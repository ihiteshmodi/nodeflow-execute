import { ActionError } from "@/shared/errors/action-error";
import { unblockedIds } from "@/shared/graph/unblocked";
import { placesOf } from "./places";
import { isClosed, type Step, type Task } from "./task";

export type NewStep = Omit<Step, "dependsOn" | "state"> & { state?: Step["state"] };

export const finished = (steps: Step[]) => steps.length > 0 && steps.every((s) => isClosed(s.state));

export const allSkipped = (steps: Step[]) => steps.length > 0 && steps.every((s) => s.state === "wontdo");

export const isStuck = (step: Step) => step.state === "waiting" || step.state === "blocked";

// How a closed step or task is named in messages.
export const closedAs = (wontDo: boolean | undefined) => (wontDo ? "won't do" : "done");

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

// The order is a guide, so a waiting or blocked step holds nothing back from a step that does not need it.
function clearOf(steps: Step[]): Set<string> {
  const passed = unblockedIds(steps, (s) => isClosed(s.state) || isStuck(s));
  const closed = unblockedIds(steps, (s) => isClosed(s.state));
  return new Set(steps.filter((s) => (s.strict ? closed : passed).has(s.id)).map((s) => s.id));
}

// Only a step that needs the earlier ones is locked, until every one of them is closed.
function openIds(steps: Step[]): Set<string> {
  const closed = unblockedIds(steps, (s) => isClosed(s.state));
  return new Set(steps.filter((s) => !s.strict || closed.has(s.id)).map((s) => s.id));
}

// Waiting, blocked and closed steps stay as they are; the others are ready or locked.
function unlock(steps: Step[]): Step[] {
  const open = openIds(steps);
  return steps.map((step) => {
    if (isClosed(step.state) || isStuck(step)) return step;
    return { ...step, state: open.has(step.id) ? "ready" : "locked" };
  });
}

// A lock saved by an earlier version, on a step that does not need the earlier ones, is opened.
export const openOldLocks = (task: Task): Task =>
  task.steps.some((s) => s.state === "locked" && !s.strict) ? { ...task, steps: unlock(task.steps) } : task;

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

const underWay = (step: Step) => isClosed(step.state) || step.state === "waiting";

// Every change to the links goes through here, so the map can never become impossible.
// A step finished early already has unfinished work before it; an edit may not put any in front of the others.
function relinked(steps: Step[], previous: Step[]): Step[] {
  if (hasLoop(steps)) throw new ActionError("That would make the steps wait for each other in a loop");
  const wasClear = clearOf(previous);
  const isClear = clearOf(steps);
  const there = new Set(previous.map((s) => s.id));
  const early = new Set(previous.filter((s) => !wasClear.has(s.id)).map((s) => s.id));
  const held = steps.find((s) => underWay(s) && there.has(s.id) && !early.has(s.id) && !isClear.has(s.id));
  if (held) throw new ActionError(`"${held.title}" is already under way, so nothing unfinished can come before it`);
  return unlock(steps);
}

const unique = (ids: string[]) => [...new Set(ids)];

// The new step comes after `after`; each step in `before` then waits for it instead.
// `rowAfter` places it in the row: after that step, at the front for null, at the end when left out.
export function addStep(steps: Step[], step: NewStep, after: string[], before: string[], rowAfter?: string | null): Step[] {
  [...after, ...before].forEach((id) => requireStep(steps, id));
  const closed = steps.find((s) => before.includes(s.id) && isClosed(s.state));
  if (closed) throw new ActionError(`"${closed.title}" is already under way, so nothing unfinished can come before it`);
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

// The step in each `from` slot gives way to the one listed in `to`. The links stay with the slots,
// so the map keeps its shape and only the steps trade places.
function reseat(steps: Step[], from: string[], to: string[]): Step[] {
  const next = new Map(from.map((id, i) => [id, to[i]]));
  const moved = (id: string) => next.get(id) ?? id;
  const byId = new Map(steps.map((s) => [s.id, s]));
  return unlock(steps.map((slot) => ({ ...byId.get(moved(slot.id))!, dependsOn: slot.dependsOn.map(moved) })));
}

function requireMovable(steps: Step[], ids: string[]) {
  const closed = ids.map((id) => requireStep(steps, id)).find((s) => isClosed(s.state));
  if (closed) throw new ActionError(`"${closed.title}" is ${closedAs(closed.state === "wontdo")}, so it stays where it is`);
}

// Two steps trade places: in the row, and in what they wait for and what waits for them.
export function swapSteps(steps: Step[], id: string, withId: string): Step[] {
  if (id === withId) return steps;
  requireMovable(steps, [id, withId]);
  return reseat(steps, [id, withId], [withId, id]);
}

// One step is dragged onto another; those in between shift along. Closed steps do not move.
export function moveStep(steps: Step[], id: string, ontoId: string): Step[] {
  if (id === ontoId) return steps;
  requireMovable(steps, [id, ontoId]);
  const open = placesOf(steps)
    .flat()
    .filter((s) => !isClosed(s.state))
    .map((s) => s.id);
  const order = open.filter((other) => other !== id);
  order.splice(open.indexOf(ontoId), 0, id);
  return reseat(steps, open, order);
}

const change = (steps: Step[], id: string, changes: Partial<Step>) =>
  unlock(steps.map((s) => (s.id === id ? { ...s, ...changes } : s)));

// Order is a guide: a step can be finished before the ones ahead of it.
export function finishStep(steps: Step[], id: string, at: string): Step[] {
  const step = requireStep(steps, id);
  if (step.state === "done") return steps;
  // Why it was blocked no longer matters once it is done.
  return change(steps, id, { state: "done", doneAt: at, ...(step.state === "blocked" && { note: undefined }) });
}

// Given up: no longer needed. Like a finished step, it stops holding others back.
export function skipStep(steps: Step[], id: string, at: string): Step[] {
  if (requireStep(steps, id).state === "wontdo") return steps;
  return change(steps, id, { state: "wontdo", doneAt: at, note: undefined, waitingSince: undefined });
}

export function waitStep(steps: Step[], id: string, note: string | undefined, at: string): Step[] {
  const step = requireStep(steps, id);
  const workable = step.state === "ready" || step.state === "waiting" || (step.state === "blocked" && openIds(steps).has(id));
  if (!workable) throw new ActionError(`Only a step you can work on can wait: "${step.title}"`);
  return change(steps, id, { state: "waiting", note, waitingSince: step.state === "waiting" ? step.waitingSince : at });
}

export function blockStep(steps: Step[], id: string, note: string | undefined): Step[] {
  const step = requireStep(steps, id);
  if (isClosed(step.state)) throw new ActionError(`"${step.title}" is ${closedAs(step.state === "wontdo")}, so it cannot be blocked`);
  return change(steps, id, { state: "blocked", note, waitingSince: undefined });
}

// Ends waiting or blocked.
export function resumeStep(steps: Step[], id: string): Step[] {
  const step = requireStep(steps, id);
  if (!isStuck(step)) return steps;
  return change(steps, id, { state: "ready", note: undefined, waitingSince: undefined });
}

export function setStrict(steps: Step[], id: string, strict: boolean): Step[] {
  requireStep(steps, id);
  return change(steps, id, { strict: strict || undefined });
}

export function reopenStep(steps: Step[], id: string): Step[] {
  const step = requireStep(steps, id);
  if (!isClosed(step.state)) return steps;
  return change(steps, id, { state: "ready", doneAt: undefined, note: undefined, waitingSince: undefined });
}

// What closed a task, so what opening it brings back: the steps given up at that moment, or else its last ones.
export function closingSteps(steps: Step[]): string[] {
  const latest = steps.reduce((found, s) => (s.doneAt && s.doneAt > found ? s.doneAt : found), "");
  const givenUp = steps.filter((s) => s.state === "wontdo" && s.doneAt === latest);
  return givenUp.length ? givenUp.map((s) => s.id) : lastSteps(steps);
}

// A card shows the state of the task it stands for. Returns the same list when nothing differs.
export function mirrorStep(steps: Step[], id: string, title: string, closed: "done" | "wontdo" | null, at: string): Step[] {
  const step = requireStep(steps, id);
  const was = isClosed(step.state) ? step.state : null;
  if (step.title === title && was === closed) return steps;
  if (closed) return change(steps, id, { title, state: closed, doneAt: was === closed ? step.doneAt : at });
  return change(steps, id, { title, ...(was && { state: "ready", doneAt: undefined }) });
}

// A repeating task starts over with the same map.
export function restart(steps: Step[]): Step[] {
  return unlock(steps.map((s) => ({ ...s, state: "locked", note: undefined, waitingSince: undefined, doneAt: undefined })));
}
