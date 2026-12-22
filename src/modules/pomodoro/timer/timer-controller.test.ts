import { describe, expect, it } from "vitest";
import { createFakeGateway } from "@/shared/client/fake-app-gateway";
import type { SessionLog } from "@/shared/client/app-gateway";
import type { PomodoroTarget, TimerState } from "./timer";
import { createPomodoroTimer } from "./timer-controller";

const MINUTE = 60_000;
const step: PomodoroTarget = {
  key: "p1:s1",
  itemType: "pipeline",
  label: "Frontend UI",
  pipelineName: "Build App",
  stepId: "s1",
};

function memoryStorage(initial: TimerState | null = null) {
  let saved = initial;
  let unsaved: SessionLog[] = [];
  return {
    load: () => saved,
    save: (timer: TimerState) => void (saved = timer),
    loadUnsaved: () => unsaved,
    saveUnsaved: (sessions: SessionLog[]) => void (unsaved = sessions),
  };
}

function setup(options: { defaultTarget?: PomodoroTarget | null; storage?: ReturnType<typeof memoryStorage> } = {}) {
  let clock = Date.parse("2026-12-22T09:00:00.000Z");
  const gateway = createFakeGateway();
  const chimes: number[] = [];
  const storage = options.storage ?? memoryStorage();
  const timer = createPomodoroTimer({
    now: () => clock,
    logSession: gateway.logSession,
    chime: () => chimes.push(clock),
    storage,
    durations: () => ({ focus: 25, break: 5, quick: 2 }),
    resolveTarget: (chosen) => chosen ?? (options.defaultTarget === undefined ? step : options.defaultTarget),
  });
  const pass = async (ms: number) => {
    clock += ms;
    await timer.tick();
  };
  return { timer, gateway, chimes, pass, storage, view: () => timer.store.get() };
}

describe("pomodoro timer", () => {
  it("logs a finished focus session once, chimes, flashes the step briefly and offers a break", async () => {
    const { timer, gateway, chimes, pass, view } = setup();
    timer.start();
    await pass(25 * MINUTE);
    expect(view().flashStepId).toBe("s1");
    await pass(MINUTE);
    expect(view().flashStepId).toBeNull();

    expect(gateway.sessions).toEqual([
      {
        itemType: "pipeline",
        label: "Frontend UI",
        pipelineName: "Build App",
        plannedMinutes: 25,
        elapsedSeconds: 1500,
        completed: true,
        startedAt: "2026-12-22T09:00:00.000Z",
      },
    ]);
    expect(chimes).toHaveLength(1);
    expect(view().timer).toMatchObject({ mode: "break", plannedMinutes: 5, startedAt: null });
  });

  it("drops an attached step that is no longer ready when a new session starts", async () => {
    let ready = [step, { ...step, key: "p1:s2", label: "Deploy", stepId: "s2" }];
    const gateway = createFakeGateway();
    let clock = 0;
    const timer = createPomodoroTimer({
      now: () => clock,
      logSession: gateway.logSession,
      chime: () => undefined,
      storage: memoryStorage(),
      durations: () => ({ focus: 25, break: 5, quick: 2 }),
      resolveTarget: (chosen) => ready.find((t) => t.key === chosen?.key) ?? ready[0] ?? null,
    });
    timer.attach(ready[0]);
    ready = ready.slice(1);
    timer.start();
    clock += MINUTE;
    await timer.reset();

    expect(gateway.sessions[0]).toMatchObject({ label: "Deploy" });
  });

  it("does not count paused time", async () => {
    const { timer, gateway, pass } = setup();
    timer.start();
    await pass(10 * MINUTE);
    timer.pause();
    await pass(60 * MINUTE);
    timer.start();
    await pass(14 * MINUTE);
    expect(gateway.sessions).toHaveLength(0);

    await pass(MINUTE);
    expect(gateway.sessions[0]).toMatchObject({ elapsedSeconds: 1500, completed: true });
  });

  it.each(["reset", "skip"] as const)("logs a started session as aborted on %s", async (intent) => {
    const { timer, gateway, pass } = setup();
    timer.start();
    await pass(90_000);
    await timer[intent]();

    expect(gateway.sessions[0]).toMatchObject({ elapsedSeconds: 90, completed: false });
  });

  it("logs nothing when an unstarted timer or a break is skipped", async () => {
    const { timer, gateway, pass, view } = setup();
    await timer.skip();
    expect(view().timer.mode).toBe("break");

    timer.start();
    await pass(MINUTE);
    await timer.skip();

    expect(view().timer.mode).toBe("focus");
    expect(gateway.sessions).toEqual([]);
  });

  it("will not start a focus session with nothing to work on", () => {
    const { timer, view } = setup({ defaultTarget: null });
    timer.start();
    expect(view().timer.runningSince).toBeNull();
  });

  it("runs the two minute quick timer without a step and files it as a quick task", async () => {
    const { timer, gateway, pass, view } = setup({ defaultTarget: null });
    timer.startQuick();
    await pass(2 * MINUTE);

    expect(gateway.sessions[0]).toMatchObject({ itemType: "quick_task", plannedMinutes: 2, completed: true });
    expect(view().timer.mode).toBe("focus");
  });

  it("kicking off another step closes the running session as aborted and starts the new one", async () => {
    const { timer, gateway, pass, view } = setup();
    timer.start();
    await pass(MINUTE);
    await timer.kickOff({ ...step, key: "p2:s9", label: "Deploy", stepId: "s9" });

    expect(gateway.sessions[0]).toMatchObject({ label: "Frontend UI", completed: false });
    expect(view().timer).toMatchObject({ target: { label: "Deploy" }, accumulatedMs: 0 });
    expect(view().timer.runningSince).not.toBeNull();
  });

  it("keeps a session that could not be written and saves it on retry", async () => {
    const { timer, gateway, pass, view } = setup();
    gateway.failLogging = true;
    timer.start();
    await pass(25 * MINUTE);
    expect(view().unsaved).toHaveLength(1);

    gateway.failLogging = false;
    await timer.retryUnsaved();

    expect(view().unsaved).toEqual([]);
    expect(gateway.sessions).toHaveLength(1);
  });

  it("writes a session once when two tabs are counting the same one down", async () => {
    const storage = memoryStorage();
    const first = setup({ storage });
    first.timer.start();
    const second = setup({ storage });
    second.timer.restore();

    await first.pass(25 * MINUTE);
    await second.pass(25 * MINUTE);

    expect([first.gateway.sessions.length, second.gateway.sessions.length]).toEqual([1, 0]);
    expect(second.view().timer.mode).toBe("break");
  });

  it("keeps a rejected session visible and stored while later ones save, until a retry succeeds", async () => {
    const storage = memoryStorage();
    const { timer, gateway, pass, view } = setup({ storage });
    gateway.failLogging = true;
    timer.startQuick();
    await pass(2 * MINUTE);
    gateway.failLogging = false;
    timer.startQuick();
    await pass(2 * MINUTE);

    expect(view().unsaved).toHaveLength(1);
    const reopened = setup({ storage });
    reopened.timer.restore();
    expect(reopened.view().unsaved).toHaveLength(1);

    await reopened.timer.retryUnsaved();

    expect(reopened.gateway.sessions).toHaveLength(1);
    expect(reopened.view().unsaved).toEqual([]);
    expect(storage.loadUnsaved()).toEqual([]);
  });

  it("finishes a session that ran out while the page was closed", async () => {
    const storage = memoryStorage();
    const before = setup({ storage });
    before.timer.start();

    const after = setup({ storage });
    after.timer.restore();
    await after.pass(30 * MINUTE);

    expect(after.gateway.sessions[0]).toMatchObject({ label: "Frontend UI", elapsedSeconds: 1500, completed: true });
  });
});
