import type { LoggedSession } from "@/modules/pomodoro/log-session/pomodoro-log-line";
import { pipelineStatus } from "@/modules/execution/tracking/pipeline-status";
import type { AppState } from "@/modules/state/app-state";
import { addDays, formatDay, weekdayOf } from "@/shared/calendar/calendar-day";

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

function delayReport(state: AppState) {
  const rank = (value: (p: AppState["pipelines"][number]) => number) =>
    state.pipelines
      .map((p) => ({ title: p.title, days: value(p) }))
      .filter((p) => p.days > 0)
      .sort((a, b) => b.days - a.days)
      .slice(0, TOP);
  const finished = state.pipelines.filter((p) => pipelineStatus(p) === "done");

  return {
    mostDelayed: rank((p) => p.totalDelays ?? p.delayCount),
    streaks: rank((p) => p.longestStreak ?? p.delayCount),
    averageBeforeDone: finished.length
      ? Math.round((finished.reduce((sum, p) => sum + (p.totalDelays ?? 0), 0) / finished.length) * 10) / 10
      : null,
  };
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

function agentReport(state: AppState) {
  const waits = state.pipelines
    .flatMap((p) => p.nodes)
    .flatMap((n) => (n.state === "done" && n.initiatedAt && n.doneAt ? [Date.parse(n.doneAt) - Date.parse(n.initiatedAt)] : []));
  return {
    verified: waits.length,
    average: waits.length ? duration(waits.reduce((a, b) => a + b, 0) / waits.length) : null,
  };
}

export function presentAnalytics(state: AppState, sessions: LoggedSession[], today: string, routineDay = today) {
  return {
    delays: delayReport(state),
    focus: focusReport(sessions, today),
    agent: agentReport(state),
    routines: state.routines
      .filter((r) => r.cadence.kind === "every_day")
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
