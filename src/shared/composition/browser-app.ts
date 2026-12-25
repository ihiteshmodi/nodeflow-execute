import { createChime } from "@/modules/pomodoro/timer/chime";
import { doneNotes } from "@/modules/pomodoro/timer/dashboard-session";
import { resolveTarget } from "@/modules/pomodoro/timer/targets";
import type { TimerState } from "@/modules/pomodoro/timer/timer";
import { createPomodoroTimer, type TimerStorage } from "@/modules/pomodoro/timer/timer-controller";
import { createHttpGateway, type SessionLog } from "@/shared/client/app-gateway";
import { createAppStore } from "@/shared/client/app-store";
import { createObservable } from "@/shared/client/observable";
import { createUiStore } from "@/shared/client/ui-store";
import { routineDate } from "@/shared/calendar/calendar-day";

const TIMER_KEY = "nodeflow.timer";
const UNSAVED_KEY = "nodeflow.unsavedSessions";
const REFRESH_MS = 4_000; // outside changes show within 5 seconds

function readStored<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function localTimerStorage(): TimerStorage {
  return {
    load: () => readStored<TimerState>(TIMER_KEY),
    save: (timer) => window.localStorage.setItem(TIMER_KEY, JSON.stringify(timer)),
    loadUnsaved: () => readStored<SessionLog[]>(UNSAVED_KEY) ?? [],
    saveUnsaved: (sessions) => window.localStorage.setItem(UNSAVED_KEY, JSON.stringify(sessions)),
  };
}

// Composition root for the browser: the only place that touches fetch, the clock, storage and audio.
export function createBrowserApp() {
  const gateway = createHttpGateway();
  const app = createAppStore(gateway);
  const ui = createUiStore({
    load: (key) => readStored(`nodeflow.${key}`),
    save: (key, value) => window.localStorage.setItem(`nodeflow.${key}`, JSON.stringify(value)),
  });
  const chime = createChime();
  const clock = createObservable(0); // 0 until started, so nothing time-based renders on the server
  const routineDay = () => routineDate(new Date(), app.store.get().state.settings.resetHour);

  const timer = createPomodoroTimer({
    now: () => Date.now(),
    logSession: gateway.logSession,
    chime: chime.play,
    storage: localTimerStorage(),
    durations: () => app.store.get().state.settings.durations,
    resolveTarget: (chosen) => resolveTarget(app.store.get().state, routineDay(), chosen),
    doneNotes: (from, to) => (app.store.get().status === "ready" ? doneNotes(app.store.get().state.tasks, from, to) : null),
  });

  function start() {
    clock.set(Date.now());
    timer.restore();
    ui.restore();
    // Until the saved settings arrive the default lengths apply.
    const unsubscribe = app.store.subscribe(() => {
      if (app.store.get().status === "ready") timer.refreshDurations();
    });
    void app.load();
    const tick = window.setInterval(() => void timer.tick(), 250);
    const minute = window.setInterval(() => clock.set(Date.now()), 30_000);
    const outside = window.setInterval(() => {
      if (!document.hidden) void app.refresh();
    }, REFRESH_MS);
    const refresh = () => {
      clock.set(Date.now());
      timer.restore(); // another tab may have changed the timer
      void app.load();
    };
    window.addEventListener("focus", refresh);
    return () => {
      unsubscribe();
      window.clearInterval(tick);
      window.clearInterval(minute);
      window.clearInterval(outside);
      window.removeEventListener("focus", refresh);
    };
  }

  return { app, ui, timer, chime, clock, start, loadSessions: gateway.loadSessions };
}

export type BrowserApp = ReturnType<typeof createBrowserApp>;
