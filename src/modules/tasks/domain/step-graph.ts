import { ActionError } from "@/shared/errors/action-error";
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

// Waiting and done steps stay as they are; the others are locked or ready according to their links.
function unlock(steps: Step[]): Step[] {
  const done = new Set(steps.filter((s) => s.state === "done").map((s) => s.id));
  return steps.map((step) => {
    if (step.state === "done" || step.state === "waiting") return step;
    return { ...step, state: step.dependsOn.every((id) => done.has(id)) ? "ready" : "locked" };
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

// Every change to the links goes through here, so the map can never become impossible.
function relinked(steps: Step[]): Step[] {
  if (hasLoop(steps)) throw new ActionError("That would make the steps wait for each other in a loop");
  const done = new Set(steps.filter((s) => s.state === "done").map((s) => s.id));
  for (const step of steps) {
    if ((step.state === "done" || step.state === "waiting") && !step.dependsOn.every((id) => done.has(id))) {
      throw new ActionError(`"${step.title}" is already under way, so nothing unfinished can come before it`);
    }
  }
  return unlock(steps);
}

const unique = (ids: string[]) => [...new Set(ids)];

// The new step comes after `after`; each step in `before` then waits for it instead.
export function addStep(steps: Step[], step: NewStep, after: string[], before: string[]): Step[] {
  [...after, ...before].forEach((id) => requireStep(steps, id));
  const rewired = steps.map((s) =>
    before.includes(s.id) ? { ...s, dependsOn: unique([...s.dependsOn.filter((d) => !after.includes(d)), step.id]) } : s,
  );
  return relinked([...rewired, { ...step, dependsOn: unique(after), state: step.state ?? "locked" }]);
}

export function connect(steps: Step[], from: string, to: string): Step[] {
  requireStep(steps, from);
  requireStep(steps, to);
  return relinked(steps.map((s) => (s.id === to ? { ...s, dependsOn: unique([...s.dependsOn, from]) } : s)));
}

export function disconnect(steps: Step[], from: string, to: string): Step[] {
  requireStep(steps, to);
  return relinked(steps.map((s) => (s.id === to ? { ...s, dependsOn: s.dependsOn.filter((d) => d !== from) } : s)));
}

// Takes a step out of the map; whatever waited for it now waits for what it waited for.
function detach(steps: Step[], id: string): Step[] {
  const { dependsOn } = requireStep(steps, id);
  return steps
    .filter((s) => s.id !== id)
    .map((s) => (s.dependsOn.includes(id) ? { ...s, dependsOn: unique(s.dependsOn.flatMap((d) => (d === id ? dependsOn : [d]))) } : s));
}

export function deleteStep(steps: Step[], id: string): Step[] {
  return relinked(detach(steps, id));
}

// Puts a step straight after another one, in front of everything that waited for that one.
export function moveAfter(steps: Step[], id: string, afterId: string): Step[] {
  if (id === afterId) return steps;
  requireStep(steps, afterId);
  const moved = requireStep(steps, id);
  const rest = detach(steps, id).map((s) =>
    s.dependsOn.includes(afterId) ? { ...s, dependsOn: s.dependsOn.map((d) => (d === afterId ? id : d)) } : s,
  );
  return relinked([...rest, { ...moved, dependsOn: [afterId] }]);
}

const change = (steps: Step[], id: string, changes: Partial<Step>) =>
  unlock(steps.map((s) => (s.id === id ? { ...s, ...changes } : s)));

export function finishStep(steps: Step[], id: string, at: string): Step[] {
  const step = requireStep(steps, id);
  if (step.state === "locked") throw new ActionError(`"${step.title}" is locked until the steps before it are done`);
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
  if (steps.some((s) => s.dependsOn.includes(id) && (s.state === "done" || s.state === "waiting"))) {
    throw new ActionError(`Reopen the later step first; it was built on "${step.title}"`);
  }
  return change(steps, id, { state: "ready", doneAt: undefined, note: undefined, waitingSince: undefined });
}

// A repeating task starts over with the same map.
export function restart(steps: Step[]): Step[] {
  return unlock(steps.map((s) => ({ ...s, state: "locked", note: undefined, waitingSince: undefined, doneAt: undefined })));
}
