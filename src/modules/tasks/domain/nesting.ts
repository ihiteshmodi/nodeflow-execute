import { ActionError } from "@/shared/errors/action-error";
import { isLoose } from "./loose-step";
import type { Step, Task } from "./task";

// A card can stand for a whole other task. It goes one level deep, no further.
export const isCard = (step: Step) => step.subtaskId !== undefined;
export const holdsTasks = (task: Task) => task.steps.some(isCard);
export const parentOf = (tasks: Task[], childId: string) => tasks.find((t) => t.steps.some((s) => s.subtaskId === childId));

// A task picked up on its own is named after its only step, and counts as that step.
export const isOwnStep = (task: Task, title = task.title) => !task.isTask && task.steps.length === 1 && task.steps[0].title === title;
export const isProject = (task: Task) => !isLoose(task) && !isOwnStep(task);

export function requireNesting(tasks: Task[], parent: Task, child: Task): void {
  const holder = parentOf(tasks, child.id);
  if (parent.id === child.id) throw new ActionError(`"${child.title}" is already that task`);
  if (holder) throw new ActionError(`"${child.title}" is already inside "${holder.title}"`);
  if (parentOf(tasks, parent.id) || holdsTasks(child)) throw new ActionError("Tasks go inside tasks one level deep");
  if (child.doneOn) throw new ActionError(`"${child.title}" is already finished`);
  if (child.repeat || parent.repeat) throw new ActionError("A repeating task cannot go inside another, or hold one");
}
