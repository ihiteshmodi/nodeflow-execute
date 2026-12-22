import { clearedToday, dueNow, isStale, scheduledLater, type QuickTask } from "@/modules/execution/quick-tasks/quick-tasks";
import type { Recurrence } from "@/modules/execution/recurrence/recurrence";
import type { AppState } from "@/modules/state/app-state";
import { formatDay } from "@/shared/calendar/calendar-day";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function repeatLabel(rule: Recurrence | null | undefined): string | null {
  if (!rule) return null;
  switch (rule.kind) {
    case "once":
      return null;
    case "every_day":
      return "Every day";
    case "every_other_day":
      return "Every other day";
    case "monthly":
      return `Monthly on day ${rule.dayOfMonth}`;
    case "weekdays": {
      const days = [...rule.days].sort().join();
      if (days === "1,2,3,4,5") return "Weekdays";
      if (days === "0,6") return "Weekends";
      return rule.days.map((d) => DAY_NAMES[d]).join(", ");
    }
  }
}

export function presentQuickTray(state: AppState, today: string) {
  const base = (task: QuickTask) => ({ id: task.id, title: task.title, repeat: repeatLabel(task.repeat) });
  return {
    due: dueNow(state.quickTasks, today).map((task) => ({
      ...base(task),
      tag: task.scheduledFor === today && task.lastTouchedOn < today ? "Scheduled for today" : null,
      stale: isStale(task, today),
    })),
    upcoming: scheduledLater(state.quickTasks, today)
      .sort((a, b) => a.scheduledFor!.localeCompare(b.scheduledFor!))
      .map((task) => ({ ...base(task), date: formatDay(task.scheduledFor!) })),
    cleared: clearedToday(state.quickTasks, today),
  };
}
