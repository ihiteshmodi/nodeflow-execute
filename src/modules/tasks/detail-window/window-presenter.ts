import { looseStatus, projectStatus, stepStatus } from "@/modules/tasks/backlog/backlog-presenter";
import { repeatChoiceOf } from "@/modules/tasks/backlog/repeat-options";
import { allCategories } from "@/modules/tasks/category-options";
import { joinComments, newestFirst } from "@/modules/tasks/domain/comments";
import { groupOf } from "@/modules/tasks/domain/groups";
import { isLoose, mergedNotes } from "@/modules/tasks/domain/loose-step";
import { isCard, isOwnStep, isProject, parentOf } from "@/modules/tasks/domain/nesting";
import { placesOf } from "@/modules/tasks/domain/places";
import { lastSteps } from "@/modules/tasks/domain/step-graph";
import { isClosed, type Step, type StepState, type Task } from "@/modules/tasks/domain/task";
import type { Action } from "@/modules/state/actions";
import type { AppState } from "@/modules/state/app-state";

const PILLS: Record<StepState, "Ready" | "Locked" | "Waiting" | "Blocked" | "Done" | "Won't do"> = {
  ready: "Ready",
  locked: "Locked",
  waiting: "Waiting",
  blocked: "Blocked",
  done: "Done",
  wontdo: "Won't do",
};

// The notes, links and comments the window shows for a task, one of its steps, or a single step.
function contentOf(task: Task, step?: Step) {
  if (isProject(task)) {
    const item = step ?? task;
    return { details: item.details, links: item.links, comments: item.comments ?? [] };
  }
  const only = task.steps[0];
  return only
    ? { ...mergedNotes(task, only), comments: joinComments(task.comments, only.comments) }
    : { details: task.details, links: task.links, comments: task.comments ?? [] };
}

// The steps in the order the dashboard shows them. Closed ones are folded away, all but the last.
function stepList(task: Task, tasks: Task[]) {
  const ordered = placesOf(task.steps).flat();
  const last = ordered.reduce<Step | null>(
    (latest, s) => (isClosed(s.state) && (!latest || (s.doneAt ?? "") >= (latest.doneAt ?? "")) ? s : latest),
    null,
  );
  const followers = (id: string) => task.steps.filter((s) => s.dependsOn.includes(id)).map((s) => s.id);
  return ordered.map((step, i) => {
    // A step that is a task of its own opens that task, so it is marked from there.
    const card = tasks.find((t) => t.id === step.subtaskId);
    const content = card ? contentOf(card) : contentOf(task, step);
    return {
      id: step.id,
      number: i + 1,
      title: step.title,
      pill: PILLS[step.state],
      done: isClosed(step.state), // done, or given up
      folded: isClosed(step.state) && step !== last,
      cardTaskId: step.subtaskId ?? null,
      followers: followers(step.id), // what a step added after this one goes in front of
      notes: Boolean(content.details.trim()),
      links: content.links.length,
      comments: content.comments.length,
    };
  });
}

export type StepLine = ReturnType<typeof stepList>[number];

// Everything the window shows for a task, one of its steps, or a single step.
export function presentWindow(state: AppState, today: string, panel: { taskId: string; stepId: string | null }) {
  const task = state.tasks.find((t) => t.id === panel.taskId);
  if (!task) return null;
  // A one-step task named after its step is one thing, whichever of the two was opened.
  const single = !isProject(task);
  const step = single ? task.steps[0] : task.steps.find((s) => s.id === panel.stepId);
  const mode: "task" | "step" | "single" = single ? "single" : step ? "step" : "task";
  const parent = parentOf(state.tasks, task.id);
  const item = step ?? task;
  const repeat = repeatChoiceOf(task.repeat);
  const minutes = task.steps.filter((s) => !isCard(s) && !isClosed(s.state)).reduce((sum, s) => sum + (s.minutes ?? 0), 0);
  const looseReason = task.blocked?.note ?? task.waiting?.note ?? "";
  const stepReason = step?.state === "waiting" || step?.state === "blocked" ? (step.note ?? "") : "";
  const content = contentOf(task, step);

  return {
    mode,
    taskId: task.id,
    stepId: step?.id ?? null,
    comments: newestFirst(content.comments),
    title: item.title,
    details: content.details,
    links: content.links,
    taskTitle: task.title,
    category: task.category,
    categories: allCategories(state.tasks),
    group: groupOf(task, state.extraCategories),
    status: step ? stepStatus(step) : isLoose(task) ? looseStatus(task) : projectStatus(task, state.tasks),
    reason: step ? stepReason : looseReason,
    minutes: (step ? step.minutes : task.minutes) ?? null,
    totalMinutes: minutes,
    schedule: { scheduledFor: task.scheduledFor, repeat: repeat.option, days: repeat.days, monthDay: repeat.monthDay },
    picked: task.pickedOn !== null && !task.doneOn,
    done: task.doneOn !== null,
    section: task.section ?? null,
    parent: parent ? { id: parent.id, title: parent.title, cardId: parent.steps.find((s) => s.subtaskId === task.id)!.id } : null,
    steps: mode === "task" ? stepList(task, state.tasks) : [],
    lastSteps: lastSteps(task.steps),
    strict: step?.strict ?? false,
    comesAfter: step ? task.steps.filter((s) => s.id !== step.id).map((s) => ({ id: s.id, title: s.title, checked: step.dependsOn.includes(s.id) })) : [],
    dependsOn: step?.dependsOn ?? [],
    followers: step ? task.steps.filter((s) => s.dependsOn.includes(step.id)).map((s) => s.id) : [],
    today,
  };
}

export type WindowView = NonNullable<ReturnType<typeof presentWindow>>;

// The unfinished tasks an item or a step can be moved into.
export function moveTargets(state: AppState, taskId: string, search: string) {
  const wanted = search.trim().toLowerCase();
  const named = (t: { title: string }) => Number(t.title.toLowerCase().includes(wanted));
  return state.tasks
    .filter((t) => t.id !== taskId && !t.doneOn && isProject(t) && `${t.title} ${t.category}`.toLowerCase().includes(wanted))
    .map(({ id, title, category }) => ({ id, title, category }))
    .sort((a, b) => named(b) - named(a) || a.title.localeCompare(b.title));
}

// It becomes the last step of the task it moves into. `stepId` is null for a loose step.
export function moveToTask(state: AppState, targetId: string, taskId: string, stepId: string | null): Action {
  const target = state.tasks.find((t) => t.id === targetId)!;
  return { type: "step.take", taskId: targetId, sourceId: taskId, sourceStepId: stepId, after: lastSteps(target.steps), before: [] };
}

// The name to offer as a new task: what was typed, unless an unfinished task, or the step itself, already has it.
export function newTaskName(state: AppState, itemTitle: string, search: string) {
  const name = search.trim();
  const same = (title: string) => title.toLowerCase() === name.toLowerCase();
  if (!name || same(itemTitle) || state.tasks.some((t) => !t.doneOn && isProject(t) && same(t.title))) return null;
  return name;
}

// The new task takes the step's category.
export const moveToNewTask = (taskId: string, stepId: string | null, title: string): Action => ({
  type: "task.add",
  title,
  category: "",
  steps: [{ taskId, stepId }],
});

export interface ItemFields {
  title: string;
  details: string;
  links: string[];
  category: string;
}

// The name, notes and links are saved on the step for a step, and on the task otherwise.
// They are saved together with the category, so one save can never put back what another changed.
export function itemActions(state: AppState, taskId: string, stepId: string | null, fields: ItemFields, saved: ItemFields): Action[] {
  const task = state.tasks.find((t) => t.id === taskId)!;
  if (!stepId) return [{ type: "task.update", taskId, ...fields }];
  const { title, details, links, category } = fields;
  const own = isOwnStep(task);
  const actions: Action[] = [];
  const rewritten = pendingSave(saved, { title, details, links }) !== null;
  if (rewritten) actions.push({ type: "step.update", taskId, stepId, title, details, links });
  // Notes an older save left on a one-step task are now on its step, so the task's copy goes.
  const leftover = own && rewritten && Boolean(task.details || task.links.length);
  if (category !== saved.category || leftover) {
    actions.push({
      type: "task.update",
      taskId,
      title: own ? title : task.title,
      category,
      details: leftover ? "" : task.details,
      links: leftover ? [] : task.links,
    });
  }
  return actions;
}

// What typed changes would save over the saved values; null when nothing differs.
export function pendingSave<T extends object>(saved: T, edits: Partial<T>): T | null {
  const changed = (Object.keys(edits) as (keyof T)[]).some((key) => JSON.stringify(edits[key]) !== JSON.stringify(saved[key]));
  return changed ? { ...saved, ...edits } : null;
}
