import { describe, expect, it } from "vitest";
import { taskStatus } from "@/modules/tasks/domain/task";
import { world } from "../world";

const id = (app: ReturnType<typeof world>, title: string) => app.task(title).id;

describe("repeat rules on new tasks", () => {
  const add = (extra: object) => {
    const app = world();
    app.act({ type: "task.add", title: "Water plants", category: "Home", ...extra });
    return app.task("Water plants");
  };

  it("schedules a repeating task on its first matching day", () => {
    expect(add({ repeat: { kind: "weekdays", days: [6] } })).toMatchObject({ scheduledFor: "2026-12-26" });
  });

  it("starts an every-other-day task on the chosen date", () => {
    const task = add({ scheduledFor: "2026-12-23", repeat: { kind: "every_other_day", anchor: "2026-12-22" } });
    expect(task).toMatchObject({ scheduledFor: "2026-12-23", repeat: { anchor: "2026-12-23" } });
  });

  it("lets a chosen date override a date word in the name", () => {
    const app = world();
    app.act({ type: "task.add", title: "Ship it Fri", category: "Home", scheduledFor: "2026-12-30" });
    expect(app.task("Ship it")).toMatchObject({ scheduledFor: "2026-12-30" });
  });

  it.each([
    ["Call bank tomorrow", "Call bank", "2026-12-23"],
    ["Stretch tue", "Stretch", "2026-12-22"],
    ["Refill printer", "Refill printer", null],
  ])("reads '%s'", (typed, title, scheduledFor) => {
    const app = world();
    app.act({ type: "task.add", title: typed, category: "Home" });
    expect(app.task(title).scheduledFor).toBe(scheduledFor);
  });
});

describe("backlog and dashboard rules", () => {
  it("adds a task to the backlog", () => {
    const app = world();
    app.act({ type: "task.add", title: "Call the bank", category: "Admin" });

    expect(app.task("Call the bank")).toMatchObject({ category: "Admin" });
    expect(taskStatus(app.task("Call the bank"))).toBe("backlog");
  });

  it("refuses a task with no name", () => {
    expect(() => world().act({ type: "task.add", title: "  ", category: "Admin" })).toThrow(/name/);
  });

  it("holds a step while an agent works, then moves on", () => {
    const app = world();
    app.given("Update CV", { steps: ["Draft summary", "Publish"], ordered: true, picked: true });
    const draft = () => ({ taskId: id(app, "Update CV"), stepId: app.step("Update CV", "Draft summary").id });

    app.act({ type: "step.wait", ...draft(), note: "Agent is writing" });
    expect(app.step("Update CV", "Draft summary")).toMatchObject({ state: "waiting", note: "Agent is writing" });
    // Waiting holds nothing back, so the task still has something to work on.
    expect(app.states("Update CV").Publish).toBe("ready");
    expect(taskStatus(app.task("Update CV"))).toBe("doing");

    app.finishStep("Update CV", "Draft summary");
    expect(app.states("Update CV").Publish).toBe("ready");
  });

  it("finishes a one-step task with its step", () => {
    const app = world();
    app.given("Call the bank", { picked: true });
    app.finishStep("Call the bank", "Call the bank");

    expect(app.task("Call the bank")).toMatchObject({ doneOn: "2026-12-22" });
  });

  it("keeps the task as the first step when a step is added after it", () => {
    const app = world();
    app.given("Gym bag", { picked: true });
    app.act({ type: "step.add", taskId: id(app, "Gym bag"), title: "Add the belt", after: [app.step("Gym bag", "Gym bag").id], before: [] });

    expect(app.states("Gym bag")).toEqual({ "Gym bag": "ready", "Add the belt": "ready" });
    expect(app.step("Gym bag", "Add the belt").dependsOn).toEqual([app.step("Gym bag", "Gym bag").id]);
  });

  it("refuses to finish a task with open steps", () => {
    const app = world();
    app.given("Fix the gate", { steps: ["Install"], picked: true });
    expect(() => app.act({ type: "task.finish", taskId: id(app, "Fix the gate") })).toThrow("1 step is still open");
  });

  it("puts a task back in the backlog", () => {
    const app = world();
    app.given("Update CV", { picked: true });
    app.act({ type: "task.star", taskId: id(app, "Update CV"), starred: true });
    app.act({ type: "task.putBack", taskId: id(app, "Update CV") });

    expect(app.task("Update CV")).toMatchObject({ pickedOn: null, starred: false });
  });

  it("refuses a fourth star", () => {
    const app = world();
    for (const title of ["A", "B", "C", "D"]) app.given(title, { picked: true });
    for (const title of ["A", "B", "C"]) app.act({ type: "task.star", taskId: id(app, title), starred: true });

    expect(() => app.act({ type: "task.star", taskId: id(app, "D"), starred: true })).toThrow(/3 tasks/);
  });

  it("returns a finished repeating task to the backlog for its next day", () => {
    const app = world(); // a Tuesday
    app.act({ type: "task.add", title: "Place order", category: "Home", repeat: { kind: "weekdays", days: [2] } });
    app.act({ type: "task.pickUp", taskId: id(app, "Place order") });
    app.finishStep("Place order", "Place order");

    expect(app.task("Place order")).toMatchObject({ steps: [], doneOn: null, pickedOn: null, scheduledFor: "2026-12-29", clearedOn: "2026-12-22" });
  });

  it("reads a date word at the end of a new task's name", () => {
    const app = world();
    app.act({ type: "task.add", title: "Place order Fri", category: "Home" });

    expect(app.task("Place order")).toMatchObject({ scheduledFor: "2026-12-25" });
  });
});
