import { daysUntouched, finishedToday, isDue, STALE_AFTER_DAYS } from "@/modules/tasks/domain/schedule";
import { isLoose } from "@/modules/tasks/domain/loose-step";
import { groupOf, type GroupFilter } from "@/modules/tasks/domain/groups";
import { lastSteps } from "@/modules/tasks/domain/step-graph";
import { taskStatus, type Step, type StepState, type Task } from "@/modules/tasks/domain/task";
import { placesOf } from "@/modules/tasks/task-map/step-places";
import type { AppState } from "@/modules/state/app-state";
import { timeAgo } from "@/shared/calendar/time-ago";

export type DashboardFilter = "all" | "waiting" | "untouched";

export interface NodeView {
  stepId: string;
  title: string;
  state: StepState;
  waitingLabel: string | null;
  hasDetails: boolean;
  dependsOn: string[];
  swapLeft: string | null; // the card each arrow trades places with
  swapRight: string | null;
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
    swapLeft: null,
    swapRight: null,
  };
}

// Neighbours along the row; a done card neither moves nor makes way.
function withArrows(places: NodeView[][]) {
  const row = places.flat();
  const open = (n: NodeView | undefined) => (n && n.state !== "done" ? n.stepId : null);
  row.forEach((node, i) => {
    if (node.state === "done") return;
    node.swapLeft = open(row[i - 1]);
    node.swapRight = open(row[i + 1]);
  });
  return places;
}

function box(task: Task, extraCategories: string[], today: string, now: number) {
  const places = withArrows(placesOf(task.steps).map((place) => place.map((step) => stepNode(step, now))));
  const unfinished = places.findIndex((place) => place.some((n) => n.state !== "done"));
  const days = daysUntouched(task, today);
  return {
    id: task.id,
    title: task.title,
    category: task.category,
    group: groupOf(task, extraCategories),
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
  const all = picked.map((t) => box(t, state.extraCategories, today, now));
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
export function pickable(state: AppState, search: string, group: GroupFilter = "all") {
  const wanted = search.trim().toLowerCase();
  return state.tasks
    .filter((t) => taskStatus(t) === "backlog" && `${t.title} ${t.category}`.toLowerCase().includes(wanted))
    .filter((t) => group === "all" || groupOf(t, state.extraCategories) === group)
    .map((t) => ({ ...brief(t), steps: t.steps.length }));
}

const CANDIDATES_SHOWN = 30;

// Steps that can be added to a task: title matches first, then loose ones before open steps of other tasks.
export function addable(state: AppState, taskId: string, search: string) {
  const wanted = search.trim().toLowerCase();
  const has = (text: string | null) => (text ?? "").toLowerCase().includes(wanted);
  return state.tasks
    .filter((t) => t.id !== taskId && !t.doneOn)
    .flatMap((t) =>
      isLoose(t)
        ? [{ sourceId: t.id, sourceStepId: null as string | null, title: t.title, category: t.category, from: null as string | null }]
        : t.steps
            .filter((s) => s.state !== "done")
            .map((s) => ({ sourceId: t.id, sourceStepId: s.id, title: s.title, category: s.category ?? t.category, from: t.title })),
    )
    .filter((c) => has(c.title) || has(c.category) || has(c.from))
    .sort((a, b) => Number(has(b.title)) - Number(has(a.title)) || Number(a.from !== null) - Number(b.from !== null))
    .slice(0, CANDIDATES_SHOWN);
}
