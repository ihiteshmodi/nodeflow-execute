import { daysUntouched, finishedToday, isDue, STALE_AFTER_DAYS } from "@/modules/tasks/domain/schedule";
import { looseStatus, stepStatus } from "@/modules/tasks/backlog/backlog-presenter";
import { isLoose } from "@/modules/tasks/domain/loose-step";
import { groupOf, type Group, type GroupFilter } from "@/modules/tasks/domain/groups";
import { boardOrder } from "@/modules/tasks/domain/board";
import { holdsTasks, isCard, isProject, parentOf } from "@/modules/tasks/domain/nesting";
import { placesOf } from "@/modules/tasks/domain/places";
import { isStuck, lastSteps } from "@/modules/tasks/domain/step-graph";
import { isClosed, taskStatus, type Step, type StepState, type Task } from "@/modules/tasks/domain/task";
import { homeView } from "@/modules/tasks/task-map/step-places";
import type { AppState } from "@/modules/state/app-state";
import { timeAgo } from "@/shared/calendar/time-ago";

export type DashboardFilter = "all" | "waiting" | "blocked" | "untouched";

export interface NodeView {
  stepId: string;
  title: string;
  state: StepState;
  stuckLabel: string | null; // why it is waiting or blocked
  orderNote: string | null; // what is still stuck before it, or what it needs first
  hasDetails: boolean;
  comments: number;
  dependsOn: string[];
  swapLeft: string | null; // the card each arrow trades places with
  swapRight: string | null;
  minutes: number | null;
  doneAt: string | null;
  subtask: TaskBoxView | null; // set when this card stands for a whole task
}

function stuckLabel(step: Step, now: number) {
  if (!isStuck(step)) return null;
  const since = step.state === "waiting" && step.waitingSince ? timeAgo(step.waitingSince, now) : null;
  return [step.state, step.note, since].filter(Boolean).join(" · ");
}

// Every step before this one, nearest first.
function earlier(step: Step, byId: Map<string, Step>, seen = new Set<string>()): Step[] {
  const direct = step.dependsOn.filter((id) => !seen.has(id)).map((id) => byId.get(id)!);
  direct.forEach((s) => seen.add(s.id));
  return [...direct, ...direct.flatMap((s) => earlier(s, byId, seen))];
}

function orderNote(step: Step, byId: Map<string, Step>) {
  if (step.state !== "ready" && !(step.state === "locked" && step.strict)) return null;
  const open = earlier(step, byId).filter((s) => !isClosed(s.state));
  const stuck = open.find(isStuck);
  if (step.state === "ready") return stuck ? `${stuck.title} still ${stuck.state}` : null;
  const needed = stuck ?? open[0];
  return needed ? `needs ${needed.title}` : null;
}

function stepNode(step: Step, byId: Map<string, Step>, now: number): NodeView {
  return {
    stepId: step.id,
    title: step.title,
    state: step.state,
    stuckLabel: stuckLabel(step, now),
    orderNote: orderNote(step, byId),
    hasDetails: Boolean(step.details || step.links.length),
    comments: step.comments?.length ?? 0,
    dependsOn: step.dependsOn,
    swapLeft: null,
    swapRight: null,
    minutes: step.minutes ?? null,
    doneAt: step.doneAt ?? null,
    subtask: null,
  };
}

// Neighbours along the row; a closed card neither moves nor makes way.
function withArrows(places: NodeView[][]) {
  const row = places.flat();
  const open = (n: NodeView | undefined) => (n && !isClosed(n.state) ? n.stepId : null);
  row.forEach((node, i) => {
    if (isClosed(node.state)) return;
    node.swapLeft = open(row[i - 1]);
    node.swapRight = open(row[i + 1]);
  });
  return places;
}

function box(task: Task, state: AppState, today: string, now: number): TaskBox {
  const byId = new Map(task.steps.map((s) => [s.id, s]));
  const places = withArrows(
    placesOf(task.steps).map((place) =>
      place.map((step) => {
        const behind = state.tasks.find((t) => t.id === step.subtaskId);
        return { ...stepNode(step, byId, now), subtask: behind ? box(behind, state, today, now) : null };
      }),
    ),
  );
  const unfinished = places.findIndex((place) => place.some((n) => !isClosed(n.state)));
  const days = daysUntouched(task, today);
  const count = (status: "waiting" | "blocked") =>
    places.flat().reduce((sum, n) => sum + (n.state === status ? 1 : 0) + (n.subtask?.[status] ?? 0), 0);
  return {
    id: task.id,
    title: task.title,
    parentTitle: parentOf(state.tasks, task.id)?.title ?? null,
    category: task.category,
    group: groupOf(task, state.extraCategories),
    starred: task.starred,
    done: task.steps.filter((s) => s.state === "done").length,
    skipped: task.steps.filter((s) => s.state === "wontdo").length,
    total: task.steps.length,
    comments: task.comments?.length ?? 0,
    waiting: count("waiting"),
    blocked: count("blocked"),
    untouched: days >= STALE_AFTER_DAYS ? days : null,
    places,
    home: homeView(places),
    lastSteps: lastSteps(task.steps),
    current: unfinished === -1 ? places.length - 1 : unfinished,
  };
}

interface TaskBox {
  id: string;
  title: string;
  parentTitle: string | null;
  category: string;
  group: Group;
  starred: boolean;
  done: number;
  skipped: number; // given up as won't do
  total: number;
  comments: number; // on the task itself
  waiting: number;
  blocked: number;
  untouched: number | null;
  places: NodeView[][];
  home: ReturnType<typeof homeView<NodeView>>;
  lastSteps: string[];
  current: number;
}

export type TaskBoxView = TaskBox;

const brief = ({ id, title, category }: Task) => ({ id, title, category });

// A line of Quick wins: a loose step, or one picked up on its own (which has a step of its own name).
function quickWin(task: Task, today: string) {
  const step = task.steps[0];
  const days = daysUntouched(task, today);
  return {
    taskId: task.id,
    title: task.title,
    stepId: step?.id ?? null,
    minutes: (step ? step.minutes : task.minutes) ?? null,
    picked: task.pickedOn !== null,
    status: step ? stepStatus(step) : looseStatus(task),
    untouched: days >= STALE_AFTER_DAYS ? days : null,
  };
}

export type QuickWin = ReturnType<typeof quickWin>;

const quickest = (tasks: Task[], today: string) =>
  tasks.map((t) => quickWin(t, today)).sort((a, b) => (a.minutes ?? Infinity) - (b.minutes ?? Infinity));

export function presentDashboard(state: AppState, today: string, now: number, filter: DashboardFilter = "all") {
  const onBoard = boardOrder(state.tasks);
  const all = onBoard.map((t) => box(t, state, today, now));
  const waiting = all.filter((b) => b.waiting);
  const blocked = all.filter((b) => b.blocked);
  const untouched = all.filter((b) => b.untouched !== null);
  const filtered = { all, waiting, blocked, untouched }[filter];
  // An item with no task of its own is a step, never a task: it shows in Quick wins, not in a box.
  const alone = new Set(state.tasks.filter((t) => !isProject(t) && !parentOf(state.tasks, t.id)).map((t) => t.id));
  const matching = new Set(filtered.map((b) => b.id));
  const notPicked = state.tasks.filter(
    (t) => alone.has(t.id) && !t.pickedOn && !t.doneOn && !t.waiting && !t.blocked && (!t.scheduledFor || t.scheduledFor <= today),
  );
  const inFocus = [...onBoard.filter((t) => alone.has(t.id)), ...notPicked].filter((t) => groupOf(t, state.extraCategories) === "focus");

  return {
    order: onBoard
      .filter((t) => !alone.has(t.id))
      .map(({ id, title, starred }) => ({ id, title, starred, section: starred ? "starred" : "other" })),
    quickWins: {
      picked: quickest(onBoard.filter((t) => alone.has(t.id) && matching.has(t.id)), today),
      all: quickest(inFocus, today),
    },
    boxes: filtered.filter((b) => !alone.has(b.id)),
    counts: { waiting: waiting.length, blocked: blocked.length, untouched: untouched.length },
    finished: state.tasks
      .filter((t) => finishedToday(t, today))
      .map((t) => ({ ...brief(t), repeats: t.repeat !== null, wontDo: t.wontDo === true })),
    due: state.tasks.filter((t) => isDue(t, today)).map(brief),
  };
}

const stepTitles = (box: TaskBoxView): string[] =>
  box.places.flat().flatMap((n) => [n.title, ...(n.subtask ? stepTitles(n.subtask) : [])]);

// What the dashboard's search finds: the task boxes, then the quick wins that are on the board.
export function searchBoard(state: AppState, today: string, now: number, search: string) {
  const wanted = search.trim().toLowerCase();
  const has = (text: string) => text.toLowerCase().includes(wanted);
  const { boxes, quickWins } = presentDashboard(state, today, now);
  const categoryOf = new Map(state.tasks.map((t) => [t.id, t.category]));

  return {
    tasks: boxes
      .flatMap((box) => {
        const named = has(box.title) || has(box.category);
        const step = named ? undefined : stepTitles(box).find(has);
        return named || step ? [{ id: box.id, title: box.title, category: box.category, step: step ?? null }] : [];
      })
      .sort((a, b) => Number(has(b.title)) - Number(has(a.title))),
    wins: quickWins.picked
      .map((w) => ({ id: w.taskId, title: w.title, category: categoryOf.get(w.taskId)! }))
      .filter((w) => has(w.title) || has(w.category)),
  };
}

// What can still be picked up, for the dashboard's "Pick up a task" list.
export function pickable(state: AppState, search: string, group: GroupFilter = "all") {
  const wanted = search.trim().toLowerCase();
  return state.tasks
    .filter((t) => taskStatus(t) === "backlog" && `${t.title} ${t.category}`.toLowerCase().includes(wanted))
    .filter((t) => group === "all" || groupOf(t, state.extraCategories) === group)
    .map((t) => ({ ...brief(t), steps: t.steps.length, parent: parentOf(state.tasks, t.id)?.title ?? null }));
}

const CANDIDATES_SHOWN = 30;

// What can be added to a task: steps, and whole tasks as one card. Title matches come first,
// then whatever stands on its own, then open steps of other tasks.
export function addable(state: AppState, taskId: string, search: string) {
  const wanted = search.trim().toLowerCase();
  const has = (text: string | null) => (text ?? "").toLowerCase().includes(wanted);
  const target = state.tasks.find((t) => t.id === taskId)!;
  const nestable = (t: Task) => !parentOf(state.tasks, taskId) && !parentOf(state.tasks, t.id) && !holdsTasks(t) && !t.repeat && !target.repeat;
  const whole = (t: Task, steps: number) => ({
    sourceId: t.id,
    sourceStepId: null as string | null,
    title: t.title,
    category: t.category,
    from: null as string | null,
    steps,
  });

  return state.tasks
    .filter((t) => t.id !== taskId && !t.doneOn)
    .flatMap((t) => [
      ...(isLoose(t) ? [whole(t, 0)] : []),
      ...(isProject(t) && nestable(t) ? [whole(t, t.steps.length)] : []),
      ...t.steps
        .filter((s) => !isClosed(s.state) && !isCard(s))
        .map((s) => ({ sourceId: t.id, sourceStepId: s.id, title: s.title, category: s.category ?? t.category, from: t.title, steps: 0 })),
    ])
    .filter((c) => has(c.title) || has(c.category) || has(c.from))
    .sort((a, b) => Number(has(b.title)) - Number(has(a.title)) || Number(a.from !== null) - Number(b.from !== null))
    .slice(0, CANDIDATES_SHOWN);
}
