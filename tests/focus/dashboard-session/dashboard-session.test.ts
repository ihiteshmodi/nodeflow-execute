import { describe, expect, it } from "vitest";
import { DASHBOARD_TARGET, doneNotes } from "@/modules/pomodoro/timer/dashboard-session";
import { presentPomodoro } from "@/modules/pomodoro/timer/pomodoro-presenter";
import { resolveTarget } from "@/modules/pomodoro/timer/targets";
import { createPomodoroTimer } from "@/modules/pomodoro/timer/timer-controller";
import { applyAction, type Action } from "@/modules/state/actions";
import { emptyState, type AppState } from "@/modules/state/app-state";
import { createFakeGateway } from "@/shared/client/fake-app-gateway";

const TODAY = "2026-12-25";
const clock = (time: string) => Date.parse(`${TODAY}T${time}:00`);

function setup() {
  const gateway = createFakeGateway();
  let now = clock("15:00");
  let state: AppState = emptyState();
  let loaded = true;
  let ids = 0;
  const act = (action: Action) => {
    state = applyAction(state, action, { today: TODAY, now: new Date(now).toISOString(), newId: () => `id-${++ids}` });
  };
  const task = (title: string) => state.tasks.find((t) => t.title === title)!;
  const timer = createPomodoroTimer({
    now: () => now,
    logSession: gateway.logSession,
    chime: () => {},
    storage: { load: () => null, save: () => {}, loadUnsaved: () => [], saveUnsaved: () => {} },
    durations: () => ({ focus: 90, break: 5, quick: 2 }),
    resolveTarget: (chosen) => resolveTarget(state, TODAY, chosen),
    doneNotes: (from, to) => (loaded ? doneNotes(state.tasks, from, to) : null),
  });

  // Puts a task on the dashboard; with no steps it is a quick win.
  function onDashboard(title: string, steps: string[] = []) {
    act({ type: "tasks.import", tasks: [{ title, category: "Home", details: "", links: [], source: title, steps: steps.map((s) => ({ title: s, details: "", links: [] })) }] });
    act({ type: "task.pickUp", taskId: task(title).id });
  }
  const ids_ = (title: string, step = title) => ({ taskId: task(title).id, stepId: task(title).steps.find((s) => s.title === step)!.id });

  return {
    gateway,
    timer,
    act,
    task,
    routines: () => state.routines,
    onDashboard,
    at: (time: string) => void (now = clock(time)),
    tick: (title: string, step?: string) => act({ type: "tasks.setStatus", ...ids_(title, step), status: "done" }),
    untick: (title: string, step?: string) => act({ type: "tasks.setStatus", ...ids_(title, step), status: "open" }),
    setLoaded: (value: boolean) => void (loaded = value),
    view: () => presentPomodoro(timer.store.get().timer, now, resolveTarget(state, TODAY, timer.store.get().timer.target)),
    startDashboard(time: string) {
      now = clock(time);
      timer.attach(DASHBOARD_TARGET);
      timer.start();
    },
    async end(time: string) {
      now = clock(time);
      await timer.tick();
    },
  };
}

describe("a focus session for the whole dashboard", () => {
  it("can clear what the timer is working on", () => {
    const app = setup();
    app.timer.attach({ key: "r:anki", itemType: "routine_chain", label: "Anki" });

    app.timer.attach(DASHBOARD_TARGET);

    expect(app.view()).toEqual(expect.objectContaining({ subtitle: "Working on: Dashboard", canStart: true }));
  });

  it("stays on the dashboard after a session, even with a starred task", async () => {
    const app = setup();
    app.onDashboard("Ship it", ["Write"]);
    app.act({ type: "task.star", taskId: app.task("Ship it").id, starred: true });
    app.startDashboard("15:30");

    await app.end("17:00");
    await app.timer.skip();

    expect(app.view().subtitle).toBe("Working on: Dashboard");
  });

  it("logs ticked steps and quick wins with their times", async () => {
    const app = setup();
    app.onDashboard("Site", ["Fix login", "Deploy"]);
    app.onDashboard("Buy milk");
    app.startDashboard("15:30");
    app.at("15:52");
    app.tick("Site", "Fix login");
    app.at("16:20");
    app.tick("Buy milk");

    await app.end("17:00");

    expect(app.gateway.sessions).toEqual([
      expect.objectContaining({ label: "Dashboard", category: "Dashboard", completed: true, notes: "done: 15:52 Fix login; 16:20 Buy milk" }),
    ]);
  });

  it("keeps the ticks of a repeating task, which starts over once finished", async () => {
    const app = setup();
    app.onDashboard("Water plants");
    app.act({ type: "task.schedule", taskId: app.task("Water plants").id, scheduledFor: null, repeat: { kind: "every_day" } });
    app.startDashboard("15:30");
    app.at("15:40");
    app.tick("Water plants");

    await app.end("17:00");

    expect(app.gateway.sessions[0].notes).toBe("done: 15:40 Water plants");
  });

  it("lists a ticked task that has no steps", async () => {
    const app = setup();
    app.onDashboard("Plan trip");
    app.act({ type: "task.putBack", taskId: app.task("Plan trip").id });
    app.act({ type: "task.fromStep", taskId: app.task("Plan trip").id });
    app.act({ type: "task.pickUp", taskId: app.task("Plan trip").id });
    app.startDashboard("15:30");
    app.at("15:45");
    app.act({ type: "task.finish", taskId: app.task("Plan trip").id });

    await app.end("17:00");

    expect(app.gateway.sessions[0].notes).toBe("done: 15:45 Plan trip");
  });

  it("lists only ticks made during the session and still standing", async () => {
    const app = setup();
    app.onDashboard("Site", ["Old step", "Draft"]);
    app.at("15:10");
    app.tick("Site", "Old step");
    app.startDashboard("15:30");
    app.at("15:40");
    app.tick("Site", "Draft");
    app.untick("Site", "Draft");

    await app.end("17:00");

    expect(app.gateway.sessions[0].notes).toBeUndefined();
  });

  it("leaves routine ticks out", async () => {
    const app = setup();
    app.onDashboard("Site", ["Fix login", "Deploy"]);
    app.act({ type: "routine.create", title: "Morning", kind: "chain", cadence: { kind: "every_day" }, steps: [{ title: "Anki", dependsOn: [] }] });
    app.startDashboard("15:30");
    app.at("15:40");
    app.tick("Site", "Fix login");
    const routine = app.routines()[0];
    app.act({ type: "routine.checkNode", routineId: routine.id, nodeId: routine.kind === "chain" ? routine.nodes[0].id : "" });

    await app.end("17:00");

    expect(app.gateway.sessions[0].notes).toBe("done: 15:40 Fix login");
  });

  it("lists what was ticked when the session is ended early", async () => {
    const app = setup();
    app.onDashboard("Site", ["Fix login", "Deploy"]);
    app.startDashboard("15:30");
    app.at("15:52");
    app.tick("Site", "Fix login");
    app.at("16:00");

    await app.timer.reset();

    expect(app.gateway.sessions[0]).toEqual(expect.objectContaining({ completed: false, notes: "done: 15:52 Fix login" }));
  });

  it("waits for the tasks to load before logging a session that ran out", async () => {
    const app = setup();
    app.onDashboard("Buy milk");
    app.startDashboard("15:30");
    app.at("15:52");
    app.tick("Buy milk");
    app.setLoaded(false);
    await app.end("17:00");
    expect(app.gateway.sessions).toEqual([]);

    app.setLoaded(true);
    await app.end("17:00");

    expect(app.gateway.sessions[0].notes).toBe("done: 15:52 Buy milk");
  });
});
