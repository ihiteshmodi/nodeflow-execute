import { joinComments, withComments } from "./comments";
import { isClosed, type Step, type Task } from "./task";

// A step in no task. A task with no steps yet is not one.
export const isLoose = (task: Task) => !task.isTask && task.steps.length === 0;

export const blankStep = (id: string, title: string, details = "", links: string[] = []): Step => ({
  id,
  title,
  details,
  links,
  dependsOn: [],
  state: "ready",
});

// A loose step that becomes part of a task: the entry gets one step, and its notes and comments go with that step.
export function withOwnStep(task: Task, stepId: string, doneAt?: string): Task {
  let step: Step = {
    ...blankStep(stepId, task.title, task.details, task.links),
    category: task.category,
    ...(task.minutes && { minutes: task.minutes }),
    ...withComments(task.comments ?? []),
  };
  if (task.doneOn) step = { ...step, state: task.wontDo ? "wontdo" : "done", doneAt };
  else if (task.blocked) step = { ...step, state: "blocked", note: task.blocked.note };
  else if (task.waiting) step = { ...step, state: "waiting", note: task.waiting.note, waitingSince: task.waiting.since };
  return { ...task, steps: [step], details: "", links: [], comments: undefined, waiting: null, blocked: undefined };
}

// The waiting or blocked state of a step, as a loose step keeps it.
export const stuckFields = (step: Step): Pick<Task, "waiting" | "blocked"> => ({
  waiting: step.state === "waiting" ? { note: step.note, since: step.waitingSince! } : null,
  blocked: step.state === "blocked" ? { note: step.note } : undefined,
});

// The notes and links of a one-step task, wherever they were saved.
export const mergedNotes = (task: Pick<Task, "details" | "links">, step: Step) => ({
  details: [...new Set([task.details, step.details].filter(Boolean))].join("\n"),
  links: [...new Set([...task.links, ...step.links])],
});

// The reverse, for a task that is still nothing more than its one untouched step.
export function asLoose(task: Task): Task {
  const [step, ...others] = task.steps;
  if (task.isTask || !step || others.length || step.title !== task.title || isClosed(step.state) || step.state === "locked") return task;
  return {
    ...task,
    ...stuckFields(step),
    ...mergedNotes(task, step),
    comments: task.comments || step.comments ? joinComments(task.comments, step.comments) : undefined,
    steps: [],
    minutes: step.minutes,
  };
}

// Data saved before loose steps existed: whatever is on the dashboard needs a real step.
export function upgradeTasks(tasks: Task[]): Task[] {
  return tasks.map((task) => (task.pickedOn && !task.doneOn && isLoose(task) ? withOwnStep(task, `${task.id}-step`) : task));
}
