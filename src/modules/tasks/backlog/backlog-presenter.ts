import { daysUntouched, isDue, STALE_AFTER_DAYS } from "@/modules/tasks/domain/schedule";
import { isLoose } from "@/modules/tasks/domain/loose-step";
import { isCard, isProject, parentOf } from "@/modules/tasks/domain/nesting";
import { categoryGroup, groupOf, type Group, type GroupFilter } from "@/modules/tasks/domain/groups";
import { onBoard } from "@/modules/tasks/domain/board";
import { isClosed, type ItemStatus, type Step, type Task } from "@/modules/tasks/domain/task";
import type { AppState } from "@/modules/state/app-state";
import { formatDay, localDate } from "@/shared/calendar/calendar-day";
import { NOT_DONE } from "./backlog-filters";

export type BacklogSection = "steps" | "tasks";
export type Sort = "recent" | "name" | "time";

const closedStatus = (task: Task): ItemStatus => (task.wontDo ? "wontdo" : "done");

export const looseStatus = (task: Task): ItemStatus => (task.doneOn ? closedStatus(task) : task.blocked ? "blocked" : task.waiting ? "waiting" : "open");

export const stepStatus = (step: Step): ItemStatus => (step.state === "locked" || step.state === "ready" ? "open" : step.state);

// A task's status comes from its steps, including those of the tasks inside it.
export function projectStatus(task: Task, tasks: Task[]): ItemStatus {
  if (task.doneOn) return closedStatus(task);
  const steps = task.steps.flatMap((step) => (isCard(step) ? (tasks.find((t) => t.id === step.subtaskId)?.steps ?? []) : [step]));
  return steps.some((s) => s.state === "blocked") ? "blocked" : steps.some((s) => s.state === "waiting") ? "waiting" : "open";
}

const idleDays = (task: Task, today: string) => {
  const days = daysUntouched(task, today);
  return days >= STALE_AFTER_DAYS ? days : null;
};

const said = (entry: { comments?: { text: string }[] }) => entry.comments?.map((c) => c.text) ?? [];

// One line of either section. `stepId` is set for a step that is part of a task.
function entryRow(task: Task, group: Group, today: string) {
  return {
    key: task.id,
    taskId: task.id,
    stepId: null as string | null,
    title: task.title,
    category: task.category,
    group,
    task: false, // a named result made of steps, whose status follows them
    taskTitle: null as string | null,
    assigned: false, // a step inside a task, which the dashboard switch and the group belong to
    switchable: true,
    status: looseStatus(task),
    within: null as ItemStatus | null, // Tasks view: the status of the task holding this one
    reason: task.blocked?.note ?? task.waiting?.note ?? null,
    steps: task.steps.length,
    stepsDone: task.steps.filter((s) => s.state === "done").length,
    stepsSkipped: task.steps.filter((s) => s.state === "wontdo").length,
    picked: task.pickedOn !== null && !task.doneOn,
    idle: idleDays(task, today),
    due: isDue(task, today),
    when: task.scheduledFor && !task.doneOn ? (isDue(task, today) ? "Due" : `Due ${formatDay(task.scheduledFor)}`) : null,
    repeats: task.repeat !== null,
    doneOn: task.doneOn ? formatDay(task.doneOn) : null,
    minutes: task.minutes ?? null,
    comments: task.comments?.length ?? 0,
    inside: [] as Inside[],
    text: [task.title, task.details, task.section ?? "", ...said(task), ...task.steps.flatMap((s) => [s.title, ...said(s)])].join(" "),
    touched: `${task.lastTouchedOn} ${task.createdOn}`,
  };
}

export type BacklogRow = ReturnType<typeof entryRow>;

function stepRow(task: Task, step: Step, group: Group, path: string, today: string): BacklogRow {
  // A picked-up step on its own is a one-step task named after itself, which is not being "in a task".
  const assigned = isProject(task);
  return {
    ...entryRow(task, group, today),
    key: `${task.id}:${step.id}`,
    stepId: step.id,
    title: step.title,
    category: step.category ?? task.category,
    taskTitle: path,
    assigned,
    switchable: !assigned,
    status: stepStatus(step),
    reason: step.state === "blocked" || step.state === "waiting" ? (step.note ?? null) : null,
    steps: 0,
    stepsDone: 0,
    stepsSkipped: 0,
    due: false,
    when: null,
    repeats: false,
    doneOn: step.doneAt ? formatDay(localDate(new Date(step.doneAt))) : null,
    minutes: step.minutes ?? null,
    comments: (step.comments?.length ?? 0) + (assigned ? 0 : (task.comments?.length ?? 0)),
    text: [step.title, step.details, path, task.section ?? "", ...said(step)].join(" "),
  };
}

export interface Inside {
  id: string;
  title: string;
  done: boolean; // done, or given up
  // Set when the card is a task of its own.
  task: { id: string; done: number; skipped: number; total: number; picked: boolean; inside: Inside[] } | null;
}

// The cards of a task, with what is in the ones that are tasks themselves.
function insideOf(task: Task, tasks: Task[]): Inside[] {
  return task.steps.map((step) => {
    const child = tasks.find((t) => t.id === step.subtaskId);
    return {
      id: step.id,
      title: step.title,
      done: isClosed(step.state),
      task: child
        ? {
            id: child.id,
            done: child.steps.filter((s) => s.state === "done").length,
            skipped: child.steps.filter((s) => s.state === "wontdo").length,
            total: child.steps.length,
            picked: child.pickedOn !== null && !child.doneOn,
            inside: insideOf(child, tasks),
          }
        : null,
    };
  });
}

// Every step, loose or not; or the tasks built from them, each listed inside the task that holds it.
function rows(state: AppState, section: BacklogSection, today: string, onDashboard = false): BacklogRow[] {
  return state.tasks.flatMap((task) => {
    const group = groupOf(task, state.extraCategories);
    const parent = parentOf(state.tasks, task.id);
    // A task inside one that is on the dashboard is on it too, in that task's box.
    if (onDashboard && !onBoard(task) && !(parent && onBoard(parent))) return [];
    if (section === "tasks") {
      // A step picked up on its own is stored as a one-step task, but it is not a task to the user.
      if (!isProject(task)) return [];
      const inside = insideOf(task, state.tasks);
      const names = inside.flatMap((i) => [i.title, ...(i.task?.inside.map((s) => s.title) ?? [])]);
      const row = entryRow(task, group, today);
      const holder = parent && (!onDashboard || onBoard(parent)) ? parent : null;
      const within = holder ? projectStatus(holder, state.tasks) : null;
      return [{ ...row, task: true, status: projectStatus(task, state.tasks), within, inside, text: [row.text, ...names].join(" ") }];
    }
    if (isLoose(task)) return [entryRow(task, group, today)];
    const path = parent ? `${parent.title} › ${task.title}` : task.title;
    return task.steps.filter((s) => !isCard(s)).map((s) => stepRow(task, s, group, path, today));
  });
}

// A task inside a listed task is reached through it, so it gets no line of its own.
function withStatus(list: BacklogRow[], statuses: ItemStatus[]) {
  const wants = (status: ItemStatus) => statuses.length === 0 || statuses.includes(status);
  return list.filter((r) => wants(r.status) && !(r.within && wants(r.within)));
}

export type Membership = "all" | "free" | "tasked";

// Due items come first whatever the order; "recent" puts the newest first.
function sorted(list: BacklogRow[], sort: Sort, position: Map<string, number>) {
  const by: Record<Sort, (a: BacklogRow, b: BacklogRow) => number> = {
    recent: (a, b) => b.touched.localeCompare(a.touched) || position.get(b.taskId)! - position.get(a.taskId)!,
    name: (a, b) => a.title.localeCompare(b.title),
    time: (a, b) => (a.minutes ?? Number.MAX_SAFE_INTEGER) - (b.minutes ?? Number.MAX_SAFE_INTEGER),
  };
  return [...list].sort((a, b) => Number(b.due) - Number(a.due) || by[sort](a, b));
}

export function presentBacklog(
  state: AppState,
  today: string,
  options: {
    section?: BacklogSection;
    group?: GroupFilter;
    membership?: Membership;
    taskId?: string; // narrows "tasked" to one task
    category?: string | null;
    search?: string;
    statuses?: ItemStatus[]; // none shows every status
    onDashboard?: boolean;
    sort?: Sort;
  } = {},
) {
  const wanted = options.search?.trim().toLowerCase() ?? "";
  const group = options.group ?? "all";
  const section = options.section ?? "steps";
  const statuses = options.statuses ?? NOT_DONE;
  const membership = section === "steps" ? (options.membership ?? "all") : "all";
  const inPool = (list: BacklogRow[]) => list.filter((r) => group === "all" || r.group === group);
  const inGroup = inPool(rows(state, section, today, options.onDashboard));
  const listed = withStatus(inGroup, statuses).filter(
    (r) => membership === "all" || (membership === "free" ? !r.assigned : r.assigned && (!options.taskId || r.taskId === options.taskId)),
  );
  const names = [...new Set(listed.map((r) => r.category))].sort();
  const shown = listed.filter((r) => (!options.category || r.category === options.category) && r.text.toLowerCase().includes(wanted));
  // Choices follow only closed or not, so that ticking one status does not drop the chosen task from the list.
  const showsClosed = statuses.length === 0 || statuses.some(isClosed);
  const showsOpen = statuses.length === 0 || statuses.some((s) => !isClosed(s));
  const titles = new Map(
    inGroup.filter((r) => r.assigned && (isClosed(r.status) ? showsClosed : showsOpen)).map((r) => [r.taskId, r.taskTitle!]),
  );
  const position = new Map(state.tasks.map((t, i) => [t.id, i]));

  return {
    totals: {
      tasks: withStatus(inPool(rows(state, "tasks", today)), NOT_DONE).length,
      steps: withStatus(inPool(rows(state, "steps", today)), NOT_DONE).length,
    },
    tasks: [...titles].map(([id, title]) => ({ id, title })).sort((a, b) => a.title.localeCompare(b.title)),
    categories: names.map((name) => ({ name, count: listed.filter((r) => r.category === name).length })),
    groups: names
      .map((category) => ({
        category,
        group: categoryGroup(category, state.extraCategories),
        rows: sorted(
          shown.filter((r) => r.category === category),
          options.sort ?? "recent",
          position,
        ),
      }))
      .filter((group) => group.rows.length > 0),
  };
}
