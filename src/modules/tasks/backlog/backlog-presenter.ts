import { isDue } from "@/modules/tasks/domain/schedule";
import { taskStatus, type Task } from "@/modules/tasks/domain/task";
import type { AppState } from "@/modules/state/app-state";
import { formatDay } from "@/shared/calendar/calendar-day";

function row(task: Task, today: string) {
  return {
    id: task.id,
    title: task.title,
    category: task.category,
    section: task.section ?? null,
    steps: task.steps.length,
    stepsDone: task.steps.filter((s) => s.state === "done").length,
    due: isDue(task, today),
    when: task.scheduledFor && !task.doneOn ? (isDue(task, today) ? "Due" : `Due ${formatDay(task.scheduledFor)}`) : null,
    repeats: task.repeat !== null,
    doneOn: task.doneOn ? formatDay(task.doneOn) : null,
  };
}

export type BacklogRow = ReturnType<typeof row>;

export function presentBacklog(state: AppState, today: string, options: { category?: string | null; search?: string; done?: boolean }) {
  const wanted = options.search?.trim().toLowerCase() ?? "";
  const listed = state.tasks.filter((t) => taskStatus(t) === (options.done ? "done" : "backlog"));
  const names = [...new Set(listed.map((t) => t.category))].sort();
  const shown = listed.filter(
    (t) =>
      (!options.category || t.category === options.category) &&
      [t.title, t.details, t.section ?? "", ...t.steps.map((s) => s.title)].join(" ").toLowerCase().includes(wanted),
  );

  return {
    categories: names.map((name) => ({ name, count: listed.filter((t) => t.category === name).length })),
    groups: names
      .map((category) => ({
        category,
        tasks: shown
          .filter((t) => t.category === category)
          .map((t) => row(t, today))
          .sort((a, b) => Number(b.due) - Number(a.due)),
      }))
      .filter((group) => group.tasks.length > 0),
  };
}
