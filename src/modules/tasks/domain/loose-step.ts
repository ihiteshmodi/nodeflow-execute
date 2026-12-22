import type { Step, Task } from "./task";

export const isLoose = (task: Task) => task.steps.length === 0;

export const blankStep = (id: string, title: string, details = "", links: string[] = []): Step => ({
  id,
  title,
  details,
  links,
  dependsOn: [],
  state: "ready",
});

// A loose step that becomes part of a task: the entry gets one step, and its notes go with that step.
export function withOwnStep(task: Task, stepId: string, doneAt?: string): Task {
  let step: Step = { ...blankStep(stepId, task.title, task.details, task.links), category: task.category, ...(task.minutes && { minutes: task.minutes }) };
  if (task.doneOn) step = { ...step, state: "done", doneAt };
  else if (task.waiting) step = { ...step, state: "waiting", note: task.waiting.note, waitingSince: task.waiting.since };
  return { ...task, steps: [step], details: "", links: [], waiting: null };
}

// The reverse, for a task that is still nothing more than its one untouched step.
export function asLoose(task: Task): Task {
  const [step, ...others] = task.steps;
  if (!step || others.length || step.title !== task.title || step.state !== "ready") return task;
  return {
    ...task,
    steps: [],
    minutes: step.minutes,
    details: [task.details, step.details].filter(Boolean).join("\n"),
    links: [...new Set([...task.links, ...step.links])],
  };
}

// Data saved before loose steps existed: whatever is on the dashboard needs a real step.
export function upgradeTasks(tasks: Task[]): Task[] {
  return tasks.map((task) => (task.pickedOn && !task.doneOn && isLoose(task) ? withOwnStep(task, `${task.id}-step`) : task));
}
