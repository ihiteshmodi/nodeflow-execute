import { daysUntouched, finishedToday, isDue, STALE_AFTER_DAYS } from "@/modules/tasks/domain/schedule";
import { lastSteps } from "@/modules/tasks/domain/step-graph";
import { taskStatus, type Step, type StepState, type Task } from "@/modules/tasks/domain/task";
import { placesOf } from "@/modules/tasks/task-map/step-places";
import type { AppState } from "@/modules/state/app-state";
import { timeAgo } from "@/shared/calendar/time-ago";

export type DashboardFilter = "all" | "waiting" | "untouched";

export interface NodeView {
  stepId: string | null; // null is a task without steps, shown as one step
  title: string;
  state: StepState;
  waitingLabel: string | null;
  hasDetails: boolean;
  dependsOn: string[];
}

const waitingLabel = (note: string | undefined, since: string | undefined, now: number) =>
  ["waiting", note, since ? timeAgo(since, now) : null].filter(Boolean).join(" · ");

function stepNode(step: Step, now: number): NodeView {
  return {
    stepId: step.id,
    title: step.title,
    state: step.state,
    waitingLabel: step.state === "waiting" ? waitingLabel(step.note, step.waitingSince, now) : null,
    hasDetails: Boolean(step.details || step.links.length),
    dependsOn: step.dependsOn,
  };
}

function ownNode(task: Task, now: number): NodeView {
  return {
    stepId: null,
    title: task.title,
    state: task.waiting ? "waiting" : "ready",
    waitingLabel: task.waiting ? waitingLabel(task.waiting.note, task.waiting.since, now) : null,
    hasDetails: Boolean(task.details || task.links.length),
    dependsOn: [],
  };
}

function box(task: Task, today: string, now: number) {
  const places = task.steps.length
    ? placesOf(task.steps).map((place) => place.map((step) => stepNode(step, now)))
    : [[ownNode(task, now)]];
  const unfinished = places.findIndex((place) => place.some((n) => n.state !== "done"));
  const days = daysUntouched(task, today);
  return {
    id: task.id,
    title: task.title,
    category: task.category,
    starred: task.starred,
    done: task.steps.filter((s) => s.state === "done").length,
    total: task.steps.length,
    waiting: places.some((place) => place.some((n) => n.state === "waiting")),
    untouched: days >= STALE_AFTER_DAYS ? days : null,
    places,
    lastSteps: lastSteps(task.steps),
    current: unfinished === -1 ? places.length - 1 : unfinished,
  };
}

export type TaskBoxView = ReturnType<typeof box>;

const brief = ({ id, title, category }: Task) => ({ id, title, category });

export function presentDashboard(state: AppState, today: string, now: number, filter: DashboardFilter = "all") {
  const picked = state.tasks
    .filter((t) => ["doing", "waiting"].includes(taskStatus(t)))
    .sort((a, b) => Number(b.starred) - Number(a.starred) || a.pickedOn!.localeCompare(b.pickedOn!));
  const all = picked.map((t) => box(t, today, now));
  const waiting = all.filter((b) => b.waiting);
  const untouched = all.filter((b) => b.untouched !== null);

  return {
    boxes: filter === "waiting" ? waiting : filter === "untouched" ? untouched : all,
    counts: { waiting: waiting.length, untouched: untouched.length },
    finished: state.tasks.filter((t) => finishedToday(t, today)).map((t) => ({ ...brief(t), repeats: t.repeat !== null })),
    due: state.tasks.filter((t) => isDue(t, today)).map(brief),
  };
}

// What can still be picked up, for the dashboard's "Pick up a task" list.
export function pickable(state: AppState, search: string) {
  const wanted = search.trim().toLowerCase();
  return state.tasks
    .filter((t) => taskStatus(t) === "backlog" && `${t.title} ${t.category}`.toLowerCase().includes(wanted))
    .map(brief);
}
