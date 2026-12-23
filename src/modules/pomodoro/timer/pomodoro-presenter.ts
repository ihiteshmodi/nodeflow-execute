import { remainingSeconds, type PomodoroTarget, type TimerState } from "./timer";

export function formatClock(seconds: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

// `fallback` is the step a fresh focus session would use.
export function presentPomodoro(timer: TimerState, now: number, fallback: PomodoroTarget | null) {
  const started = timer.startedAt !== null;
  const target = started ? timer.target : fallback;
  let subtitle: string;
  if (timer.mode === "break") subtitle = "Break";
  else if (timer.mode === "quick") subtitle = "Quick task";
  else subtitle = target ? `Working on: ${target.label}` : "Pick a step or type a name";

  return {
    clock: formatClock(remainingSeconds(timer, now)),
    mode: timer.mode,
    running: timer.runningSince !== null,
    started,
    subtitle,
    canStart: timer.mode !== "focus" || target !== null,
    canQuick: !started,
    canFinish: started && timer.mode !== "break",
    lengthOf: !started && timer.mode !== "quick" ? timer.mode : null, // which length the clock shows and may change
  };
}
