import type { ItemType } from "@/modules/pomodoro/log-session/log-pomodoro-session";

export type TimerMode = "focus" | "break" | "quick";

export interface PomodoroTarget {
  key: string;
  itemType: ItemType;
  label: string;
  pipelineName?: string;
  category?: string; // for work that is not in the app
  stepId?: string;
}

export interface Durations {
  focus: number; // minutes
  break: number;
  quick: number;
}

// Time is derived from timestamps, so a slow or backgrounded tab cannot make the countdown drift.
export interface TimerState {
  mode: TimerMode;
  plannedMinutes: number;
  accumulatedMs: number;
  runningSince: number | null;
  startedAt: number | null;
  target: PomodoroTarget | null; // what the user attached; null falls back to the Primary Frog
}

export function idleTimer(mode: TimerMode, durations: Durations, target: PomodoroTarget | null): TimerState {
  return { mode, plannedMinutes: durations[mode], accumulatedMs: 0, runningSince: null, startedAt: null, target };
}

export function elapsedMs(timer: TimerState, now: number): number {
  const running = timer.runningSince === null ? 0 : now - timer.runningSince;
  return Math.min(timer.accumulatedMs + running, timer.plannedMinutes * 60_000);
}

export function remainingSeconds(timer: TimerState, now: number): number {
  return Math.ceil((timer.plannedMinutes * 60_000 - elapsedMs(timer, now)) / 1000);
}

export function resumeTimer(timer: TimerState, now: number): TimerState {
  if (timer.runningSince !== null) return timer;
  return { ...timer, runningSince: now, startedAt: timer.startedAt ?? now };
}

export function pauseTimer(timer: TimerState, now: number): TimerState {
  if (timer.runningSince === null) return timer;
  return { ...timer, accumulatedMs: elapsedMs(timer, now), runningSince: null };
}
