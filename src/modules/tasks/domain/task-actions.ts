import { nextDueOn, type Recurrence } from "@/modules/execution/recurrence/recurrence";
import { addDays } from "@/shared/calendar/calendar-day";
import { ActionError } from "@/shared/errors/action-error";
import { parseTitle, schedule } from "./schedule";
import * as graph from "./step-graph";
import type { Step, Task } from "./task";

export const MAX_STARS = 3;

export interface ImportedTask {
  title: string;
  category: string;
  section?: string;
  details: string;
  links: string[];
  steps: { title: string; details: string; links: string[] }[];
  source: string;
}

type OnTask = { taskId: string };
type OnStep = OnTask & { stepId: string };

export type TaskAction =
  | { type: "task.add"; title: string; category: string; details?: string; scheduledFor?: string | null; repeat?: Recurrence | null }
  | ({ type: "task.update"; title: string; category: string; details: string; links: string[] } & OnTask)
  | ({ type: "task.delete" } & OnTask)
  | ({ type: "task.pickUp" } & OnTask)
  | ({ type: "task.putBack" } & OnTask)
  | ({ type: "task.finish" } & OnTask)
  | ({ type: "task.reopen" } & OnTask)
  | ({ type: "task.wait"; note?: string } & OnTask)
  | ({ type: "task.resume" } & OnTask)
  | ({ type: "task.star"; starred: boolean } & OnTask)
  | { type: "task.combine"; taskIds: string[]; title: string }
  | { type: "tasks.import"; tasks: ImportedTask[] }
  | ({ type: "step.add"; title: string; after: string[]; before: string[] } & OnTask)
  | ({ type: "step.connect"; from: string; to: string } & OnTask)
  | ({ type: "step.disconnect"; from: string; to: string } & OnTask)
  | ({ type: "step.move"; afterId: string } & OnStep)
  | ({ type: "step.update"; title: string; details: string; links: string[] } & OnStep)
  | ({ type: "step.wait"; note?: string } & OnStep)
  | ({ type: "step.resume" } & OnStep)
  | ({ type: "step.finish" } & OnStep)
  | ({ type: "step.reopen" } & OnStep)
  | ({ type: "step.delete" } & OnStep);

export interface TaskContext {
  today: string;
  now: string;
  newId: () => string;
}

function named(value: string, what: string): string {
  const title = typeof value === "string" ? value.trim() : "";
  if (!title) throw new ActionError(`${what} needs a name`);
  return title;
}

function webLinks(links: string[]): string[] {
  const cleaned = links.map((l) => l.trim()).filter(Boolean);
  const bad = cleaned.find((l) => !/^https?:\/\//i.test(l));
  if (bad) throw new ActionError(`Links must start with http:// or https://: ${bad}`);
  return cleaned;
}

function blankTask(ctx: TaskContext, title: string, category: string): Task {
  return {
    id: ctx.newId(),
    title,
    category: category.trim() || "Uncategorized",
    details: "",
    links: [],
    steps: [],
    pickedOn: null,
    doneOn: null,
    starred: false,
    waiting: null,
    createdOn: ctx.today,
    lastTouchedOn: ctx.today,
    scheduledFor: null,
    repeat: null,
    sources: [],
  };
}

const blankStep = (id: string, title: string, details = "", links: string[] = []): Step => ({
  id,
  title,
  details,
  links,
  dependsOn: [],
  state: "ready",
});

// A finished task leaves the dashboard. A repeating one goes back to the backlog for its next day.
function complete(task: Task, today: string): Task {
  const rest = { ...task, starred: false, waiting: null, lastTouchedOn: today };
  const next = task.repeat ? nextDueOn(task.repeat, addDays(today, 1)) : null;
  if (!next) return { ...rest, doneOn: today };
  return { ...rest, steps: graph.restart(task.steps), pickedOn: null, clearedOn: today, scheduledFor: next };
}

// The step map decides whether a task with steps is finished.
function withSteps(task: Task, steps: Step[], today: string): Task {
  const next = { ...task, steps, lastTouchedOn: today };
  if (graph.finished(steps)) return task.doneOn ? next : complete(next, today);
  return next.doneOn && steps.length ? { ...next, doneOn: null, pickedOn: next.pickedOn ?? today } : next;
}

// A task with no steps is shown as one step; adding to it makes that step real.
function ownStep(task: Task, ctx: TaskContext): Step {
  const step = blankStep(ctx.newId(), task.title);
  if (task.doneOn) return { ...step, state: "done", doneAt: ctx.now };
  if (!task.waiting) return step;
  return { ...step, state: "waiting", note: task.waiting.note, waitingSince: task.waiting.since };
}

function combine(tasks: Task[], taskIds: string[], name: string, ctx: TaskContext): Task[] {
  const chosen = [...new Set(taskIds)].map((id) => {
    const task = tasks.find((t) => t.id === id);
    if (!task) throw new ActionError(`Unknown task: ${id}`);
    if (task.pickedOn || task.doneOn) throw new ActionError(`Only backlog tasks can be combined: ${task.title}`);
    return task;
  });
  if (chosen.length < 2) throw new ActionError("Choose at least two tasks to combine");

  const steps = chosen.flatMap((t) => (t.steps.length ? t.steps : [blankStep(ctx.newId(), t.title, t.details, t.links)]));
  const combined: Task = {
    ...blankTask(ctx, named(name, "The combined task"), chosen[0].category),
    details: chosen
      .filter((t) => t.steps.length && t.details)
      .map((t) => `${t.title}: ${t.details}`)
      .join("\n"),
    links: chosen.filter((t) => t.steps.length).flatMap((t) => t.links),
    steps,
    sources: chosen.flatMap((t) => t.sources),
  };
  const gone = new Set(chosen.map((t) => t.id));
  return [...tasks.filter((t) => !gone.has(t.id)), combined];
}

function importTasks(tasks: Task[], incoming: ImportedTask[], ctx: TaskContext): Task[] {
  const known = new Set(tasks.flatMap((t) => t.sources));
  const added = incoming
    .filter((item) => !known.has(item.source))
    .map((item) => ({
      ...blankTask(ctx, named(item.title, "An imported task"), item.category),
      section: item.section,
      details: item.details,
      links: item.links,
      steps: item.steps.map((s) => blankStep(ctx.newId(), s.title, s.details, s.links)),
      sources: [item.source],
    }));
  return [...tasks, ...added];
}

function changeTask(task: Task, action: Extract<TaskAction, OnTask>, tasks: Task[], ctx: TaskContext): Task {
  const { today, now } = ctx;
  const touched = (changes: Partial<Task>): Task => ({ ...task, ...changes, lastTouchedOn: today });
  const steps = (next: Step[]) => withSteps(task, next, today);
  const picked = () => {
    if (!task.pickedOn || task.doneOn) throw new ActionError(`Pick up "${task.title}" first`);
  };

  switch (action.type) {
    case "task.update":
      return touched({
        title: named(action.title, "A task"),
        category: action.category.trim() || "Uncategorized",
        details: action.details.trim(),
        links: webLinks(action.links),
      });
    case "task.pickUp":
      if (task.doneOn) throw new ActionError(`"${task.title}" is already finished`);
      return task.pickedOn ? task : touched({ pickedOn: today });
    case "task.putBack":
      picked();
      return touched({ pickedOn: null, starred: false });
    case "task.finish": {
      if (task.doneOn) return task;
      const open = task.steps.filter((s) => s.state !== "done").length;
      if (open) throw new ActionError(`${open} ${open === 1 ? "step is" : "steps are"} still open`);
      return complete(task, today);
    }
    case "task.reopen": {
      if (!task.doneOn) return task;
      const last = graph.lastSteps(task.steps);
      const reopened = last.reduce((next, id) => graph.reopenStep(next, id), task.steps);
      return touched({ doneOn: null, pickedOn: task.pickedOn ?? today, steps: reopened });
    }
    case "task.wait":
      picked();
      if (task.steps.length) throw new ActionError(`Choose which step of "${task.title}" is waiting`);
      return touched({ waiting: { note: action.note?.trim() ?? "", since: task.waiting?.since ?? now } });
    case "task.resume":
      return touched({ waiting: null });
    case "task.star": {
      if (!action.starred) return { ...task, starred: false };
      picked();
      if (tasks.filter((t) => t.starred && t.id !== task.id).length >= MAX_STARS) {
        throw new ActionError(`Only ${MAX_STARS} tasks can be starred`);
      }
      return { ...task, starred: true };
    }
    case "step.add": {
      const step = { id: ctx.newId(), title: named(action.title, "A step"), details: "", links: [] };
      if (task.steps.length) return steps(graph.addStep(task.steps, step, action.after, action.before));
      const own = ownStep(task, ctx);
      return { ...withSteps(task, graph.addStep([own], step, [own.id], []), today), waiting: null };
    }
    case "step.connect":
      return steps(graph.connect(task.steps, action.from, action.to));
    case "step.disconnect":
      return steps(graph.disconnect(task.steps, action.from, action.to));
    case "step.move":
      return steps(graph.moveAfter(task.steps, action.stepId, action.afterId));
    case "step.update": {
      graph.requireStep(task.steps, action.stepId);
      const changes = { title: named(action.title, "A step"), details: action.details.trim(), links: webLinks(action.links) };
      return touched({ steps: task.steps.map((s) => (s.id === action.stepId ? { ...s, ...changes } : s)) });
    }
    case "step.wait":
      picked();
      return steps(graph.waitStep(task.steps, action.stepId, action.note?.trim() || undefined, now));
    case "step.resume":
      return steps(graph.resumeStep(task.steps, action.stepId));
    case "step.finish":
      return steps(graph.finishStep(task.steps, action.stepId, now));
    case "step.reopen":
      return steps(graph.reopenStep(task.steps, action.stepId));
    case "step.delete":
      return steps(graph.deleteStep(task.steps, action.stepId));
    default:
      throw new ActionError(`Unknown action: ${(action as { type: string }).type}`);
  }
}

export function applyTaskAction(tasks: Task[], action: TaskAction, ctx: TaskContext): Task[] {
  switch (action.type) {
    case "task.add": {
      const parsed = parseTitle(named(action.title, "A task"), ctx.today);
      const chosen = action.scheduledFor ?? parsed.scheduledFor;
      if (chosen && !/^\d{4}-\d{2}-\d{2}$/.test(chosen)) throw new ActionError(`Not a date: ${chosen}`);
      const when = schedule(chosen, action.repeat ?? null, ctx.today);
      if (when.repeat && !when.scheduledFor) throw new ActionError("That repeat rule never comes due");
      const task = blankTask(ctx, named(parsed.title, "A task"), action.category);
      return [...tasks, { ...task, ...when, details: action.details?.trim() ?? "" }];
    }
    case "task.combine":
      return combine(tasks, action.taskIds, action.title, ctx);
    case "tasks.import":
      return importTasks(tasks, action.tasks, ctx);
  }

  const task = tasks.find((t) => t.id === action.taskId);
  if (!task) throw new ActionError(`Unknown task: ${action.taskId}`);
  if (action.type === "task.delete") return tasks.filter((t) => t.id !== task.id);
  const changed = changeTask(task, action, tasks, ctx);
  return tasks.map((t) => (t.id === task.id ? changed : t));
}
