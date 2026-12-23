import { describe, expect, it } from "vitest";
import { presentPomodoro } from "@/modules/pomodoro/timer/pomodoro-presenter";
import { freeTarget } from "@/modules/pomodoro/timer/targets";
import { createPomodoroTimer } from "@/modules/pomodoro/timer/timer-controller";
import { createFakeGateway } from "@/shared/client/fake-app-gateway";

const MINUTE = 60_000;

function setup() {
  const gateway = createFakeGateway();
  let now = Date.parse("2026-12-22T09:00:00.000Z");
  const timer = createPomodoroTimer({
    now: () => now,
    logSession: gateway.logSession,
    chime: () => {},
    storage: { load: () => null, save: () => {}, loadUnsaved: () => [], saveUnsaved: () => {} },
    durations: () => ({ focus: 30, break: 5, quick: 2 }),
    resolveTarget: (chosen) => chosen,
  });
  timer.attach(freeTarget("Pay water bill", "")!);

  return {
    gateway,
    timer,
    view: () => presentPomodoro(timer.store.get().timer, now, timer.store.get().timer.target),
    async pass(minutes: number) {
      now += minutes * MINUTE;
      await timer.tick();
    },
  };
}

describe("finish a Pomodoro early", () => {
  it("logs the time spent as completed and moves to the break", async () => {
    const app = setup();
    app.timer.start();
    await app.pass(20);

    await app.timer.finish();

    expect(app.gateway.sessions).toEqual([
      expect.objectContaining({ label: "Pay water bill", completed: true, plannedMinutes: 30, elapsedSeconds: 1200 }),
    ]);
    expect(app.view()).toMatchObject({ mode: "break", clock: "05:00", started: false });
  });

  it("counts only the time a paused session ran", async () => {
    const app = setup();
    app.timer.start();
    await app.pass(10);
    app.timer.pause();
    await app.pass(60);
    expect(app.view().canFinish).toBe(true);

    await app.timer.finish();

    expect(app.gateway.sessions).toEqual([expect.objectContaining({ completed: true, elapsedSeconds: 600 })]);
  });

  it("finishes the quick timer and goes back to the work length", async () => {
    const app = setup();
    app.timer.startQuick();
    await app.pass(1);

    await app.timer.finish();

    expect(app.gateway.sessions).toEqual([expect.objectContaining({ label: "Quick task", completed: true, elapsedSeconds: 60 })]);
    expect(app.view()).toMatchObject({ mode: "focus", clock: "30:00" });
  });

  it.each<[string, number, string]>([
    ["no session is started", 0, "focus"],
    ["a break is running", 30, "break"],
  ])("has nothing to finish when %s", async (_when, worked, mode) => {
    const app = setup();
    if (worked) {
      app.timer.start();
      await app.pass(worked);
      app.timer.start();
      await app.pass(1);
    }
    const logged = app.gateway.sessions.length;

    expect(app.view().canFinish).toBe(false);
    await app.timer.finish();

    expect(app.view().mode).toBe(mode);
    expect(app.gateway.sessions).toHaveLength(logged);
  });
});
