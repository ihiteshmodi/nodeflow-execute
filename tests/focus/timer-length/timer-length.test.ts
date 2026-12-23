import { describe, expect, it } from "vitest";
import { setLength } from "@/modules/pomodoro/timer/length";
import { presentPomodoro } from "@/modules/pomodoro/timer/pomodoro-presenter";
import { freeTarget } from "@/modules/pomodoro/timer/targets";
import { createPomodoroTimer } from "@/modules/pomodoro/timer/timer-controller";
import { withEdits } from "@/modules/settings/settings-edits";
import { createAppStore } from "@/shared/client/app-store";
import { createFakeGateway } from "@/shared/client/fake-app-gateway";

async function setup() {
  const gateway = createFakeGateway();
  const app = createAppStore(gateway);
  let now = Date.parse("2026-12-22T09:00:00.000Z");
  const timer = createPomodoroTimer({
    now: () => now,
    logSession: gateway.logSession,
    chime: () => {},
    storage: { load: () => null, save: () => {}, loadUnsaved: () => [], saveUnsaved: () => {} },
    durations: () => app.store.get().state.settings.durations,
    resolveTarget: (chosen) => chosen,
  });
  app.store.subscribe(() => timer.refreshDurations());
  await app.load();
  timer.attach(freeTarget("Write", "")!);

  const settings = () => app.store.get().state.settings;
  const view = () => presentPomodoro(timer.store.get().timer, now, timer.store.get().timer.target);
  return {
    timer,
    settings,
    view,
    set: (minutes: number) => app.dispatch(setLength(settings(), view().lengthOf!, minutes)),
    async runFor(minutes: number) {
      timer.start();
      now += minutes * 60_000;
      await timer.tick();
    },
  };
}

describe("change the timer length", () => {
  it("shows the new work length at once and keeps it for the sessions after", async () => {
    const app = await setup();

    await app.set(45);

    expect(app.view().clock).toBe("45:00");
    expect(app.settings().durations.focus).toBe(45);
    await app.runFor(45);
    await app.timer.skip();
    expect(app.view().clock).toBe("45:00");
  });

  it("changes the break while a break is on the clock, leaving work alone", async () => {
    const app = await setup();
    await app.runFor(25);

    await app.set(10);

    expect(app.view().clock).toBe("10:00");
    expect(app.settings().durations).toMatchObject({ focus: 25, break: 10 });
  });

  it("cannot be changed while a session is running or paused", async () => {
    const app = await setup();

    app.timer.start();
    expect(app.view().lengthOf).toBeNull();

    app.timer.pause();
    expect(app.view().lengthOf).toBeNull();
  });

  it.each([0, 91])("refuses %i minutes", async (minutes) => {
    const app = await setup();

    expect(await app.set(minutes)).toBe(false);
    expect(app.view().clock).toBe("25:00");
  });

  it("keeps a length set from the top bar when Settings is saved with another change", async () => {
    const app = await setup();
    const typedInSettings = { durations: { break: 7 } };

    await app.set(45);

    expect(withEdits(app.settings(), typedInSettings).durations).toEqual({ focus: 45, break: 7, quick: 2 });
  });
});
