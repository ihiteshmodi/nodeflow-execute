import { createChime } from "@/modules/pomodoro/timer/chime";
import { resolveTarget } from "@/modules/pomodoro/timer/targets";
import type { TimerState } from "@/modules/pomodoro/timer/timer";
import { createPomodoroTimer, type TimerStorage } from "@/modules/pomodoro/timer/timer-controller";
import { createHttpGateway } from "@/shared/client/app-gateway";
import { createAppStore } from "@/shared/client/app-store";
import { createObservable } from "@/shared/client/observable";
import { createUiStore } from "@/shared/client/ui-store";
import { localDate } from "@/shared/calendar/calendar-day";

const TIMER_KEY = "nodeflow.timer";
const DURATIONS = { focus: 25, break: 5, quick: 2 };

function localTimerStorage(): TimerStorage {
  return {
    load() {
      try {
        const raw = window.localStorage.getItem(TIMER_KEY);
        return raw ? (JSON.parse(raw) as TimerState) : null;
      } catch {
        return null;
      }
    },
    save(timer) {
      window.localStorage.setItem(TIMER_KEY, JSON.stringify(timer));
    },
  };
}

// Composition root for the browser: the only place that touches fetch, the clock, storage and audio.
export function createBrowserApp() {
  const gateway = createHttpGateway();
  const app = createAppStore(gateway);
  const ui = createUiStore();
  const chime = createChime();
  const clock = createObservable(0); // 0 until started, so nothing time-based renders on the server
  const today = () => localDate(new Date());

  const timer = createPomodoroTimer({
    now: () => Date.now(),
    logSession: gateway.logSession,
    chime: chime.play,
    storage: localTimerStorage(),
    durations: () => DURATIONS,
    resolveTarget: (chosen) => resolveTarget(app.store.get().state, today(), chosen),
  });

  function start() {
    clock.set(Date.now());
    timer.restore();
    void app.load();
    const tick = window.setInterval(() => void timer.tick(), 250);
    const minute = window.setInterval(() => clock.set(Date.now()), 30_000);
    const refresh = () => {
      clock.set(Date.now());
      void app.load();
    };
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(minute);
      window.removeEventListener("focus", refresh);
    };
  }

  return { app, ui, timer, chime, clock, start };
}

export type BrowserApp = ReturnType<typeof createBrowserApp>;
