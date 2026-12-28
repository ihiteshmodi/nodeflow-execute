import type { AppState, Routine } from "@/modules/state/app-state";
import { isLoose } from "@/modules/tasks/domain/loose-step";
import { isOwnStep } from "@/modules/tasks/domain/nesting";
import { isClosed, type Step, type Task } from "@/modules/tasks/domain/task";
import { ActionError } from "@/shared/errors/action-error";

// A name that matched nothing, or more than one thing; `choices` tells the agent what to send instead.
export class NameError extends ActionError {
  constructor(
    message: string,
    readonly choices: unknown[],
  ) {
    super(message);
  }
}

// `step` is null for a whole backlog entry: a task or a loose step.
export interface Item {
  task: Task;
  step: Step | null;
}

// A task that is still only its own step counts as one thing, not two with the same name.
export const namesake = (task: Task) => (isOwnStep(task) ? task.steps[0] : null);

interface Candidate<T> {
  value: T;
  ids: string[];
  name: string;
  details: Record<string, unknown>;
}

const plain = (text: string) => text.trim().toLowerCase();

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

const likeness = (wanted: string, name: string) => distance(plain(wanted), plain(name)) / Math.max(wanted.length, name.length);

function suggestions(wanted: string, names: string[]): string[] {
  const close = [...new Set(names)].filter((n) => plain(n).includes(plain(wanted)) || likeness(wanted, n) <= 0.34);
  return close.sort((a, b) => likeness(wanted, a) - likeness(wanted, b)).slice(0, 5);
}

function pick<T>(candidates: Candidate<T>[], wanted: string): T {
  const byId = candidates.find((c) => c.ids.includes(wanted.trim()));
  if (byId) return byId.value;

  const matches = candidates.filter((c) => plain(c.name) === plain(wanted));
  if (matches.length === 1) return matches[0].value;
  if (matches.length > 1) {
    throw new NameError(
      `More than one is called "${wanted}". Send the id of the one you mean instead of the name.`,
      matches.map((c) => ({ name: c.name, id: c.ids[0], ...c.details })),
    );
  }
  const close = suggestions(wanted, candidates.map((c) => c.name));
  const hint = close.length ? ` Did you mean ${close.map((n) => `"${n}"`).join(" or ")}?` : "";
  throw new NameError(`Nothing is called "${wanted}".${hint}`, close);
}

function entry(task: Task): Candidate<Item> {
  const own = namesake(task);
  return {
    value: { task, step: null },
    ids: own ? [task.id, own.id] : [task.id],
    name: task.title,
    details: { what: isLoose(task) || own ? "loose step" : "task", category: task.category, finished: task.doneOn !== null },
  };
}

function inside(task: Task, step: Step): Candidate<Item> {
  return {
    value: { task, step },
    ids: [step.id],
    name: step.title,
    details: { what: "step", task: task.title, category: step.category ?? task.category, finished: isClosed(step.state) },
  };
}

// A card is found by the name of the task behind it, so it is not listed a second time.
const stepsOf = (task: Task) => (namesake(task) ? [] : task.steps.filter((s) => !s.subtaskId).map((step) => inside(task, step)));

// Any task or step. With `inTask`, only the steps of that task.
export function findItem(state: AppState, name: string, inTask?: string): Item {
  if (inTask) {
    const task = findEntry(state, inTask);
    return namesake(task) ? pick([entry(task)], name) : pick(stepsOf(task), name);
  }
  return pick(state.tasks.flatMap((task) => [entry(task), ...stepsOf(task)]), name);
}

// A task or a loose step, never a step inside a task.
export function findEntry(state: AppState, name: string): Task {
  const named = state.tasks.some((t) => plain(t.title) === plain(name) || t.id === name.trim());
  if (!named) {
    const step = state.tasks.flatMap(stepsOf).find((c) => plain(c.name) === plain(name) || c.ids.includes(name.trim()));
    if (step) throw new ActionError(`"${step.name}" is a step of "${step.value.task.title}". Use the task's name here.`);
  }
  return pick(state.tasks.map(entry), name).task;
}

// A task that does not exist yet may be made, unless the name looks like a typing mistake.
export function findOrNewEntry(state: AppState, name: string, allowNew: boolean): Task | null {
  const known = state.tasks.some(
    (t) => plain(t.title) === plain(name) || t.id === name.trim() || t.steps.some((s) => plain(s.title) === plain(name)),
  );
  if (known) return findEntry(state, name);

  const typo = state.tasks.map((t) => t.title).filter((title) => distance(plain(title), plain(name)) <= 2);
  if (typo.length && !allowNew) {
    throw new NameError(`Nothing is called "${name}". Did you mean "${typo[0]}"? To make a new task anyway, also send new_task: true.`, typo);
  }
  return null;
}

export function findStepOf(task: Task, name: string): Step {
  return pick(
    task.steps.map((step) => ({ ...inside(task, step), value: step })),
    name,
  );
}

export function findRoutine(state: AppState, name: string): Routine {
  return pick(
    state.routines.map((r) => ({ value: r, ids: [r.id], name: r.title, details: { what: "routine" } })),
    name,
  );
}
