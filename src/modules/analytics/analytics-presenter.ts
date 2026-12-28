import type { LoggedSession } from "@/modules/pomodoro/log-session/pomodoro-log-line";
import { daysUntouched } from "@/modules/tasks/domain/schedule";
import { isLoose } from "@/modules/tasks/domain/loose-step";
import type { AppState } from "@/modules/state/app-state";
import { addDays, formatDay, localDate, weekdayOf } from "@/shared/calendar/calendar-day";

const TOP = 5;
const DAYS_SHOWN = 14;
const WEEKS_SHOWN = 8;
const HEATMAP_DAYS = 30;

const totals = (sessions: LoggedSession[]) => ({
  sessions: sessions.length,
  minutes: Math.round(sessions.reduce((sum, s) => sum + s.elapsedSeconds, 0) / 60),
});

function groupBy(sessions: LoggedSession[], key: (s: LoggedSession) => string) {
  const groups = new Map<string, LoggedSession[]>();
  for (const session of sessions) groups.set(key(session), [...(groups.get(key(session)) ?? []), session]);
  return [...groups]
    .map(([name, members]) => ({ name, members, ...totals(members) }))
    .sort((a, b) => b.minutes - a.minutes);
}

const monday = (day: string) => addDays(day, -((weekdayOf(day) + 6) % 7));

function duration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  return `${Math.floor(minutes / (24 * 60))}d ${Math.floor((minutes % (24 * 60)) / 60)}h`;
}

function untouchedReport(state: AppState, today: string) {
  return state.tasks
    .map((t) => ({ title: t.title, days: daysUntouched(t, today) }))
    .filter((t) => t.days > 0)
    .sort((a, b) => b.days - a.days)
    .slice(0, TOP);
}

function focusReport(all: LoggedSession[], today: string) {
  // The companion app logs breaks in the same file.
  const sessions = all.filter((s) => s.category !== "Break");
  const thisWeek = monday(today);

  return {
    days: Array.from({ length: DAYS_SHOWN }, (_, i) => {
      const day = addDays(today, i - DAYS_SHOWN + 1);
      return { label: formatDay(day), ...totals(sessions.filter((s) => s.date === day)) };
    }),
    weeks: Array.from({ length: WEEKS_SHOWN }, (_, i) => {
      const start = addDays(thisWeek, 7 * (i - WEEKS_SHOWN + 1));
      return { label: `Week of ${formatDay(start)}`, ...totals(sessions.filter((s) => monday(s.date) === start)) };
    }),
    groups: groupBy(sessions, (s) => s.category).map(({ name, members, sessions: count, minutes }) => ({
      name,
      sessions: count,
      minutes,
      steps: groupBy(members, (s) => s.label).map((g) => ({ name: g.name, sessions: g.sessions, minutes: g.minutes })),
    })),
  };
}

function waitingReport(state: AppState) {
  const waits = state.tasks
    .flatMap((t) => t.steps)
    .flatMap((s) => (s.state === "done" && s.waitingSince && s.doneAt ? [Date.parse(s.doneAt) - Date.parse(s.waitingSince)] : []));
  return {
    finished: waits.length,
    average: waits.length ? duration(waits.reduce((a, b) => a + b, 0) / waits.length) : null,
  };
}

function finishedReport(state: AppState, today: string) {
  const steps: string[] = [];
  const tasks: string[] = [];
  for (const task of state.tasks) {
    // A repeating entry is open again, so the last time it was cleared counts. What was given up is not finished work.
    const finishedOn = task.wontDo ? undefined : (task.doneOn ?? task.clearedOn);
    if (isLoose(task)) {
      if (finishedOn) steps.push(finishedOn);
      continue;
    }
    if (finishedOn) tasks.push(finishedOn);
    // A card is a whole task, whose own steps are counted.
    steps.push(...task.steps.flatMap((s) => (s.state === "done" && s.doneAt && !s.subtaskId ? [localDate(new Date(s.doneAt))] : [])));
  }

  const count = (label: string, inPeriod: (day: string) => boolean) => ({
    label,
    steps: steps.filter(inPeriod).length,
    tasks: tasks.filter(inPeriod).length,
  });
  return {
    days: Array.from({ length: DAYS_SHOWN }, (_, i) => {
      const day = addDays(today, i - DAYS_SHOWN + 1);
      return count(formatDay(day), (d) => d === day);
    }),
    weeks: Array.from({ length: WEEKS_SHOWN }, (_, i) => {
      const start = addDays(monday(today), 7 * (i - WEEKS_SHOWN + 1));
      return count(`Week of ${formatDay(start)}`, (d) => monday(d) === start);
    }),
  };
}

export function presentAnalytics(state: AppState, sessions: LoggedSession[], today: string, routineDay = today) {
  return {
    finished: finishedReport(state, today),
    untouched: untouchedReport(state, today),
    focus: focusReport(sessions, today),
    waiting: waitingReport(state),
    routines: state.routines
      .filter((r) => r.cadence.kind === "every_day" && !r.optional)
      .map((routine) => ({
        id: routine.id,
        title: routine.title,
        days: Array.from({ length: HEATMAP_DAYS }, (_, i) => {
          const day = addDays(routineDay, i - HEATMAP_DAYS + 1);
          const existed = !routine.createdOn || day >= routine.createdOn;
          return { day, label: formatDay(day), done: existed ? (routine.history?.[day] ?? 0) : null };
        }),
      })),
  };
}
