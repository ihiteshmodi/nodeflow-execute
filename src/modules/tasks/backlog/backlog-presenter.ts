import { isDue } from "@/modules/tasks/domain/schedule";
import { isLoose } from "@/modules/tasks/domain/loose-step";
import type { Step, Task } from "@/modules/tasks/domain/task";
import type { AppState } from "@/modules/state/app-state";
import { formatDay, localDate } from "@/shared/calendar/calendar-day";

export type BacklogSection = "steps" | "tasks";

// One line of either section. `stepId` is set for a step that is part of a task.
function entryRow(task: Task, today: string) {
  return {
    key: task.id,
    taskId: task.id,
    stepId: null as string | null,
    title: task.title,
    category: task.category,
    taskTitle: null as string | null,
    steps: task.steps.length,
    stepsDone: task.steps.filter((s) => s.state === "done").length,
    picked: task.pickedOn !== null && !task.doneOn,
    due: isDue(task, today),
    when: task.scheduledFor && !task.doneOn ? (isDue(task, today) ? "Due" : `Due ${formatDay(task.scheduledFor)}`) : null,
    repeats: task.repeat !== null,
    doneOn: task.doneOn ? formatDay(task.doneOn) : null,
    text: [task.title, task.details, task.section ?? "", ...task.steps.map((s) => s.title)].join(" "),
  };
}

export type BacklogRow = ReturnType<typeof entryRow>;

function stepRow(task: Task, step: Step): BacklogRow {
  return {
    key: `${task.id}:${step.id}`,
    taskId: task.id,
    stepId: step.id,
    title: step.title,
    category: step.category ?? task.category,
    taskTitle: task.title,
    steps: 0,
    stepsDone: 0,
    picked: task.pickedOn !== null && !task.doneOn,
    due: false,
    when: null,
    repeats: false,
    doneOn: step.doneAt ? formatDay(localDate(new Date(step.doneAt))) : null,
    text: [step.title, step.details, task.title, task.section ?? ""].join(" "),
  };
}

// Every step, loose or not; or only the tasks built from them.
function rows(tasks: Task[], section: BacklogSection, done: boolean, today: string): BacklogRow[] {
  return tasks.flatMap((task) => {
    const finished = task.doneOn !== null;
    if (section === "tasks") return !isLoose(task) && finished === done ? [entryRow(task, today)] : [];
    if (isLoose(task)) return finished === done ? [entryRow(task, today)] : [];
    return task.steps.filter((s) => (s.state === "done") === done).map((s) => stepRow(task, s));
  });
}

export function presentBacklog(
  state: AppState,
  today: string,
  options: { section?: BacklogSection; category?: string | null; search?: string; done?: boolean },
) {
  const wanted = options.search?.trim().toLowerCase() ?? "";
  const listed = rows(state.tasks, options.section ?? "steps", options.done ?? false, today);
  const names = [...new Set(listed.map((r) => r.category))].sort();
  const shown = listed.filter((r) => (!options.category || r.category === options.category) && r.text.toLowerCase().includes(wanted));

  return {
    categories: names.map((name) => ({ name, count: listed.filter((r) => r.category === name).length })),
    groups: names
      .map((category) => ({
        category,
        rows: shown.filter((r) => r.category === category).sort((a, b) => Number(b.due) - Number(a.due)),
      }))
      .filter((group) => group.rows.length > 0),
  };
}
