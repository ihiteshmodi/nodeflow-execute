import { createObservable } from "@/shared/client/observable";
import type { SessionLog } from "@/shared/client/app-gateway";
import { DASHBOARD_TARGET } from "./dashboard-session";
import {
  elapsedMs,
  idleTimer,
  pauseTimer,
  remainingSeconds,
  resumeTimer,
  type Durations,
  type PomodoroTarget,
  type TimerMode,
  type TimerState,
} from "./timer";

export interface TimerStorage {
  load(): TimerState | null;
  save(timer: TimerState): void;
  loadUnsaved(): SessionLog[];
  saveUnsaved(sessions: SessionLog[]): void;
}

export interface TimerDeps {
  now: () => number;
  logSession: (session: SessionLog) => Promise<void>;
  chime: () => void;
  storage: TimerStorage;
  durations: () => Durations;
  // The attached step if it can still be worked on, otherwise a starred task's next step.
  resolveTarget: (chosen: PomodoroTarget | null) => PomodoroTarget | null;
  // What was ticked between two moments, for a dashboard session; null while the tasks are not loaded.
  doneNotes?: (from: number, to: number) => string | null;
}

export interface TimerSnapshot {
  timer: TimerState;
  now: number;
  unsaved: SessionLog[]; // sessions the vault rejected, kept for retry
  logError: string | null;
  flashStepId: string | null;
}

const FLASH_MS = 10_000;

export function createPomodoroTimer(deps: TimerDeps) {
  const store = createObservable<TimerSnapshot>({
    timer: idleTimer("focus", deps.durations(), null),
    now: 0, // set on the first tick; reading the clock here would run during server prerender
    unsaved: [],
    logError: null,
    flashStepId: null,
  });
  let flashUntil = 0;

  const patch = (changes: Partial<TimerSnapshot>) => store.set({ ...store.get(), now: deps.now(), ...changes });

  function setTimer(timer: TimerState) {
    deps.storage.save(timer);
    patch({ timer });
  }

  const idle = (mode: TimerMode, target = store.get().timer.target) => setTimer(idleTimer(mode, deps.durations(), target));

  // Empty for any session but a dashboard one. The window closes when the time ran out, however late that is noticed.
  function notesOf(timer: TimerState): string | null {
    const { mode, target, startedAt, runningSince, plannedMinutes, accumulatedMs } = timer;
    if (mode !== "focus" || target?.key !== DASHBOARD_TARGET.key || startedAt === null || !deps.doneNotes) return "";
    const ranOut = runningSince === null ? Infinity : runningSince + plannedMinutes * 60_000 - accumulatedMs;
    return deps.doneNotes(startedAt, Math.min(deps.now(), ranOut));
  }

  // The session to write, or null when nothing loggable has happened (breaks are never logged).
  function sessionOf(timer: TimerState, completed: boolean): SessionLog | null {
    const elapsedSeconds = Math.floor(elapsedMs(timer, deps.now()) / 1000);
    if (timer.mode === "break" || timer.startedAt === null || elapsedSeconds === 0) return null;
    const base = {
      plannedMinutes: timer.plannedMinutes,
      elapsedSeconds,
      completed,
      startedAt: new Date(timer.startedAt).toISOString(),
    };
    if (timer.mode === "quick") return { itemType: "quick_task", label: "Quick task", ...base };

    const { target } = timer;
    if (!target) return { itemType: "quick_task", label: "Focus session", ...base };
    const { itemType, label, taskName, category } = target;
    const notes = notesOf(timer);
    return { itemType, label, ...(taskName ? { taskName } : {}), ...(category ? { category } : {}), ...(notes ? { notes } : {}), ...base };
  }

  // A rejected session is stored until a later attempt succeeds, so closing the page cannot lose it.
  async function write(session: SessionLog) {
    let failure: string | null = null;
    try {
      await deps.logSession(session);
    } catch (error) {
      failure = (error as Error).message;
    }
    const others = store.get().unsaved.filter((s) => s.startedAt !== session.startedAt);
    const unsaved = failure ? [...others, session] : others;
    deps.storage.saveUnsaved(unsaved);
    patch({ unsaved, logError: failure ?? (unsaved.length ? store.get().logError : null) });
  }

  // The timer is moved on before writing, so a session can never be logged twice.
  async function endSession(nextMode: TimerMode, completed: boolean, target?: PomodoroTarget | null) {
    const session = sessionOf(store.get().timer, completed);
    idle(nextMode, target);
    if (session) await write(session);
  }

  function start() {
    let { timer } = store.get();
    // A fresh session picks up the current step and duration; a paused one keeps both.
    if (timer.startedAt === null) {
      const target = timer.mode === "focus" ? deps.resolveTarget(timer.target) : timer.target;
      if (timer.mode === "focus" && !target) return;
      timer = idleTimer(timer.mode, deps.durations(), target);
    }
    setTimer(resumeTimer(timer, deps.now()));
    patch({ flashStepId: null });
  }

  return {
    store,
    start,
    pause: () => setTimer(pauseTimer(store.get().timer, deps.now())),
    startQuick() {
      if (store.get().timer.startedAt !== null) return;
      setTimer(resumeTimer(idleTimer("quick", deps.durations(), store.get().timer.target), deps.now()));
    },
    attach: (target: PomodoroTarget) => setTimer({ ...store.get().timer, target }),
    async kickOff(target: PomodoroTarget) {
      const { timer } = store.get();
      const sameWork = timer.mode === "focus" && timer.target?.key === target.key;
      const ending = sameWork ? Promise.resolve() : endSession("focus", false, target);
      start();
      await ending;
    },
    // Done before the time ran out: logged as completed, and on to what would have come next.
    async finish() {
      const { mode, startedAt } = store.get().timer;
      if (mode === "break" || startedAt === null) return;
      await endSession(mode === "focus" ? "break" : "focus", true);
    },
    reset: () => endSession(store.get().timer.mode === "quick" ? "focus" : store.get().timer.mode, false),
    skip: () => endSession(store.get().timer.mode === "focus" ? "break" : "focus", false),
    async tick() {
      const { timer, flashStepId } = store.get();
      if (flashStepId && deps.now() >= flashUntil) patch({ flashStepId: null });
      if (timer.runningSince === null) return;
      if (remainingSeconds(timer, deps.now()) > 0) return patch({});

      // Another tab may have paused, reset or already finished this session.
      const saved = deps.storage.load();
      if (saved && (saved.startedAt !== timer.startedAt || saved.runningSince !== timer.runningSince)) {
        return patch({ timer: saved });
      }
      // After a reload the time may be up before the ticks have arrived; try again on the next tick.
      if (notesOf(timer) === null) return patch({});

      deps.chime();
      if (timer.mode === "focus" && timer.target?.stepId) {
        flashUntil = deps.now() + FLASH_MS;
        patch({ flashStepId: timer.target.stepId });
      }
      await endSession(timer.mode === "focus" ? "break" : "focus", true);
    },
    async retryUnsaved() {
      for (const session of store.get().unsaved) await write(session);
    },
    restore() {
      const saved = deps.storage.load();
      patch({ timer: saved ?? store.get().timer, unsaved: deps.storage.loadUnsaved() });
    },
    // Durations can change after settings load; an untouched timer should show the new length.
    refreshDurations() {
      const { timer } = store.get();
      if (timer.startedAt === null) patch({ timer: idleTimer(timer.mode, deps.durations(), timer.target) });
    },
  };
}

export type PomodoroTimer = ReturnType<typeof createPomodoroTimer>;
