import { describe, expect, it } from "vitest";
import { historyShortcut } from "@/modules/dashboard/top-bar/history-shortcut";
import { world } from "../../tasks/world";

type World = ReturnType<typeof world>;

const undo = (app: World) => app.act({ type: "undo" });
const redo = (app: World) => app.act({ type: "redo" });
const gate = () => {
  const app = world();
  app.given("Fix the gate", { steps: ["Video", "Buy latch"], ordered: true, strict: true, picked: true });
  return app;
};

describe("undo", () => {
  it("takes back a step marked done", () => {
    const app = gate();
    app.finishStep("Fix the gate", "Video");
    expect(app.state.undo.at(-1)?.label).toBe('Marked "Video" done');

    undo(app);

    expect(app.states("Fix the gate")).toEqual({ Video: "ready", "Buy latch": "locked" });
  });

  it("brings a finished task back to the dashboard with its star", () => {
    const app = world();
    app.given("Gate latch", { steps: ["Buy latch"], picked: true });
    app.act({ type: "task.star", taskId: app.task("Gate latch").id, starred: true });
    app.finishStep("Gate latch", "Buy latch");

    undo(app);

    expect(app.task("Gate latch")).toMatchObject({ doneOn: null, starred: true });
    expect(app.states("Gate latch")).toEqual({ "Buy latch": "ready" });
  });

  it("restores both tasks after a step was moved", () => {
    const app = world();
    app.given("Winter outfits", { steps: ["Outfits"], picked: true });
    app.given("Photo spots", { steps: ["Spots"], picked: true });
    const before = app.state.tasks;

    app.act({
      type: "step.take",
      taskId: app.task("Winter outfits").id,
      sourceId: app.task("Photo spots").id,
      sourceStepId: app.step("Photo spots", "Spots").id,
      after: [app.step("Winter outfits", "Outfits").id],
      before: [],
    });
    undo(app);

    expect(app.state.tasks).toEqual(before);
  });

  it("goes back one change at a time", () => {
    const app = gate();
    app.finishStep("Fix the gate", "Video");
    app.finishStep("Fix the gate", "Buy latch");

    undo(app);
    undo(app);

    expect(app.states("Fix the gate")).toEqual({ Video: "ready", "Buy latch": "locked" });
  });

  it("keeps only the last 50 changes", () => {
    const app = world();
    for (let i = 1; i <= 51; i++) app.act({ type: "task.add", title: `Item ${i}`, category: "Home" });

    for (let i = 0; i < 50; i++) undo(app);

    expect(() => undo(app)).toThrow(/Nothing to undo/);
    expect(app.state.tasks.map((t) => t.title)).toEqual(["Item 1"]);
  });

  it("redoes what was undone", () => {
    const app = gate();
    app.finishStep("Fix the gate", "Video");
    undo(app);

    redo(app);

    expect(app.states("Fix the gate")).toEqual({ Video: "done", "Buy latch": "ready" });
    undo(app);
    expect(app.states("Fix the gate")).toEqual({ Video: "ready", "Buy latch": "locked" });
  });

  it("drops what could be redone after a new change", () => {
    const app = gate();
    app.finishStep("Fix the gate", "Video");
    undo(app);

    app.finishStep("Fix the gate", "Buy latch");

    expect(() => redo(app)).toThrow(/Nothing to redo/);
  });

  it("offers nothing when nothing has been changed", () => {
    const app = world();

    expect([app.state.undo, app.state.redo]).toEqual([[], []]);
    expect(() => undo(app)).toThrow(/Nothing to undo/);
    expect(() => redo(app)).toThrow(/Nothing to redo/);
  });

  it.each([
    ["waiting", (app: World) => app.act({ type: "step.wait", taskId: app.task("Fix the gate").id, stepId: app.step("Fix the gate", "Video").id })],
    ["put back", (app: World) => app.act({ type: "task.putBack", taskId: app.task("Fix the gate").id })],
    ["delete", (app: World) => app.act({ type: "task.delete", taskId: app.task("Fix the gate").id })],
    ["a star", (app: World) => app.act({ type: "task.star", taskId: app.task("Fix the gate").id, starred: true })],
    [
      "a swap",
      (app: World) =>
        app.act({ type: "step.swap", taskId: app.task("Fix the gate").id, stepId: app.step("Fix the gate", "Video").id, withId: app.step("Fix the gate", "Buy latch").id }),
    ],
  ])("covers %s", (_, change) => {
    const app = gate();
    const before = app.state.tasks;

    change(app);
    undo(app);

    expect(app.state.tasks).toEqual(before);
  });

  it("leaves Settings alone", () => {
    const app = gate();
    app.finishStep("Fix the gate", "Video");
    app.act({ type: "settings.update", settings: { ...app.state.settings, resetHour: 4 } });

    undo(app);

    expect(app.states("Fix the gate").Video).toBe("ready");
    expect(app.state.settings.resetHour).toBe(4);
  });

  it.each([
    ["a new backlog item", (app: World) => app.act({ type: "task.add", title: "Call bank", category: "Home" }), 'Added "Call bank"'],
    [
      "a renamed task",
      (app: World) => app.act({ type: "task.update", taskId: app.task("Fix the gate").id, title: "Gate", category: "Home", details: "", links: [] }),
      'Renamed "Fix the gate" to "Gate"',
    ],
    [
      "a changed category",
      (app: World) => app.act({ type: "task.update", taskId: app.task("Fix the gate").id, title: "Fix the gate", category: "Garden", details: "", links: [] }),
      'Moved "Fix the gate" to the category "Garden"',
    ],
    [
      "a new step",
      (app: World) => app.act({ type: "step.add", taskId: app.task("Fix the gate").id, title: "Paint", after: [], before: [] }),
      'Added "Paint" to "Fix the gate"',
    ],
    [
      "a renamed step",
      (app: World) => app.act({ type: "step.update", taskId: app.task("Fix the gate").id, stepId: app.step("Fix the gate", "Video").id, title: "Film", details: "", links: [] }),
      'Renamed "Video" to "Film"',
    ],
  ])("takes back %s", (_, change, label) => {
    const app = gate();
    const before = app.state.tasks;

    change(app);
    expect(app.state.undo.at(-1)?.label).toBe(label);
    undo(app);

    expect(app.state.tasks).toEqual(before);
  });

  it("takes back a routine tick", () => {
    const app = world();
    app.act({ type: "routine.create", kind: "chain", title: "Skin", cadence: { kind: "every_day" }, steps: [{ title: "Serum", dependsOn: [] }] });
    const [routine] = app.state.routines;
    if (routine.kind !== "chain") throw new Error("chain expected");

    app.act({ type: "routine.checkNode", routineId: routine.id, nodeId: routine.nodes[0].id });
    undo(app);

    expect(app.state.routines).toEqual([routine]);
  });

  it.each([
    ["renamed", (app: World, routineId: string) => app.act({ type: "routine.update", routineId, kind: "chain", title: "Face", cadence: { kind: "every_day" }, steps: [{ title: "Serum", dependsOn: [] }] })],
    ["rescheduled", (app: World, routineId: string) => app.act({ type: "routine.setCadence", routineId, cadence: { kind: "weekdays", days: [1] } })],
    ["deleted", (app: World, routineId: string) => app.act({ type: "routine.delete", routineId })],
  ])("brings back a routine that was %s", (_, change) => {
    const app = world();
    app.act({ type: "routine.create", kind: "chain", title: "Skin", cadence: { kind: "every_day" }, steps: [{ title: "Serum", dependsOn: [] }] });
    const before = app.state.routines;

    change(app, before[0].id);
    undo(app);

    expect(app.state.routines).toEqual(before);
  });

  it.each([
    [{ key: "z", metaKey: true }, "undo"],
    [{ key: "z", ctrlKey: true }, "undo"],
    [{ key: "z", metaKey: true, shiftKey: true }, "redo"],
    [{ key: "Z", ctrlKey: true, shiftKey: true }, "redo"],
    [{ key: "y", ctrlKey: true }, "redo"],
    [{ key: "z" }, null],
    [{ key: "z", metaKey: true, typing: true }, null],
  ])("reads the shortcut %j as %s", (press, meaning) => {
    expect(historyShortcut({ metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, typing: false, ...press })).toBe(meaning);
  });
});
